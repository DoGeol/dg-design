import type { DatePickerMessages } from "./types";

const KO: DatePickerMessages = {
  title: "날짜 선택", empty: "선택 안 함", required: "필수", date: "날짜", time: "시간", presets: "빠른 선택",
  clear: "지우기", cancel: "취소", apply: "적용",
  previousYear: "이전 연도", previousMonth: "이전 달", nextMonth: "다음 달", nextYear: "다음 연도",
  today: (date) => `오늘, ${date}`, selected: (date) => `${date} 선택됨`, todaySelected: (date) => `오늘, ${date} 선택됨`,
  firstAvailable: "처음으로 사용 가능한 일자", lastAvailable: "마지막으로 사용 가능한 일자",
  dateRange: (start, end) => `${start} ~ ${end}`, selectedDate: (date) => `선택 일자: ${date}`, selectedRange: (range) => `선택 범위: ${range}`,
  startRange: "날짜 범위 선택을 시작하려면 클릭하십시오.", finishRange: "날짜 범위 선택을 완료하려면 클릭하십시오.",
  offset: "시간대 오프셋 선택", startOffset: "시작 시간 오프셋 선택", endOffset: "종료 시간 오프셋 선택",
};
const EN: DatePickerMessages = {
  title: "Choose date", empty: "No date selected", required: "Required", date: "Date", time: "Time", presets: "Quick selections",
  clear: "Clear", cancel: "Cancel", apply: "Apply",
  previousYear: "Previous year", previousMonth: "Previous month", nextMonth: "Next month", nextYear: "Next year",
  today: (date) => `Today, ${date}`, selected: (date) => `${date} selected`, todaySelected: (date) => `Today, ${date} selected`,
  firstAvailable: "First available date", lastAvailable: "Last available date",
  dateRange: (start, end) => `${start} to ${end}`, selectedDate: (date) => `Selected Date: ${date}`, selectedRange: (range) => `Selected Range: ${range}`,
  startRange: "Click to start selecting date range", finishRange: "Click to finish selecting date range",
  offset: "Choose a time zone offset", startOffset: "Choose start time zone offset", endOffset: "Choose end time zone offset",
};

/** 다른 부품의 기본 문구와 같은 언어다. */
export const DEFAULT_LOCALE = "ko-KR";

export function isKorean(locale: string) {
  return locale.toLowerCase().startsWith("ko");
}

/** 한국어·영어 기본 문구에 앱이 준 것만 덮어쓴다. */
export function getDatePickerMessages(locale: string, custom?: Partial<DatePickerMessages>): DatePickerMessages {
  // undefined까지 펼치면 기본 문구가 지워진다.
  const given = Object.fromEntries(Object.entries(custom ?? {}).filter(([, text]) => text !== undefined));
  return { ...(isKorean(locale) ? KO : EN), ...given };
}
