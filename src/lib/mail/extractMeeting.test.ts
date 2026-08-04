import { describe, it, expect } from "vitest";
import { extractMeetingUrl, extractMeetingDateTime } from "./extractMeeting";

describe("extractMeetingUrl", () => {
  it("detects a bare zoom.us link", () => {
    const text = "Zoom: https://zoom.us/j/1234567890?pwd=abcDEF123";
    expect(extractMeetingUrl(text)).toBe("https://zoom.us/j/1234567890?pwd=abcDEF123");
  });

  it("detects a subdomain zoom.us link", () => {
    const text = "join here: https://us02web.zoom.us/j/9876543210";
    expect(extractMeetingUrl(text)).toBe("https://us02web.zoom.us/j/9876543210");
  });

  it("detects a Google Meet link", () => {
    const text = "Google Meet: https://meet.google.com/abc-defg-hij";
    expect(extractMeetingUrl(text)).toBe("https://meet.google.com/abc-defg-hij");
  });

  it("detects a Teams meetup-join link", () => {
    const text = "Teams: https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc";
    expect(extractMeetingUrl(text)).toBe("https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc");
  });

  it("returns null when there is no meeting link", () => {
    expect(extractMeetingUrl("ご連絡ありがとうございます。特にURLはありません。")).toBeNull();
  });
});

describe("extractMeetingDateTime", () => {
  const reference = new Date(2026, 7, 3); // 2026-08-03

  it("parses a kanji date + colon time", () => {
    const result = extractMeetingDateTime("日時: 8月10日(月) 14:00〜15:00", reference);
    expect(result).toEqual(new Date(2026, 7, 10, 14, 0));
  });

  it("parses a kanji date + 時 time with no minutes", () => {
    const result = extractMeetingDateTime("8月10日 14時から", reference);
    expect(result).toEqual(new Date(2026, 7, 10, 14, 0));
  });

  it("parses a full year/month/day slash date", () => {
    const result = extractMeetingDateTime("2026/8/10 14:00", reference);
    expect(result).toEqual(new Date(2026, 7, 10, 14, 0));
  });

  it("rolls a yearless date forward a year if far in the past", () => {
    // reference is 2026-08-03; "1月10日" without a year would be ~7 months
    // in the past, well beyond the 180-day rollover threshold.
    const result = extractMeetingDateTime("1月10日 10:00", reference);
    expect(result).toEqual(new Date(2027, 0, 10, 10, 0));
  });

  it("returns null when there is no date/time in the text", () => {
    expect(extractMeetingDateTime("特に日時の記載はありません。", reference)).toBeNull();
  });
});
