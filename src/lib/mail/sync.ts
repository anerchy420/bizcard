import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { extractMeetingUrl, extractMeetingDateTime } from "@/lib/mail/extractMeeting";
import { extractSignatureFields } from "@/lib/mail/extractSignature";
import { getOwnCompanyNames } from "@/lib/orgSettings";

const DEFAULT_LOOKBACK_DAYS = 180;
const CANDIDATE_MAILBOXES = ["INBOX", "Sent", "Sent Messages", "Sent Items"];
const MAX_MESSAGES_PER_MAILBOX = 500;

// 明らかに人間が署名を書かないと分かる送信元は新規連絡先の自動作成対象から除外する
const AUTOMATED_SENDER_PATTERNS = [
  /^noreply@/i,
  /^no-?reply@/i,
  /^donotreply@/i,
  /^do-not-reply@/i,
  /^mailer-daemon@/i,
  /^postmaster@/i,
  /^bounce/i,
];

function isAutomatedSenderAddress(address: string): boolean {
  return AUTOMATED_SENDER_PATTERNS.some((re) => re.test(address));
}

export type SyncResult = {
  fetched: number;
  matched: number;
  newContacts: number;
  created: number;
  updated: number;
};

// 名刺の登録メールアドレスと一致するメールを自動的に連絡先へ紐付ける。
// クラウド専用APIには依存せず、汎用IMAPで動作する。
// 1ユーザーが複数のメールプロファイル（会社用・個人用等）を登録できるため、
// userIdではなくMailAccount自体のidで対象を指定する。
export async function syncMailAccount(accountId: string): Promise<SyncResult> {
  const account = await prisma.mailAccount.findUnique({ where: { id: accountId } });
  if (!account) {
    throw new Error("メールアカウントが設定されていません");
  }
  const userId = account.userId;

  // 署名欄からの会社名抽出で自社名を取引先として誤登録しないよう、事前に一度だけ取得しておく
  const excludeCompanyNames = await getOwnCompanyNames().catch(() => []);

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

  const result: SyncResult = { fetched: 0, matched: 0, newContacts: 0, created: 0, updated: 0 };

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
          const fromName = envelope?.from?.[0]?.name;
          const toCcAddrs = [...(envelope?.to ?? []), ...(envelope?.cc ?? [])]
            .map((p) => p.address?.toLowerCase())
            .filter((addr): addr is string => Boolean(addr));

          let matchedContactId: string | undefined;
          let matchedViaFrom = false;
          let unregisteredFromAddr: string | undefined;

          if (fromAddr && emailToContactId.has(fromAddr)) {
            matchedContactId = emailToContactId.get(fromAddr);
            matchedViaFrom = true;
          } else if (fromAddr && !isAutomatedSenderAddress(fromAddr)) {
            // 未登録の送信者。本文の署名から十分な情報が取れれば新規連絡先として登録する。
            matchedViaFrom = true;
            unregisteredFromAddr = fromAddr;
          } else {
            matchedContactId = toCcAddrs.map((addr) => emailToContactId.get(addr)).find(Boolean);
          }

          if (!matchedContactId && !unregisteredFromAddr) continue;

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

          if (!matchedContactId && unregisteredFromAddr && bodyText) {
            const newId = await createContactFromSignature(
              userId,
              unregisteredFromAddr,
              fromName,
              bodyText,
              excludeCompanyNames
            );
            if (newId) {
              matchedContactId = newId;
              emailToContactId.set(unregisteredFromAddr, newId);
              result.newContacts++;
            }
          }

          if (!matchedContactId) continue;
          result.matched++;

          const receivedAt = envelope?.date ?? new Date();
          const meetingUrl = bodyText ? extractMeetingUrl(bodyText) : null;
          const meetingAt = bodyText ? extractMeetingDateTime(bodyText, receivedAt) : null;

          if (matchedViaFrom && bodyText) {
            await applySignatureToContact(matchedContactId, bodyText, excludeCompanyNames);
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
    where: { id: accountId },
    data: { lastSyncedAt: new Date() },
  });

  return result;
}

// 未登録の送信者について、署名欄から会社名または役職が読み取れた場合のみ新規連絡先を作成する
// （単なるメルマガ・自動送信メールを連絡先化してしまわないための最低限のフィルタ）。
async function createContactFromSignature(
  userId: string,
  email: string,
  fromName: string | undefined,
  bodyText: string,
  excludeCompanyNames: string[]
): Promise<string | null> {
  const fields = extractSignatureFields(bodyText, { excludeCompanyNames });
  if (!fields.companyName && !fields.title) {
    return null;
  }

  let lastName: string | null = null;
  let firstName: string | null = null;
  if (fromName) {
    const parts = fromName.trim().split(/[\s　]+/).filter(Boolean);
    if (parts.length >= 2) {
      lastName = parts[0];
      firstName = parts.slice(1).join(" ");
    } else if (parts.length === 1) {
      lastName = parts[0];
    }
  }

  let companyId: string | undefined;
  if (fields.companyName) {
    const company = await prisma.company.upsert({
      where: { name: fields.companyName },
      update: {},
      create: { name: fields.companyName },
    });
    companyId = company.id;
  }

  const contact = await prisma.contact.create({
    data: {
      lastName,
      firstName,
      email,
      department: fields.department || null,
      title: fields.title || null,
      phone: fields.phone || null,
      mobilePhone: fields.mobilePhone || null,
      companyId,
      createdById: userId,
      memo: "メールの署名から自動登録されました。内容をご確認ください。",
    },
  });

  return contact.id;
}

// メール署名欄の抽出結果を、連絡先の「空欄の項目」にのみ反映する（既存値は上書きしない）。
async function applySignatureToContact(
  contactId: string,
  bodyText: string,
  excludeCompanyNames: string[]
): Promise<void> {
  const fields = extractSignatureFields(bodyText, { excludeCompanyNames });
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
