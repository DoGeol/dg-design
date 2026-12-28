import "./calendar.css";

import { GregorianCalendar, isToday, startOfMonth, toCalendarDate, type CalendarDate } from "@internationalized/date";
import * as React from "react";
import { I18nProvider, useLocale } from "react-aria/I18nProvider";
import { useCalendar, useCalendarCell, useCalendarGrid } from "react-aria/useCalendar";
import { useRangeCalendar } from "react-aria/useRangeCalendar";
import { useCalendarState } from "react-stately/useCalendarState";
import { useRangeCalendarState } from "react-stately/useRangeCalendarState";

import { prefersReducedMotion, tokenTiming } from "../../internal/motion-tokens";
import { getDatePickerMessages, type DatePickerMessages } from "../model";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** 달을 넘길 때 날짜 표가 밀려 들어오는 거리(px). */
const SLIDE_PX = 24;

type CalendarState = Parameters<typeof useCalendarGrid>[1];
type CalendarAria = ReturnType<typeof useCalendar>;

interface CalendarBaseProps {
  locale: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  /** 그려질 때 날짜 칸으로 포커스를 옮긴다. 창 안에서 열리는 DatePicker의 기본이다. */
  autoFocus?: boolean;
  /** 날짜에 점을 찍고 이름 뒤에 붙여 읽을 글. 없으면 undefined. */
  getDayNote?: (date: CalendarDate) => string | undefined;
  visibleMonths?: 1 | 2;
  focusedValue?: CalendarDate | null;
  onFocusChange?: (date: CalendarDate) => void;
  minValue?: CalendarDate;
  maxValue?: CalendarDate;
  isDateUnavailable?: (date: CalendarDate) => boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  messages?: Partial<DatePickerMessages>;
  /** 오늘을 정하는 시간대. 없으면 브라우저 시간대다. */
  timeZone?: string;
}

export interface DatePickerCalendarProps extends CalendarBaseProps {
  value: CalendarDate | null;
  onChange: (date: CalendarDate) => void;
}

export interface DateRangePickerCalendarProps extends CalendarBaseProps {
  /** 시작만 있으면 다음에 고르는 날짜가 종료가 된다. */
  value: { start: CalendarDate | null; end: CalendarDate | null } | null;
  onChange: (range: { start: CalendarDate; end: CalendarDate }) => void;
  /** 범위의 첫 날짜를 골랐을 때. */
  onAnchorChange?: (date: CalendarDate) => void;
}

/**
 * 한국어·일본어·중국어는 이름의 날짜가 "1일"로 붙어, 보이는 글자 "1"이 낱말로 들어 있지 않다(WCAG 2.5.3). 그 사이를 띄운다.
 * 9월 9일의 "9월"이 아니라 날짜를 띄우려고 마지막 것을 찾는다.
 */
const separateDay = (label: string | undefined, day: string) =>
  label?.replace(new RegExp(`^(.*\\D|)${day}(?=\\p{L})`, "u"), `$1${day} `);

type DayNote = CalendarBaseProps["getDayNote"];

function CalendarCell({ date, month, state, getDayNote }: { date: CalendarDate; month: number; state: CalendarState; getDayNote: DayNote }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const { cellProps, buttonProps, formattedDate, isSelected, isUnavailable, isDisabled,
    isFocused, isOutsideVisibleRange } = useCalendarCell({ date, isOutsideMonth: date.month !== month }, state, ref);
  const range = "highlightedRange" in state ? state.highlightedRange ?? state.value : null;
  const rangeStart = range && toCalendarDate(range.start).compare(date) === 0;
  const rangeEnd = range && toCalendarDate(range.end).compare(date) === 0;
  // 이웃 달의 흐린 날은 누를 수도 읽을 수도 없다. 점만 찍으면 무엇인지 알 길이 없다.
  const note = date.month === month ? getDayNote?.(date) : undefined;
  const name = separateDay(buttonProps["aria-label"], formattedDate);
  return (
    <td {...cellProps} className="dds-date-picker-calendar__cell">
      <div
        {...buttonProps}
        aria-label={note ? `${name}, ${note}` : name}
        ref={ref}
        data-date={date.toString()}
        data-selected={isSelected || undefined}
        data-range-start={rangeStart || undefined}
        data-range-end={rangeEnd || undefined}
        data-unavailable={isUnavailable || undefined}
        data-disabled={isDisabled || undefined}
        // 두 달을 나란히 두면 이웃 달 끝에도 같은 날이 흐리게 나온다.
        data-today={(date.month === month && isToday(date, state.timeZone)) || undefined}
        data-note={note ? "" : undefined}
        data-focused={isFocused || undefined}
        data-outside={isOutsideVisibleRange || date.month !== month || undefined}
        className="dds-date-picker-calendar__day"
      >
        {formattedDate}
      </div>
    </td>
  );
}

function MonthGrid({ state, index, locale, showTitle, getDayNote }: { state: CalendarState; index: number; locale: string; showTitle: boolean; getDayNote: DayNote }) {
  const startDate = startOfMonth(state.visibleRange.start.add({ months: index }));
  const endDate = startDate.add({ months: 1 }).subtract({ days: 1 });
  const { gridProps, headerProps, weekDays, weeksInMonth } = useCalendarGrid(
    { startDate, endDate, weekdayStyle: "short" }, state,
  );
  const monthFormatter = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { calendar: "gregory", year: "numeric", month: "long", timeZone: "UTC" }),
    [locale],
  );
  const weekdayFormatter = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }),
    [locale],
  );
  const firstWeek = state.getDatesInWeek(0, startDate);
  const title = monthFormatter.format(startDate.toDate("UTC"));
  return (
    <div className="dds-date-picker-calendar__month">
      {showTitle && <h3 className="dds-date-picker-calendar__month-title">{title}</h3>}
      <table {...gridProps} className="dds-date-picker-calendar__grid">
        <thead {...headerProps}>
          <tr>{weekDays.map((day, dayIndex) => <th key={dayIndex} scope="col"
            abbr={firstWeek[dayIndex] ? weekdayFormatter.format(firstWeek[dayIndex].toDate("UTC")) : day}>{day}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: weeksInMonth }, (_, weekIndex) => (
            <tr key={weekIndex}>
              {state.getDatesInWeek(weekIndex, startDate).map((date, dayIndex) =>
                date ? <CalendarCell key={date.toString()} date={date} month={startDate.month} state={state} getDayNote={getDayNote} />
                  : <td key={dayIndex} />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CalendarView({ state, aria, locale, visibleMonths = 1, messages, autoFocus = true, getDayNote }: Pick<CalendarBaseProps, "autoFocus" | "getDayNote"> & {
  state: CalendarState;
  aria: CalendarAria;
  locale: string;
  visibleMonths?: 1 | 2;
  messages?: Partial<DatePickerMessages>;
}) {
  const text = getDatePickerMessages(locale, messages);
  const previousYearDisabled = Boolean(state.minValue &&
    state.visibleRange.end.subtract({ years: 1 }).compare(toCalendarDate(state.minValue)) < 0);
  const nextYearDisabled = Boolean(state.maxValue &&
    state.visibleRange.start.add({ years: 1 }).compare(toCalendarDate(state.maxValue)) > 0);
  const rootRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!autoFocus) return;
    queueMicrotask(() => {
      rootRef.current?.querySelector<HTMLElement>('[data-date][tabindex="0"]')?.focus();
      // focus()는 날짜 칸까지만 스크롤해 좁은 시트에서 월 제목이 반쯤 잘린다. jsdom에는 scrollIntoView가 없다.
      rootRef.current?.scrollIntoView?.({ block: "nearest" });
    });
  }, []);
  // 누른 버튼의 방향. 키보드로 누르면(detail 0) 움직이지 않는다.
  const slideRef = React.useRef<-1 | 0 | 1>(0);
  const month = state.visibleRange.start.toString();
  useIsomorphicLayoutEffect(() => {
    const towards = slideRef.current;
    slideRef.current = 0;
    const root = rootRef.current;
    if (!towards || !root) return;
    const x = towards * SLIDE_PX * (getComputedStyle(root).direction === "rtl" ? -1 : 1);
    for (const grid of root.querySelectorAll<HTMLElement>(".dds-date-picker-calendar__grid")) {
      // 연달아 누르면 아직 옅은 채로 이어 간다. 0부터 다시 시작하면 깜빡인다.
      const opacity = grid.getAnimations?.().length ? getComputedStyle(grid).opacity : 0;
      grid.animate?.([{ opacity, ...(prefersReducedMotion() ? {} : { translate: `${x}px` }), offset: 0 }], tokenTiming(grid, "base"));
    }
  }, [month]);
  // 이동 버튼 넷 사이에 긴 달 이름("September 2026")이 들어가지 않는다.
  const title = visibleMonths > 1 ? aria.title : new Intl.DateTimeFormat(locale, {
    calendar: "gregory", year: "numeric", month: "short", timeZone: "UTC",
  }).format(state.visibleRange.start.toDate("UTC"));
  // 끝 달에 닿은 버튼이 native disabled가 되면 그 버튼에 있던 포커스를 잃는다.
  const navButton = (label: string, icon: string, atEnd: boolean, towards: -1 | 1, move: () => void) =>
    <button type="button" aria-label={label} disabled={state.isDisabled} aria-disabled={atEnd || undefined}
      onClick={(event) => { if (atEnd) return; slideRef.current = event.detail > 0 ? towards : 0; move(); }}><NavIcon d={icon} /></button>;
  return (
    <div {...aria.calendarProps} ref={rootRef} data-range={"highlightedRange" in state || undefined} className="dds-date-picker-calendar">
      <div className="dds-date-picker-calendar__nav">
        {navButton(text.previousYear, "M8 4L4 8l4 4M12 4L8 8l4 4", previousYearDisabled, -1, () => state.focusPreviousSection(true))}
        {navButton(text.previousMonth, "M10 4L6 8l4 4", Boolean(aria.prevButtonProps.isDisabled), -1, () => state.focusPreviousPage())}
        {/* 제목에 role을 직접 주면 제목 역할이 사라져 화면 낭독기의 제목 목록에서 빠진다. */}
        <div role="status"><h2 className="dds-date-picker-calendar__title">{title}</h2></div>
        {navButton(text.nextMonth, "M6 4l4 4-4 4", Boolean(aria.nextButtonProps.isDisabled), 1, () => state.focusNextPage())}
        {navButton(text.nextYear, "M4 4l4 4-4 4M8 4l4 4-4 4", nextYearDisabled, 1, () => state.focusNextSection(true))}
      </div>
      <div className="dds-date-picker-calendar__months">
        {Array.from({ length: visibleMonths }, (_, index) =>
          <MonthGrid key={index} state={state} index={index} locale={locale} showTitle={visibleMonths > 1} getDayNote={getDayNote} />)}
      </div>
    </div>
  );
}

const ariaNames = (props: CalendarBaseProps) => ({
  "aria-label": props.ariaLabel, "aria-labelledby": props.ariaLabelledBy, "aria-describedby": props.ariaDescribedBy,
});

function SingleCalendar(props: DatePickerCalendarProps) {
  const { locale } = useLocale();
  const { visibleMonths = 1 } = props;
  const calendarState = useCalendarState({
    locale, createCalendar: () => new GregorianCalendar(), visibleDuration: { months: visibleMonths },
    value: props.value, onChange: (date) => { if (date) props.onChange(toCalendarDate(date)); },
    focusedValue: props.focusedValue, onFocusChange: props.onFocusChange,
    minValue: props.minValue, maxValue: props.maxValue,
    isDateUnavailable: props.isDateUnavailable
      ? (date) => props.isDateUnavailable!(toCalendarDate(date)) : undefined,
    isDisabled: props.isDisabled,
    isReadOnly: props.isReadOnly,
  });
  // 오늘은 고르는 시간대의 오늘이다. 날짜만 넘기면 react-stately는 브라우저 시간대를 쓴다.
  const state = { ...calendarState, timeZone: props.timeZone ?? calendarState.timeZone };
  const aria = useCalendar(ariaNames(props), state);
  return <CalendarView state={state} aria={aria} locale={locale} visibleMonths={visibleMonths} messages={props.messages} autoFocus={props.autoFocus} getDayNote={props.getDayNote} />;
}

function RangeCalendar(props: DateRangePickerCalendarProps) {
  const { locale } = useLocale();
  const { visibleMonths = 1, value, onAnchorChange } = props;
  const rangeState = useRangeCalendarState({
    locale, createCalendar: () => new GregorianCalendar(), visibleDuration: { months: visibleMonths },
    value: value?.start && value.end ? { start: value.start, end: value.end } : null, onChange: (range) => { if (range) props.onChange({ start: toCalendarDate(range.start), end: toCalendarDate(range.end) }); },
    focusedValue: props.focusedValue, onFocusChange: props.onFocusChange,
    minValue: props.minValue, maxValue: props.maxValue,
    isDateUnavailable: props.isDateUnavailable
      ? (date) => props.isDateUnavailable!(toCalendarDate(date)) : undefined,
    isDisabled: props.isDisabled,
    isReadOnly: props.isReadOnly, allowsNonContiguousRanges: false,
  });
  const { anchorDate, isDragging, focusedDate } = rangeState;
  /** 끌기의 종류. "edge"는 이미 고른 범위의 한쪽 끝을 잡은 것이고, 이때 anchor는 반대쪽 끝이다. */
  const dragRef = React.useRef<"edge" | "new" | null>(null);
  const state = {
    ...rangeState, timeZone: props.timeZone ?? rangeState.timeZone,
    // react-aria는 달력을 떠날 때 포커스가 있던 날로 범위를 닫는다. 고르지 않은 종료를 채우지 않게 막는다.
    commitSelection() {},
    // 칸은 끝을 잡을 때와, 끌지 않고 그 자리에서 놓을 때(새 범위의 첫 클릭)만 부른다.
    setAnchorDate(date: CalendarDate | null) {
      dragRef.current = isDragging ? null : "edge";
      rangeState.setAnchorDate(date);
    },
  };
  // 한계 밖의 날을 anchor로 두면 isDateUnavailable이 있을 때 react-stately가 뒤집힌 범위에 포커스를 맞추느라 렌더를 끝내지 못한다.
  const outOfBounds = value?.start && ((props.minValue && value.start.compare(props.minValue) < 0) ||
    (props.maxValue && value.start.compare(props.maxValue) > 0));
  const anchor = value && !value.end && !outOfBounds ? value.start : null;
  const anchorKey = anchor?.toString();
  // 입력칸이 원본이다 — 글자·프리셋·지우기로 시작·종료가 바뀌면 달력의 고르는 중 상태도 따라간다.
  React.useEffect(() => { rangeState.setAnchorDate(anchor); }, [anchorKey]);
  React.useEffect(() => {
    if (isDragging) { dragRef.current ??= "new"; return; }
    const dropped = dragRef.current;
    dragRef.current = null;
    if (!anchorDate) return;
    // 칸 밖이나 고를 수 없는 날에 놓았다 — 마지막으로 가리킨 날로 끝낸다. 첫 클릭으로 알리면 반대쪽 끝이 지워진다.
    if (dropped === "edge" || (dropped && focusedDate.compare(anchorDate) !== 0)) rangeState.commitSelection();
    else if (anchorDate.toString() !== anchorKey) onAnchorChange?.(toCalendarDate(anchorDate));
  }, [anchorDate, isDragging]);
  const ref = React.useRef<HTMLDivElement>(null);
  const aria = useRangeCalendar(ariaNames(props), state, ref);
  return <div ref={ref}><CalendarView state={state} aria={aria} locale={locale} visibleMonths={visibleMonths} messages={props.messages} autoFocus={props.autoFocus} getDayNote={props.getDayNote} /></div>;
}

/** 저장소에 아이콘 모듈이 없다(Pagination 선례) — 이동 버튼 전용 셰브론을 로컬로 둔다. */
function NavIcon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DatePickerCalendar(props: DatePickerCalendarProps) {
  return <I18nProvider locale={props.locale}><SingleCalendar {...props} /></I18nProvider>;
}

export function DateRangePickerCalendar(props: DateRangePickerCalendarProps) {
  return <I18nProvider locale={props.locale}><RangeCalendar {...props} /></I18nProvider>;
}
