// メール本文末尾の署名欄から会社名・部署・役職・電話番号の候補を抽出する。
// あくまで「連絡先の空欄項目を埋める」ための補助的なヒューリスティックであり、
// 既に値が入っている項目を上書きすることはない（呼び出し側の責務）。

export type SignatureFields = {
  companyName?: string;
  department?: string;
  title?: string;
  phone?: string;
  mobilePhone?: string;
};

const PHONE_RE = /0\d{1,4}[-(]?\d{1,4}[-)]?\d{3,4}/;
const MOBILE_PREFIX_RE = /^0[789]0/;
const TITLE_KEYWORDS = [
  "社長", "代表取締役", "取締役", "部長", "課長", "係長", "主任", "マネージャー", "マネジャー",
  "ディレクター", "リーダー", "CEO", "CTO", "COO", "Manager", "Director", "President",
];
const COMPANY_KEYWORDS = [
  "株式会社", "有限会社", "合同会社", "一般社団法人", "公益財団法人",
  "Inc.", "Inc", "Corp", "Corporation", "Co., Ltd", "Co.,Ltd", "LLC", "K.K.",
];
const DEPARTMENT_KEYWORDS = ["部", "課", "室", "グループ", "本部", "事業部", "Division", "Department"];
const SIGNATURE_DELIMITER_RE = /^(--\s*$|[-=_─━]{3,}$)/;
// 引用符(">")や箇条書き記号など、署名欄以外の本文行に付きがちな装飾を先頭から取り除く
const LEADING_DECORATION_RE = /^[>＞・*■□●○◆▼\-\s]+/;
// 文章の断片（「〜と申します。」等）を会社名として誤抽出しないための簡易判定。
// 署名欄の会社名行は句読点を含まず短いのが通常のため、それを外れるものは除外する。
function looksLikeCleanLine(line: string): boolean {
  return line.length <= 40 && !line.includes("。") && !line.includes("、");
}

function getSignatureLines(text: string): string[] {
  const lines = text.split("\n").map((l) => l.trim());
  const delimiterIndex = lines.findIndex((l) => SIGNATURE_DELIMITER_RE.test(l));
  const tail = delimiterIndex >= 0 ? lines.slice(delimiterIndex + 1) : lines.slice(-12);
  return tail
    .map((l) => l.replace(LEADING_DECORATION_RE, "").trim())
    .filter(Boolean)
    .slice(0, 15);
}

export type ExtractSignatureOptions = {
  // 自社名など、会社名候補から除外したい文字列（部分一致）。
  excludeCompanyNames?: string[];
};

export function extractSignatureFields(text: string, options?: ExtractSignatureOptions): SignatureFields {
  const excludeCompanyNames = (options?.excludeCompanyNames ?? [])
    .map((n) => n.trim())
    .filter(Boolean);
  const lines = getSignatureLines(text);
  const result: SignatureFields = {};
  const consumed = new Set<number>();

  lines.forEach((line, i) => {
    const match = line.match(PHONE_RE);
    if (!match) return;
    const normalized = match[0];
    if (MOBILE_PREFIX_RE.test(normalized) && !result.mobilePhone) {
      result.mobilePhone = normalized;
      consumed.add(i);
    } else if (!result.phone) {
      result.phone = normalized;
      consumed.add(i);
    }
  });

  lines.forEach((line, i) => {
    if (consumed.has(i)) return;
    if (!COMPANY_KEYWORDS.some((k) => line.includes(k))) return;
    if (!looksLikeCleanLine(line)) return; // 引用元の文章断片等は会社名として扱わない

    const isOwnCompany = excludeCompanyNames.some((name) => line.includes(name));
    if (isOwnCompany) {
      consumed.add(i);
      return;
    }

    if (!result.companyName) {
      result.companyName = line;
      consumed.add(i);
    }
  });

  lines.forEach((line, i) => {
    if (consumed.has(i)) return;
    if (TITLE_KEYWORDS.some((k) => line.includes(k)) && !result.title) {
      result.title = line;
      consumed.add(i);
    }
  });

  lines.forEach((line, i) => {
    if (consumed.has(i)) return;
    if (DEPARTMENT_KEYWORDS.some((k) => line.includes(k)) && !result.department) {
      result.department = line;
      consumed.add(i);
    }
  });

  return result;
}
