import "./calendar.css";

import { endOfMonth, getLocalTimeZone, getWeeksInMonth, startOfMonth, startOfWeek, type CalendarDate } from "@internationalized/date";
import * as React from "react";

import { prefersReducedMotion, tokenTiming } from "../../internal/motion-tokens";
import { getDatePickerMessages, type CalendarMessages } from "../model";
import { useCalendarNames } from "./calendar-names";
import { useCalendarModel, type CalendarModel } from "./use-calendar";
import { useRangePick, type RangePick } from "./use-range-pick";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** 달을 넘길 때 날짜 표가 밀려 들어오는 거리(px). */
const SLIDE_PX = 24;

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
  messages?: Partial<CalendarMessages>;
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

type Names = ReturnType<typeof useCalendarNames>;

interface GridProps {
  model: CalendarModel;
  names: Names;
  getDayNote: CalendarBaseProps["getDayNote"];
  /** 칸을 누른 것을 처리한다. 고를 수 있는 칸에만 붙는다. */
  pressProps: (date: CalendarDate) => React.HTMLAttributes<HTMLElement>;
  isRange: boolean;
  /** 기간을 고르는 방법을 적은 요소. */
  hintId?: string;
}

function CalendarCell({ date, month, model, names, getDayNote, pressProps, isRange, hintId }: GridProps & { date: CalendarDate; month: CalendarDate }) {
  const cell = model.cell(date, month);
  const { isDisabled, isUnavailable, isSelectable, isSelected, isInvalid, isFocused } = cell;
  const isOutsideMonth = date.month !== month.month;
  const canPick = isSelectable && !model.isReadOnly;
  // 이웃 달의 흐린 날은 누를 수도 읽을 수도 없다. 점만 찍으면 무엇인지 알 길이 없다.
  const note = isOutsideMonth ? undefined : getDayNote?.(date);
  const day = names.day(date);
  const name = names.cell(date, day, cell);
  return (
    <td role="gridcell" aria-disabled={!isSelectable || undefined} aria-selected={isSelected || undefined} aria-invalid={isInvalid || undefined} className="dds-date-picker-calendar__cell">
      <div
        role="button"
        tabIndex={isDisabled ? undefined : date.compare(model.focused) === 0 ? 0 : -1}
        aria-disabled={!isSelectable || undefined}
        aria-invalid={isInvalid || undefined}
        aria-label={note ? `${name}, ${note}` : name}
        aria-describedby={isFocused && canPick ? hintId : undefined}
        data-date={date.toString()}
        data-selected={isSelected || undefined}
        data-range-start={(isRange && model.days?.start.compare(date) === 0) || undefined}
        data-range-end={(isRange && model.days?.end.compare(date) === 0) || undefined}
        data-unavailable={isUnavailable || undefined}
        data-disabled={isDisabled || undefined}
        // 두 달을 나란히 두면 이웃 달 끝에도 같은 날이 흐리게 나온다.
        data-today={(!isOutsideMonth && cell.isToday) || undefined}
        data-note={note ? "" : undefined}
        data-focused={isFocused || undefined}
        data-outside={isOutsideMonth || undefined}
        className="dds-date-picker-calendar__day"
        onFocus={() => { if (!isDisabled) model.setFocused(date); }}
        // 누르는 동안 입력칸이 포커스를 잃으면 오류 문구가 생겨 칸이 밀리고, 놓은 자리가 다른 날이 된다.
        onMouseDown={(event) => { if (event.button === 0) event.preventDefault(); }}
        // 손가락으로 오래 눌러 끌 때 메뉴가 뜬다.
        onContextMenu={(event) => event.preventDefault()}
        {...(canPick ? pressProps(date) : undefined)}
      >
        {day}
      </div>
    </td>
  );
}

/** 한 주의 날짜. 9999년 끝에서는 다음 날이 같은 날이라 나머지를 비운다. */
function weekOf(first: CalendarDate) {
  const days: (CalendarDate | null)[] = [first];
  while (days.length < 7) {
    const last = days.at(-1);
    const next = last?.add({ days: 1 });
    days.push(next && next.compare(last!) !== 0 ? next : null);
  }
  return days;
}

function MonthGrid({ month, locale, labels, showTitle, onKeyDown, onKeyUp, onBlur, ...props }: GridProps & {
  month: CalendarDate;
  locale: string;
  labels: { ariaLabel?: string; ariaLabelledBy?: string };
  showTitle: boolean;
  onKeyDown: React.KeyboardEventHandler;
  onKeyUp: React.KeyboardEventHandler;
  onBlur: () => void;
}) {
  const { model, names, isRange } = props;
  const firstWeek = startOfWeek(month, locale);
  const title = names.month(month);
  return (
    <div className="dds-date-picker-calendar__month">
      {showTitle && <h3 className="dds-date-picker-calendar__month-title">{title}</h3>}
      <table
        role="grid"
        {...useLabels(labels, title)}
        aria-readonly={model.isReadOnly || undefined}
        aria-disabled={model.isDisabled || undefined}
        aria-multiselectable={isRange || undefined}
        className="dds-date-picker-calendar__grid"
        onFocus={() => model.setIsFocused(true)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      >
        {/* 요일은 칸 이름에 들어 있다. 머리글까지 읽으면 두 번 읽는다. */}
        <thead aria-hidden="true">
          <tr>{weekOf(firstWeek).map((date, index) => {
            const day = names.weekday(date!);
            return <th key={index} scope="col" abbr={day.long}>{day.short}</th>;
          })}</tr>
        </thead>
        <tbody>
          {Array.from({ length: getWeeksInMonth(month, locale) }, (_, week) => (
            <tr key={week}>
              {weekOf(firstWeek.add({ weeks: week })).map((date, index) =>
                date ? <CalendarCell key={date.toString()} date={date} month={month} {...props} /> : <td key={index} />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 보이는 달을 이름에 붙인다. 밖의 라벨이 있으면 제 이름과 함께 잇는다. */
function useLabels({ ariaLabel, ariaLabelledBy }: { ariaLabel?: string; ariaLabelledBy?: string }, visible: string) {
  const id = React.useId();
  return { id, "aria-label": [ariaLabel, visible].filter(Boolean).join(", "), "aria-labelledby": ariaLabelledBy ? `${id} ${ariaLabelledBy}` : undefined };
}

function CalendarView({ model, visibleMonths = 1, onPick, range, ...props }: CalendarBaseProps & {
  model: CalendarModel;
  /** Enter와 Space, 하루 달력에서는 누르기도 부른다. */
  onPick: (date: CalendarDate) => void;
  range?: RangePick;
}) {
  const { locale, autoFocus = true } = props;
  const { start, end, min, max, focused } = model;
  const isRange = Boolean(range);
  const text = getDatePickerMessages(locale, props.messages);
  const names = useCalendarNames(locale, text, model, isRange);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const focusCell = (scroll: boolean) => {
    const cell = rootRef.current?.querySelector<HTMLElement>('[data-date][tabindex="0"]');
    if (!cell || cell === document.activeElement) return;
    // 마우스로 고르거나 끄는 중에는 키보드용 초점 링을 그리지 않는다. 스크립트로 준 포커스는 브라우저가 그릴 때가 있다.
    cell.focus({ preventScroll: true, focusVisible: scroll ? undefined : false });
    // 마우스 밑의 칸이 움직이지 않게 키보드로 옮길 때만 따라간다. jsdom에는 scrollIntoView가 없다.
    if (scroll) cell.scrollIntoView?.({ block: "nearest" });
  };
  React.useEffect(() => {
    if (!autoFocus) return;
    queueMicrotask(() => {
      rootRef.current?.querySelector<HTMLElement>('[data-date][tabindex="0"]')?.focus();
      // focus()는 날짜 칸까지만 스크롤해 좁은 시트에서 월 제목이 반쯤 잘린다. jsdom에는 scrollIntoView가 없다.
      rootRef.current?.scrollIntoView?.({ block: "nearest" });
    });
  }, []);
  const byKeyRef = React.useRef(false);
  React.useEffect(() => {
    if (model.isFocused) focusCell(byKeyRef.current);
    byKeyRef.current = false;
  }, [model.isFocused, focused.toString(), start.toString()]);
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || !range) return;
    const onTouchMove = (event: TouchEvent) => { if (range.isDragging()) event.preventDefault(); };
    root.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
    return () => root.removeEventListener("touchmove", onTouchMove, { capture: true });
  }, [isRange]);

  // 고른 칸의 이름이 바뀌는 것만으로는 읽지 않는 화면 낭독기가 있다. 처음 값은 읽지 않는다.
  const [said, setSaid] = React.useState("");
  const pickedRef = React.useRef(names.picked);
  React.useEffect(() => {
    if (pickedRef.current !== names.picked) setSaid(names.picked);
    pickedRef.current = names.picked;
  }, [names.picked]);

  // 누른 버튼의 방향. 키보드로 누르면(detail 0) 움직이지 않는다.
  const slideRef = React.useRef<-1 | 0 | 1>(0);
  const month = start.toString();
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
  // 끝 달에 닿은 버튼이 native disabled가 되면 그 버튼에 있던 포커스를 잃는다.
  const navButton = (label: string, icon: string, atEnd: boolean, towards: -1 | 1, move: () => void) =>
    <button type="button" aria-label={label} disabled={model.isDisabled} aria-disabled={atEnd || undefined}
      onClick={(event) => { if (atEnd) return; slideRef.current = event.detail > 0 ? towards : 0; move(); }}><NavIcon d={icon} /></button>;

  const pressedRef = React.useRef(false);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Escape") {
      range?.cancel();
      return;
    }
    const isRtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const move = {
      ArrowLeft: { days: isRtl ? 1 : -1 }, ArrowRight: { days: isRtl ? -1 : 1 }, ArrowUp: { weeks: -1 }, ArrowDown: { weeks: 1 },
      PageUp: { months: -1 }, PageDown: { months: 1 }, "Shift+PageUp": { years: -1 }, "Shift+PageDown": { years: 1 },
    }[(event.shiftKey ? "Shift+" : "") + event.key];
    if (event.key === "Enter" || event.key === " ") pressedRef.current ||= !event.repeat;
    else if (move) model.setFocused(focused.add(move));
    else if (event.key === "Home") model.setFocused(startOfMonth(focused));
    else if (event.key === "End") model.setFocused(endOfMonth(focused));
    else return;
    byKeyRef.current = true;
    event.preventDefault();
    event.stopPropagation();
  };
  // 누르는 순간 고르면 DatePicker가 닫히며 옮긴 포커스에 떼는 키가 떨어진다.
  const onKeyUp = (event: React.KeyboardEvent) => {
    if ((event.key !== "Enter" && event.key !== " ") || !pressedRef.current) return;
    pressedRef.current = false;
    if (!model.isReadOnly && model.cell(focused, focused).isSelectable) onPick(focused);
  };
  const pressProps = (date: CalendarDate) => range ? range.cell(date) : {
    onClick: () => {
      onPick(date);
      model.setFocused(date);
      model.setIsFocused(true);
    },
  };
  const hintId = React.useId();
  const labels = { ariaLabel: props.ariaLabel, ariaLabelledBy: props.ariaLabelledBy };

  return (
    <div role="application" {...useLabels(labels, names.visible)} aria-describedby={props.ariaDescribedBy} {...range?.root} ref={rootRef} data-range={isRange || undefined} className="dds-date-picker-calendar">
      <div className="dds-date-picker-calendar__nav">
        {navButton(text.previousYear, "M8 4L4 8l4 4M12 4L8 8l4 4", Boolean(min && end.subtract({ years: 1 }).compare(min) < 0), -1, () => model.setFocused(focused.subtract({ years: 1 })))}
        {navButton(text.previousMonth, "M10 4L6 8l4 4", model.atStart, -1, () => model.page(-1))}
        {/* 제목에 role을 직접 주면 제목 역할이 사라져 화면 낭독기의 제목 목록에서 빠진다. */}
        <div role="status"><h2 className="dds-date-picker-calendar__title">{names.title}</h2></div>
        {navButton(text.nextMonth, "M6 4l4 4-4 4", model.atEnd, 1, () => model.page(1))}
        {navButton(text.nextYear, "M4 4l4 4-4 4M8 4l4 4-4 4", Boolean(max && start.add({ years: 1 }).compare(max) > 0), 1, () => model.setFocused(focused.add({ years: 1 })))}
      </div>
      <div className="dds-date-picker-calendar__months">
        {Array.from({ length: visibleMonths }, (_, index) =>
          <MonthGrid key={index} month={start.add({ months: index })} locale={locale} labels={labels} showTitle={visibleMonths > 1} model={model} names={names}
            getDayNote={props.getDayNote} pressProps={pressProps} isRange={isRange} hintId={isRange ? hintId : undefined} onKeyDown={onKeyDown} onKeyUp={onKeyUp} onBlur={() => { pressedRef.current = false; model.setIsFocused(false); }} />)}
      </div>
      {range ? <span id={hintId} hidden>{model.anchor ? text.finishRange : text.startRange}</span> : null}
      <span role="status" className="dds-date-picker-calendar__sr-only">{said}</span>
    </div>
  );
}

export function DatePickerCalendar(props: DatePickerCalendarProps) {
  const { value, visibleMonths = 1, timeZone = getLocalTimeZone() } = props;
  const model = useCalendarModel({ ...props, timeZone, months: visibleMonths, value: value && { start: value, end: value } });
  return <CalendarView {...props} model={model} onPick={props.onChange} />;
}

export function DateRangePickerCalendar(props: DateRangePickerCalendarProps) {
  const { value, visibleMonths = 1, minValue, maxValue, timeZone = getLocalTimeZone() } = props;
  const isOut = value?.start && ((minValue && value.start.compare(minValue) < 0) || (maxValue && value.start.compare(maxValue) > 0));
  const given = value && !value.end && !isOut ? value.start : null;
  const [anchor, setAnchor] = React.useState(given);
  const givenKey = given?.toString();
  // 입력칸이 원본이다. 글자·프리셋·지우기로 시작·종료가 바뀌면 고르던 첫 날도 따라간다.
  React.useEffect(() => { setAnchor(given); }, [givenKey]);
  const model = useCalendarModel({
    ...props, timeZone, anchor, months: visibleMonths,
    value: value?.start && value.end ? { start: value.start, end: value.end } : null,
  });
  const range = useRangePick({
    model, setAnchor, onRange: props.onChange,
    onStart: (date) => { if (date.toString() !== givenKey) props.onAnchorChange?.(date); },
  });
  const onPick = (date: CalendarDate) => {
    range.pick(date);
    const next = anchor ? undefined : model.stepFrom(date);
    if (next) model.setFocused(next);
  };
  return <CalendarView {...props} model={model} range={range} onPick={onPick} />;
}

/** 저장소에 아이콘 모듈이 없다(Pagination 선례) — 이동 버튼 전용 셰브론을 로컬로 둔다. */
function NavIcon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
