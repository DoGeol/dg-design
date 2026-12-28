import { endOfMonth, maxDate, minDate, startOfMonth, today, type CalendarDate } from "@internationalized/date";
import * as React from "react";

export interface CalendarDays {
  start: CalendarDate;
  end: CalendarDate;
}

export interface CalendarModelProps {
  months: number;
  /** 고른 날이나 기간. 하루면 시작과 끝이 같다. */
  value: CalendarDays | null;
  /** 기간의 첫 날만 고른 상태. */
  anchor?: CalendarDate | null;
  focusedValue?: CalendarDate | null;
  onFocusChange?: (date: CalendarDate) => void;
  minValue?: CalendarDate;
  maxValue?: CalendarDate;
  isDateUnavailable?: (date: CalendarDate) => boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  timeZone: string;
}

export const ordered = (a: CalendarDate, b: CalendarDate): CalendarDays => (a.compare(b) <= 0 ? { start: a, end: b } : { start: b, end: a });

/** 9999년 12월에서 한 달을 더하면 다음 달이 아니라 그 달의 끝 날이 된다. 마지막 달부터 구한다. */
const lastDay = (start: CalendarDate, months: number) => endOfMonth(start.add({ months: months - 1 }));

/** 첫 날에서 한쪽으로 갈 때 막힌 날 바로 앞. 보이는 달 수만큼만 찾고, 막힌 날이 없으면 undefined다. */
function lastFree(from: CalendarDate, step: 1 | -1, months: number, blocked: (date: CalendarDate) => boolean) {
  const limit = from.add({ months: months * step });
  let date = from.add({ days: step });
  while (limit.compare(date) * step >= 0 && !blocked(date)) date = date.add({ days: step });
  return blocked(date) ? date.subtract({ days: step }) : undefined;
}

/** 보이는 달, 포커스가 있는 날, 칸의 상태를 정한다. 고르는 방법은 Calendar.tsx가 맡는다. */
export function useCalendarModel(props: CalendarModelProps) {
  const { months, value, anchor = null, isDateUnavailable: blocked } = props;

  /** 고를 수 있는 처음과 끝. 첫 날을 고른 뒤에는 막힌 날을 건너뛰지 못한다. */
  const boundsFrom = (from: CalendarDate | null) => ({
    min: maxDate(props.minValue, from && blocked && lastFree(from, -1, months, blocked)) ?? undefined,
    max: minDate(props.maxValue, from && blocked && lastFree(from, 1, months, blocked)) ?? undefined,
  });
  const { min, max } = boundsFrom(anchor);
  const clamp = (date: CalendarDate) => minDate(maxDate(date, min), max)!;
  const isOut = (date: CalendarDate) => clamp(date).compare(date) !== 0;

  const [own, setOwn] = React.useState(() => props.focusedValue ?? value?.start ?? today(props.timeZone));
  const focused = clamp(props.focusedValue ?? own);
  const [isFocused, setIsFocused] = React.useState(false);
  const setFocused = (date: CalendarDate) => {
    const next = clamp(date);
    if (next.compare(focused) === 0) return;
    setOwn(next);
    props.onFocusChange?.(next);
  };

  /** 한계 밖의 달만 보이지 않게 첫 달을 당긴다. */
  const fit = (first: CalendarDate) =>
    minDate(maxDate(first, min && startOfMonth(min)), max && startOfMonth(max).subtract({ months: months - 1 }))!;
  const [shown, setShown] = React.useState(() => ({ start: fit(startOfMonth(focused)), months }));
  let { start } = shown;
  if (shown.months !== months || focused.compare(lastDay(start, months)) > 0) start = fit(startOfMonth(focused));
  else if (focused.compare(start) < 0) start = fit(startOfMonth(focused).subtract({ months: months - 1 }));
  if (shown.months !== months || start.compare(shown.start) !== 0) setShown({ start, months });
  const end = lastDay(start, months);

  const days = anchor ? ordered(anchor, focused) : value;
  const now = today(props.timeZone);
  const isBlocked = (date: CalendarDate) => blocked?.(date) ?? false;
  const invalid = Boolean(value && !anchor && [value.start, value.end].some((date) => isBlocked(date) || isOut(date)));

  return {
    start, end, min, max, days, anchor, focused, isFocused, setFocused, setIsFocused,
    isDisabled: props.isDisabled ?? false,
    isReadOnly: props.isReadOnly ?? false,
    /** 앞뒤 버튼이 더 갈 곳이 없는가. 9999년 끝에서는 다음 날이 같은 날이다. */
    atStart: isOut(start.subtract({ days: 1 })),
    atEnd: isOut(end.add({ days: 1 })) || end.add({ days: 1 }).compare(end) === 0,
    page: (step: 1 | -1) => {
      setShown({ start: fit(start.add({ months: months * step })), months });
      setFocused(focused.add({ months: months * step }));
    },
    /** 첫 날을 고른 직후 한 칸 옮긴다. 하루가 아니라 기간을 고르는 중이라는 표시다. */
    stepFrom: (date: CalendarDate) => {
      const { min: low, max: high } = boundsFrom(date);
      return [date.add({ days: 1 }), date.subtract({ days: 1 })].find((next) => !(low && next.compare(low) < 0) && !(high && next.compare(high) > 0));
    },
    cell: (date: CalendarDate, month: CalendarDate) => {
      const isDisabled = Boolean(props.isDisabled) || date.month !== month.month || date.compare(start) < 0 || date.compare(end) > 0 || isOut(date);
      const isUnavailable = isBlocked(date);
      const inside = Boolean(days && date.compare(days.start) >= 0 && date.compare(days.end) <= 0);
      return {
        isDisabled,
        isUnavailable,
        isToday: date.compare(now) === 0,
        isSelectable: !isDisabled && !isUnavailable,
        isInvalid: invalid && inside,
        isSelected: inside && !isDisabled && (invalid || !isUnavailable),
        isFocused: isFocused && date.month === month.month && date.compare(focused) === 0,
      };
    },
  };
}

export type CalendarModel = ReturnType<typeof useCalendarModel>;
