export type OcrExtractedFields = {
  lastName?: string;
  firstName?: string;
  companyName?: string;
  department?: string;
  title?: string;
  phone?: string;
  mobilePhone?: string;
  email?: string;
  address?: string;
};

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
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

export type ExtractFieldsOptions = {
  // 自社名など、会社名候補から除外したい文字列（部分一致）。
  // 名刺に自社のロゴ・社名が印刷されている場合に、取引先の会社名として
  // 誤抽出しないようにするために使う。
  excludeCompanyNames?: string[];
};

// OCR生テキストから連絡先候補を抽出するヒューリスティック。
// あくまで「候補」であり、フォーム上での人間による確認・修正を前提とする。
export function extractFields(rawText: string, options?: ExtractFieldsOptions): OcrExtractedFields {
  const excludeCompanyNames = (options?.excludeCompanyNames ?? [])
    .map((n) => n.trim())
    .filter(Boolean);
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const result: OcrExtractedFields = {};
  const consumed = new Set<number>();

  lines.forEach((line, i) => {
    const match = line.match(EMAIL_RE);
    if (match && !result.email) {
      result.email = match[0].replace(/\s+/g, "");
      consumed.add(i);
    }
  });

  lines.forEach((line, i) => {
    if (consumed.has(i)) return;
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

    const isOwnCompany = excludeCompanyNames.some((name) => line.includes(name));
    if (isOwnCompany) {
      // 自社名は取引先の会社名候補にも氏名候補にもしたくないため、消費だけして捨てる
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

  const remaining = lines.filter((_, i) => !consumed.has(i));
  if (remaining.length > 0) {
    const nameLine = remaining[0];
    const parts = nameLine.split(/[\s　]+/).filter(Boolean);
    if (parts.length >= 2) {
      result.lastName = parts[0];
      result.firstName = parts.slice(1).join(" ");
    } else {
      result.lastName = nameLine;
    }
  }
  if (remaining.length > 1) {
    result.address = remaining.slice(1).join(" ");
  }

  return result;
}
