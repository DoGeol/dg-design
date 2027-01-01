import { today, type CalendarDate } from "@internationalized/date";
import clsx from "clsx";
import * as React from "react";

import { DatePickerCalendar, DateRangePickerCalendar } from "../date-picker/calendar/Calendar";
import { DEFAULT_LOCALE, isValidTimeZone, type CalendarMessages } from "../date-picker/model";
import { markFieldControl, useFieldControl } from "../field/field-context";
import { devWarn } from "../internal/dev-warning";

import "./calendar.css";

/** 값을 만드는 함수. 앱이 `@internationalized/date`를 따로 설치하면 두 벌이 깔릴 수 있다(DatePicker와 같다). */
export { getLocalTimeZone, parseDate, today } from "@internationalized/date";
export type { CalendarDate } from "@internationalized/date";
export type { CalendarMessages } from "../date-picker/model";

interface CalendarCommonProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "defaultValue" | "onChange"> {
  /** 이보다 이른 날은 흐리고 포커스가 가지 않는다. */
  minValue?: CalendarDate;
  /** 이보다 늦은 날은 흐리고 포커스가 가지 않는다. */
  maxValue?: CalendarDate;
  /** true인 날에 취소선을 긋는다. 포커스는 가지만 고를 수 없다. */
  isDateUnavailable?: (date: CalendarDate) => boolean;
  /** 일이 있는 날에 점을 찍는다. 돌려준 글은 화면에 보이지 않고 날짜 이름 뒤에 붙어 읽힌다. */
  getDayNote?: (date: CalendarDate) => string | undefined;
  /** 값과 달 이동은 남기고 고르기만 막는다. */
  readOnly?: boolean;
  /** BCP 47. 기본은 DatePicker와 같은 `ko-KR`이다. */
  locale?: string;
  /** "오늘"을 정한다. 서버 렌더링을 하면 적는다. 없으면 브라우저 시간대다. */
  timeZone?: string;
  /** 이동 버튼과 화면 낭독기가 읽는 말. 한국어와 영어만 갖고 있다. 다른 언어는 영어로 읽히니 앱이 넘긴다. */
  messages?: Partial<CalendarMessages>;
}

export interface CalendarProps extends CalendarCommonProps {
  value: CalendarDate | null;
  /** 고른 날을 다시 눌러도 해제되지 않고 같은 날로 불린다. */
  onValueChange: (value: CalendarDate) => void;
}

export interface CalendarRange {
  start: CalendarDate;
  /** `null`이면 끝나는 날을 고르는 중이다. */
  end: CalendarDate | null;
}

export interface RangeCalendarProps extends CalendarCommonProps {
  value: CalendarRange | null;
  /** 첫 날을 고르면 `end`가 `null`로, 끝나는 날까지 고르면 둘 다 채워서 부른다. */
  onValueChange: (value: CalendarRange) => void;
}

const never = () => () => {};

/** 두 달력이 함께 쓰는 틀. 안쪽 달력은 DatePicker의 것이다. */
function useCalendarFrame(
  { locale = DEFAULT_LOCALE, timeZone, readOnly, className, minValue, maxValue, isDateUnavailable, getDayNote, messages, id, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy, ...rest }: CalendarCommonProps,
  dates: readonly (CalendarDate | null | undefined)[],
) {
  const field = useFieldControl({ id, "aria-describedby": ariaDescribedBy });
  const labelledBy = ariaLabelledBy ?? field.labelId;
  if (!ariaLabel && !labelledBy) devWarn("[Calendar] An accessible name is required. Use `Field.Label`, `aria-label` or `aria-labelledby`.");

  // 서버는 브라우저의 시간대를 모른다. 첫 렌더는 서버와 맞추고 hydration 뒤에 한 번 새로 그린다 —
  // React는 hydration에서 어긋난 속성을 고치지 않아, 미리 만든 화면이면 "오늘"이 만든 날에 남는다.
  const hydrated = React.useSyncExternalStore(never, () => true, () => false);
  const zone = isValidTimeZone(timeZone) ? timeZone : hydrated ? undefined : "UTC";
  const now = today(zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);

  const [focused, setFocused] = React.useState<CalendarDate | null>(null);
  const first = dates.find(Boolean);
  // 밖에서 다른 날로 바뀌면 그 달로 간다. 비우거나, 지금 보는 날이 값에 들어 있으면 그대로 둔다.
  React.useEffect(() => {
    if (first) setFocused((current) => (current && dates.some((date) => date?.compare(current) === 0) ? current : first));
  }, [dates.join("/")]);

  return {
    key: String(hydrated),
    frame: { ...rest, id: field.id, className: clsx("dds-calendar", className) },
    calendar: {
      locale,
      timeZone: zone,
      ariaLabel,
      ariaLabelledBy: labelledBy,
      ariaDescribedBy: field.describedBy,
      autoFocus: false,
      minValue,
      maxValue,
      isDateUnavailable,
      getDayNote,
      messages,
      isReadOnly: readOnly,
      focusedValue: focused ?? first ?? now,
      onFocusChange: setFocused,
    },
  };
}

/** 늘 펼쳐 두는 달력. 하루를 고른다. */
export const Calendar = React.forwardRef<HTMLDivElement, CalendarProps>(({ value, onValueChange, ...props }, ref) => {
  const { key, frame, calendar } = useCalendarFrame(props, [value]);
  return (
    <div ref={ref} {...frame}>
      <DatePickerCalendar key={key} {...calendar} value={value} onChange={onValueChange} />
    </div>
  );
});
Calendar.displayName = "Calendar";
markFieldControl(Calendar);

/** 늘 펼쳐 두는 달력. 시작하는 날과 끝나는 날을 고른다. */
export const RangeCalendar = React.forwardRef<HTMLDivElement, RangeCalendarProps>(({ value, onValueChange, ...props }, ref) => {
  const { key, frame, calendar } = useCalendarFrame(props, [value?.start, value?.end]);
  return (
    <div ref={ref} {...frame}>
      <DateRangePickerCalendar
        key={key}
        {...calendar}
        value={value}
        onChange={onValueChange}
        onAnchorChange={(start) => onValueChange({ start, end: null })}
      />
    </div>
  );
});
RangeCalendar.displayName = "RangeCalendar";
markFieldControl(RangeCalendar);
