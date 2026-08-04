import { describe, it, expect } from "vitest";
import { contactInputSchema, contactSearchQuerySchema } from "./contact";

describe("contactInputSchema", () => {
  it("accepts a minimal all-empty-string payload (every field optional)", () => {
    const result = contactInputSchema.safeParse({
      lastName: "",
      firstName: "",
      companyName: "",
      department: "",
      title: "",
      phone: "",
      mobilePhone: "",
      email: "",
      address: "",
      memo: "",
      nextActionDate: "",
      nextActionNote: "",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email format", () => {
    const result = contactInputSchema.safeParse({ email: "not-an-email" });
    expect(result.success).toBe(false);
  });

  it("accepts a valid email", () => {
    const result = contactInputSchema.safeParse({ email: "user@example.com" });
    expect(result.success).toBe(true);
  });

  it("defaults tags to an empty array when omitted", () => {
    const result = contactInputSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.tags).toEqual([]);
    }
  });

  it("rejects a lastName longer than 100 characters", () => {
    const result = contactInputSchema.safeParse({ lastName: "あ".repeat(101) });
    expect(result.success).toBe(false);
  });
});

describe("contactSearchQuerySchema", () => {
  it("defaults page and pageSize when not provided", () => {
    const result = contactSearchQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.pageSize).toBe(20);
      expect(result.data.overdue).toBe(false);
    }
  });

  it("coerces the overdue query string param to a boolean", () => {
    const result = contactSearchQuerySchema.safeParse({ overdue: "true" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.overdue).toBe(true);
    }
  });

  it("rejects a pageSize above the 100 cap", () => {
    const result = contactSearchQuerySchema.safeParse({ pageSize: "500" });
    expect(result.success).toBe(false);
  });
});
