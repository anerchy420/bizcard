import { describe, it, expect } from "vitest";
import { extractFields } from "./extract";

describe("extractFields", () => {
  it("extracts name, company, title, phones, and email from a clean OCR read", () => {
    const rawText = [
      "山田 太郎",
      "株式会社サンプル商事",
      "営業部 部長",
      "yamada@sample-shoji.co.jp",
      "03-1234-5678",
      "090-1111-2222",
    ].join("\n");

    const result = extractFields(rawText);
    expect(result.lastName).toBe("山田");
    expect(result.firstName).toBe("太郎");
    expect(result.companyName).toBe("株式会社サンプル商事");
    expect(result.title).toBe("営業部 部長");
    expect(result.email).toBe("yamada@sample-shoji.co.jp");
    expect(result.phone).toBe("03-1234-5678");
    expect(result.mobilePhone).toBe("090-1111-2222");
  });

  it("treats a single-token name line as lastName only", () => {
    const result = extractFields("鈴木\n株式会社テスト");
    expect(result.lastName).toBe("鈴木");
    expect(result.firstName).toBeUndefined();
  });

  it("returns an empty result for empty input", () => {
    const result = extractFields("");
    expect(result).toEqual({});
  });

  it("does not misclassify a landline number as mobile", () => {
    const result = extractFields("山田 太郎\n03-1234-5678");
    expect(result.phone).toBe("03-1234-5678");
    expect(result.mobilePhone).toBeUndefined();
  });

  it("excludes a configured own-company name from companyName candidates", () => {
    const rawText = ["山田 太郎", "株式会社自社サンプル", "取引先株式会社", "03-1234-5678"].join("\n");

    const result = extractFields(rawText, { excludeCompanyNames: ["株式会社自社サンプル"] });
    expect(result.companyName).toBe("取引先株式会社");
  });

  it("does not treat an excluded own-company line as the person's name either", () => {
    const rawText = ["株式会社自社サンプル", "山田 太郎"].join("\n");

    const result = extractFields(rawText, { excludeCompanyNames: ["自社サンプル"] });
    expect(result.companyName).toBeUndefined();
    expect(result.lastName).toBe("山田");
    expect(result.firstName).toBe("太郎");
  });

  it("ignores excludeCompanyNames when not provided (backward compatible)", () => {
    const result = extractFields("株式会社サンプル商事");
    expect(result.companyName).toBe("株式会社サンプル商事");
  });
});
