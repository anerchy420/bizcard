import { describe, it, expect } from "vitest";
import { extractSignatureFields } from "./extractSignature";

describe("extractSignatureFields", () => {
  it("extracts company, title, and phone from a signature block after a '--' delimiter", () => {
    const text = `お世話になっております。
本件、承知いたしました。

--
鈴木一郎
株式会社ミーティングテスト
営業部 課長
TEL: 03-9876-5432`;

    const result = extractSignatureFields(text);
    expect(result.companyName).toBe("株式会社ミーティングテスト");
    expect(result.title).toBe("営業部 課長");
    expect(result.phone).toBe("03-9876-5432");
    expect(result.mobilePhone).toBeUndefined();
  });

  it("classifies a 090/080/070 prefixed number as a mobile phone, not a landline", () => {
    const text = `--
田中花子
株式会社ニューベンダーテスト
携帯: 090-1111-2222`;

    const result = extractSignatureFields(text);
    expect(result.mobilePhone).toBe("090-1111-2222");
    expect(result.phone).toBeUndefined();
  });

  it("falls back to the last ~12 lines when there is no delimiter", () => {
    const text = `本文の内容です。
${"本文が続きます。\n".repeat(20)}山田太郎
株式会社サンプル商事
部長`;

    const result = extractSignatureFields(text);
    expect(result.companyName).toBe("株式会社サンプル商事");
    expect(result.title).toBe("部長");
  });

  it("returns an empty object for plain body text with no signature-like content", () => {
    const text = "ご確認のほどよろしくお願いいたします。";
    const result = extractSignatureFields(text);
    expect(result.companyName).toBeUndefined();
    expect(result.title).toBeUndefined();
    expect(result.phone).toBeUndefined();
  });

  it("strips a leading quote marker from a reply-quoted signature line", () => {
    const text = `--
> 遠藤
> 創意ラボ株式会社
> 03-1111-2222`;
    const result = extractSignatureFields(text);
    expect(result.companyName).toBe("創意ラボ株式会社");
  });

  it("strips a leading bullet decoration from a signature line", () => {
    const text = `--
■ 株式会社ハイパー
田中`;
    const result = extractSignatureFields(text);
    expect(result.companyName).toBe("株式会社ハイパー");
  });

  it("does not treat a self-introduction sentence as a company name", () => {
    const text = `お世話になっております。創意ラボ株式会社の遠藤と申します。
本件よろしくお願いいたします。`;
    const result = extractSignatureFields(text);
    expect(result.companyName).toBeUndefined();
  });

  it("excludes a configured own-company name from the extracted companyName", () => {
    const text = `--
遠藤
創意ラボ株式会社`;
    const result = extractSignatureFields(text, { excludeCompanyNames: ["創意ラボ株式会社"] });
    expect(result.companyName).toBeUndefined();
  });
});
