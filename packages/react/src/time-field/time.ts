import { normalizeTimeInput } from "../date-picker/field/format";

const DAY = 24 * 60;
const HALF = 12 * 60;

export interface TimeFormat {
  locale: string;
  hourCycle?: 12 | 24;
}

/** "HH:mm"을 자정부터 센 분으로. 초가 붙은 값(`09:30:00`)도 읽는다. */
export function toMinutes(value: string | null | undefined): number | undefined {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(value ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}

export const toValue = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** 분을 화면에 보일 글자로. 24시간제는 두 자리로 맞춘다. */
export function timeFormatter({ locale, hourCycle }: TimeFormat) {
  const base: Intl.DateTimeFormatOptions = {
    minute: "2-digit",
    timeZone: "UTC",
    numberingSystem: "latn",
    ...(hourCycle && { hourCycle: hourCycle === 12 ? "h12" : "h23" }),
  };
  const hour12 = new Intl.DateTimeFormat(locale, { ...base, hour: "numeric" }).resolvedOptions().hour12 === true;
  const formatter = new Intl.DateTimeFormat(locale, { ...base, hour: hour12 ? "numeric" : "2-digit" });
  return {
    hour12,
    // 방향 표시 글자는 왼쪽에서 오른쪽으로 쓰는 칸에서 숫자를 뒤섞는다.
    format: (minutes: number) => formatter.format(minutes * 60_000).replace(/[\u061C\u200E\u200F]/g, ""),
  };
}

const PERIOD = String.raw`(오전|오후|[ap]\.?m\.?)?`;
/** 공백을 뺀 "930"·"14:17"·"오후3시"·"3시반"·"3:30pm". 숫자만 서너 자리면 뒤의 둘이 분이다. */
const TIME = new RegExp(String.raw`^${PERIOD}(\d{1,2})(?:[:시.](?:(\d{1,2})분?|(반))?|(\d{2}))?${PERIOD}$`, "i");

/**
 * 친 글자를 분으로 읽는다. 빈 칸은 `null`, 읽을 수 없으면 `undefined`다.
 * 오전·오후를 적지 않으면 24시간으로 읽되, 그 시각을 고를 수 없고 열두 시간 뒤나 앞은 고를 수 있으면 그쪽이다
 * (오후 2시에 시작하는 일의 끝에 친 "3:30").
 */
export function parseTime(text: string, format: TimeFormat, fits?: (minutes: number) => boolean): number | null | undefined {
  const compact = text.replace(/\s/g, "");
  if (compact === "") return null;
  const match = TIME.exec(compact);
  if (!match) {
    // 다른 언어의 오전·오후와 구분자. 스스로 보인 글자는 늘 다시 읽을 수 있어야 한다.
    for (const hourCycle of [12, 24] as const) {
      const result = normalizeTimeInput(text, { locale: format.locale, hourCycle });
      const minutes = result.valid ? toMinutes(result.value) : undefined;
      if (minutes !== undefined) return minutes;
    }
    return undefined;
  }
  const [, before, hourText, minuteText, half, bare, after] = match;
  if (before && after) return undefined;
  const period = before ?? after;
  let hour = Number(hourText);
  const minute = half ? 30 : Number(minuteText ?? bare ?? 0);
  if (minute > 59 || hour > 23) return undefined;
  if (period) {
    if (hour < 1 || hour > 12) return undefined;
    hour = (hour % 12) + (/^(오후|p)/i.test(period) ? 12 : 0);
    return hour * 60 + minute;
  }
  const minutes = hour * 60 + minute;
  const other = (minutes + HALF) % DAY;
  return hour >= 1 && hour <= 12 && fits && !fits(minutes) && fits(other) ? other : minutes;
}
