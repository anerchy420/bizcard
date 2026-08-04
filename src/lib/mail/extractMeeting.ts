// メール本文からWeb会議URLと日時の候補をヒューリスティックに抽出する。
// あくまで候補表示用であり、誤検出があり得る前提（Googleカレンダー等への自動書き込みは行わない）。

const MEETING_URL_PATTERNS: RegExp[] = [
  /https?:\/\/(?:[a-zA-Z0-9-]+\.)?zoom\.us\/j\/\d+(?:\?[^\s<>"')\]]*)?/i,
  /https?:\/\/meet\.google\.com\/[a-z-]+(?:\?[^\s<>"')\]]*)?/i,
  /https?:\/\/teams\.microsoft\.com\/l\/meetup-join\/[^\s<>"')\]]+/i,
  /https?:\/\/teams\.live\.com\/meet\/[^\s<>"')\]]+/i,
  /https?:\/\/(?:[a-zA-Z0-9-]+\.)?webex\.com\/[^\s<>"')\]]+/i,
  /https?:\/\/whereby\.com\/[^\s<>"')\]]+/i,
];

export function extractMeetingUrl(text: string): string | null {
  for (const pattern of MEETING_URL_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}

const DATE_TIME_PATTERNS: { regex: RegExp; withYear: boolean }[] = [
  { regex: /(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日[^\d]{0,10}?(\d{1,2})[:時]\s*(\d{2})?/, withYear: true },
  { regex: /(\d{4})[/-](\d{1,2})[/-](\d{1,2})[^\d]{0,10}?(\d{1,2}):(\d{2})/, withYear: true },
  { regex: /(\d{1,2})月\s*(\d{1,2})日[^\d]{0,10}?(\d{1,2})[:時]\s*(\d{2})?/, withYear: false },
  { regex: /(?<!\d)(\d{1,2})[/-](\d{1,2})[^\d]{0,10}?(\d{1,2}):(\d{2})(?!\d)/, withYear: false },
];

export function extractMeetingDateTime(text: string, referenceDate: Date): Date | null {
  for (const { regex, withYear } of DATE_TIME_PATTERNS) {
    const match = text.match(regex);
    if (!match) continue;

    let year: number;
    let month: number;
    let day: number;
    let hour: number;
    let minute: number;

    if (withYear) {
      year = Number(match[1]);
      month = Number(match[2]);
      day = Number(match[3]);
      hour = Number(match[4]);
      minute = match[5] ? Number(match[5]) : 0;
    } else {
      year = referenceDate.getFullYear();
      month = Number(match[1]);
      day = Number(match[2]);
      hour = Number(match[3]);
      minute = match[4] ? Number(match[4]) : 0;
    }

    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) continue;

    let candidate = new Date(year, month - 1, day, hour, minute);

    if (!withYear) {
      // 年の指定がない場合、参照日から半年以上前になるなら翌年の予定とみなす
      const diffDays = (candidate.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays < -180) {
        candidate = new Date(year + 1, month - 1, day, hour, minute);
      }
    }

    return candidate;
  }
  return null;
}
