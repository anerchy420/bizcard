import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";

const DEFAULT_LOOKBACK_DAYS = 180;
const CANDIDATE_MAILBOXES = ["INBOX", "Sent", "Sent Messages", "Sent Items"];
const MAX_MESSAGES_PER_MAILBOX = 500;

export type SyncResult = {
  fetched: number;
  matched: number;
  created: number;
  updated: number;
};

// 名刺の登録メールアドレスと一致するメールを自動的に連絡先へ紐付ける。
// クラウド専用APIには依存せず、汎用IMAPで動作する。
export async function syncMailAccountForUser(userId: string): Promise<SyncResult> {
  const account = await prisma.mailAccount.findUnique({ where: { userId } });
  if (!account) {
    throw new Error("メールアカウントが設定されていません");
  }

  const contacts = await prisma.contact.findMany({
    where: { email: { not: null } },
    select: { id: true, email: true },
  });
  const emailToContactId = new Map<string, string>();
  for (const c of contacts) {
    if (c.email) emailToContactId.set(c.email.toLowerCase(), c.id);
  }

  const sinceDate = account.lastSyncedAt
    ? new Date(account.lastSyncedAt.getTime() - 3 * 24 * 60 * 60 * 1000)
    : new Date(Date.now() - DEFAULT_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);

  const client = new ImapFlow({
    host: account.imapHost,
    port: account.imapPort,
    secure: account.imapUseTls,
    auth: {
      user: account.imapUser,
      pass: decryptSecret(account.imapPassEnc),
    },
    // 社内メールサーバー等、自己署名証明書での運用も想定し検証を無効化できるようにする
    tls: {
      rejectUnauthorized: process.env.MAIL_TLS_REJECT_UNAUTHORIZED !== "false",
    },
    logger: false,
  });

  const result: SyncResult = { fetched: 0, matched: 0, created: 0, updated: 0 };

  await client.connect();
  try {
    for (const mailbox of CANDIDATE_MAILBOXES) {
      let lock;
      try {
        lock = await client.getMailboxLock(mailbox);
      } catch {
        continue; // このメールボックスは存在しない
      }

      try {
        const uids = await client.search({ since: sinceDate }, { uid: true });
        if (!uids || uids.length === 0) continue;
        const targetUids = uids.slice(-MAX_MESSAGES_PER_MAILBOX);

        for await (const msg of client.fetch(
          targetUids,
          { envelope: true, source: true },
          { uid: true }
        )) {
          result.fetched++;

          const envelope = msg.envelope;
          const messageId = envelope?.messageId || `generated:${mailbox}:${msg.uid}`;

          const participants = [
            ...(envelope?.from ?? []),
            ...(envelope?.to ?? []),
            ...(envelope?.cc ?? []),
          ];
          const matchedContactId = participants
            .map((p) => p.address?.toLowerCase())
            .filter((addr): addr is string => Boolean(addr))
            .map((addr) => emailToContactId.get(addr))
            .find((id) => Boolean(id));

          if (!matchedContactId) continue;
          result.matched++;

          let snippet: string | null = null;
          if (msg.source) {
            try {
              const parsed = await simpleParser(msg.source);
              const text = parsed.text || "";
              snippet = text.slice(0, 200);
            } catch {
              snippet = null;
            }
          }

          const fromAddress = envelope?.from?.[0]?.address ?? "";
          const toAddresses = (envelope?.to ?? [])
            .map((p) => p.address)
            .filter(Boolean)
            .join(", ");

          const existing = await prisma.emailThread.findUnique({ where: { messageId } });
          await prisma.emailThread.upsert({
            where: { messageId },
            update: {
              subject: envelope?.subject || "(件名なし)",
              fromAddress,
              toAddresses,
              snippet,
              receivedAt: envelope?.date ?? new Date(),
              contactId: matchedContactId,
            },
            create: {
              messageId,
              subject: envelope?.subject || "(件名なし)",
              fromAddress,
              toAddresses,
              snippet,
              receivedAt: envelope?.date ?? new Date(),
              contactId: matchedContactId,
            },
          });

          if (existing) {
            result.updated++;
          } else {
            result.created++;
          }
        }
      } finally {
        lock.release();
      }
    }
  } finally {
    await client.logout().catch(() => client.close());
  }

  await prisma.mailAccount.update({
    where: { userId },
    data: { lastSyncedAt: new Date() },
  });

  return result;
}
