import type { CalendarDate } from "@internationalized/date";
import * as React from "react";

import type { CalendarMessages } from "../model";
import type { CalendarDays, CalendarModel } from "./use-calendar";

/** 날짜만 다뤄 시간대가 없다. UTC로 고정하면 서머타임에 밀리지 않는다. */
const utc = (date: CalendarDate) => date.toDate("UTC");

/** 겹치는 글자를 한 번만 적은 기간을 앞뒤로 나눈다. "2026년 9월 ~ 10월"처럼 말로 읽기 좋게 잇는 것은 문구가 맡는다. */
function rangeName(format: Intl.DateTimeFormat, { start, end }: CalendarDays, join: CalendarMessages["dateRange"]) {
  const parts = format.formatRangeToParts(utc(start), utc(end));
  let cut = -1;
  for (const [index, part] of parts.entries()) {
    if (part.source === "endRange") break;
    if (part.source === "shared" && part.type === "literal") cut = index;
  }
  const text = (some: typeof parts) => some.map((part) => part.value).join("");
  return join(text(parts.slice(0, Math.max(0, cut))), text(parts.slice(cut + 1)));
}

/**
 * 한국어·일본어·중국어는 이름의 날짜가 "1일"로 붙어, 보이는 글자 "1"이 낱말로 들어 있지 않다(WCAG 2.5.3). 그 사이를 띄운다.
 * 9월 9일의 "9월"이 아니라 날짜를 띄우려고 마지막 것을 찾는다.
 */
const separateDay = (label: string, day: string) => label.replace(new RegExp(`^(.*\\D|)${day}(?=\\p{L})`, "u"), `$1${day} `);

/** 달력에서 보이고 읽히는 모든 이름. */
export function useCalendarNames(locale: string, text: CalendarMessages, model: CalendarModel, isRange: boolean) {
  const formats = React.useMemo(() => {
    // 태국·이란의 기본 달력은 연도나 날짜가 다르다. 칸에 보이는 숫자와 이름이 어긋난다.
    const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory", timeZone: "UTC" });
    return {
      day: format({ day: "numeric" }),
      date: format({ weekday: "long", year: "numeric", month: "long", day: "numeric" }),
      month: format({ year: "numeric", month: "long" }),
      shortMonth: format({ year: "numeric", month: "short" }),
      weekday: format({ weekday: "long" }),
      shortWeekday: format({ weekday: "short" }),
    };
  }, [locale]);
  const { start, end, days, anchor, min, max } = model;
  const months = start.month === end.month ? null : { start, end };
  const full = (date: CalendarDate) => formats.date.format(utc(date));
  /** 고른 것이 바뀌면 읽는 글. 기간을 고르는 중에는 없다. */
  const picked = !days || anchor ? ""
    : days.start.compare(days.end) === 0 ? text.selectedDate(full(days.start))
    : text.selectedRange(rangeName(formats.date, days, text.dateRange));

  return {
    picked,
    // 이동 버튼 넷 사이에 긴 달 이름("September 2026")이 들어가지 않는다.
    title: months ? formats.month.formatRange(utc(start), utc(end)) : formats.shortMonth.format(utc(start)),
    visible: months ? rangeName(formats.month, months, text.dateRange) : formats.month.format(utc(start)),
    month: (first: CalendarDate) => formats.month.format(utc(first)),
    weekday: (date: CalendarDate) => ({ short: formats.shortWeekday.format(utc(date)), long: formats.weekday.format(utc(date)) }),
    day: (date: CalendarDate) => formats.day.formatToParts(utc(date)).find((part) => part.type === "day")!.value,
    cell: (date: CalendarDate, day: string, { isSelected, isToday }: { isSelected: boolean; isToday: boolean }) => {
      // 기간의 처음과 끝에서는 기간 전체를 먼저 읽는다.
      const isEdge = isRange && !anchor && (days?.start.compare(date) === 0 || days?.end.compare(date) === 0);
      const name = (isEdge ? `${picked}, ` : "") + full(date);
      const state = isToday ? (isSelected ? text.todaySelected(name) : text.today(name)) : isSelected ? text.selected(name) : name;
      const bound = min?.compare(date) === 0 ? `, ${text.firstAvailable}` : max?.compare(date) === 0 ? `, ${text.lastAvailable}` : "";
      return separateDay(state + bound, day);
    },
  };
}
