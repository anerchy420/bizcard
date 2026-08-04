import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { extractMeetingUrl, extractMeetingDateTime } from "@/lib/mail/extractMeeting";
import { extractSignatureFields } from "@/lib/mail/extractSignature";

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

          // 送信元(from)一致か宛先(to/cc)一致かを区別する。
          // 署名欄の情報は「送信者本人のもの」なので、from一致の場合のみ連絡先へ反映する。
          const fromAddr = envelope?.from?.[0]?.address?.toLowerCase();
          const toCcAddrs = [...(envelope?.to ?? []), ...(envelope?.cc ?? [])]
            .map((p) => p.address?.toLowerCase())
            .filter((addr): addr is string => Boolean(addr));

          let matchedContactId: string | undefined;
          let matchedViaFrom = false;
          if (fromAddr && emailToContactId.has(fromAddr)) {
            matchedContactId = emailToContactId.get(fromAddr);
            matchedViaFrom = true;
          } else {
            matchedContactId = toCcAddrs.map((addr) => emailToContactId.get(addr)).find(Boolean);
          }

          if (!matchedContactId) continue;
          result.matched++;

          let bodyText = "";
          let snippet: string | null = null;
          if (msg.source) {
            try {
              const parsed = await simpleParser(msg.source);
              bodyText = parsed.text || "";
              snippet = bodyText.slice(0, 200);
            } catch {
              snippet = null;
            }
          }

          const receivedAt = envelope?.date ?? new Date();
          const meetingUrl = bodyText ? extractMeetingUrl(bodyText) : null;
          const meetingAt = bodyText ? extractMeetingDateTime(bodyText, receivedAt) : null;

          if (matchedViaFrom && bodyText) {
            await applySignatureToContact(matchedContactId, bodyText);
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
              receivedAt,
              contactId: matchedContactId,
              meetingUrl,
              meetingAt,
            },
            create: {
              messageId,
              subject: envelope?.subject || "(件名なし)",
              fromAddress,
              toAddresses,
              snippet,
              receivedAt,
              contactId: matchedContactId,
              meetingUrl,
              meetingAt,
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

// メール署名欄の抽出結果を、連絡先の「空欄の項目」にのみ反映する（既存値は上書きしない）。
async function applySignatureToContact(contactId: string, bodyText: string): Promise<void> {
  const fields = extractSignatureFields(bodyText);
  if (!fields.companyName && !fields.department && !fields.title && !fields.phone && !fields.mobilePhone) {
    return;
  }

  const contact = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contact) return;

  const data: {
    department?: string;
    title?: string;
    phone?: string;
    mobilePhone?: string;
    companyId?: string;
  } = {};

  if (!contact.department && fields.department) data.department = fields.department;
  if (!contact.title && fields.title) data.title = fields.title;
  if (!contact.phone && fields.phone) data.phone = fields.phone;
  if (!contact.mobilePhone && fields.mobilePhone) data.mobilePhone = fields.mobilePhone;

  if (!contact.companyId && fields.companyName) {
    const company = await prisma.company.upsert({
      where: { name: fields.companyName },
      update: {},
      create: { name: fields.companyName },
    });
    data.companyId = company.id;
  }

  if (Object.keys(data).length > 0) {
    await prisma.contact.update({ where: { id: contactId }, data });
  }
}
