import "./date-picker.css";

import { toCalendarDate } from "@internationalized/date";
import * as React from "react";

import { Button } from "../../button/Button";
import { FieldContext, markFieldControl, useFieldControl } from "../../field/field-context";
import { IconBase } from "../../icon/icon-base";
import { Popover } from "../../popover/Popover";
import { Sheet } from "../../sheet/Sheet";
import { DatePickerCalendar, DateRangePickerCalendar } from "../calendar";
import { DatePickerField } from "../field";
import { DEFAULT_LOCALE, getDatePickerMessages, isKorean, serializeDatePickerValue } from "../model";
import type { DatePickerPreset, DatePickerProps, DateRangePickerProps } from "../model";
import { errorText, formatValue, offsetLabel } from "./error-text";
import { isRange, usePickerState, type PickerProps, type Selection } from "./use-picker-state";

// 앱이 피커와 같은 벌의 패키지로 값을 만든다. 서브패스의 런타임 진입점이 이 파일이다.
export {
  getLocalTimeZone, now, parseAbsolute, parseDate, parseDateTime, parseZonedDateTime, toCalendarDateTime, today,
} from "@internationalized/date";

function useMobile() {
  const [mobile, setMobile] = React.useState(false);
  React.useEffect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia("(max-width: 47.99rem)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return mobile;
}

/** 오류와 행동 줄. 팝오버에서는 스크롤 위에 떠 있어, 높이를 알려 포커스된 날짜·프리셋을 덮지 않게 한다. */
function PanelFooter({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const footer = ref.current;
    const panel = footer?.closest<HTMLElement>(".dds-date-picker__popover");
    if (!footer || !panel || typeof ResizeObserver === "undefined") return;
    // 오류 문구가 나타나거나 버튼이 두 줄이 되면 높이가 달라진다.
    const observer = new ResizeObserver(() => {
      panel.style.setProperty("--_footer", `${footer.offsetHeight}px`);
      const focused = panel.querySelector(":focus");
      if (!footer.contains(focused)) focused?.scrollIntoView({ block: "nearest" });
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="dds-date-picker__footer">{children}</div>;
}

function Picker({ props, range }: { props: PickerProps; range: boolean }) {
  const locale = props.locale ?? DEFAULT_LOCALE;
  const ko = isKorean(locale);
  const text = getDatePickerMessages(locale, props.messages);
  const mobile = useMobile();
  const field = useFieldControl({ id: props.id, required: props.required });
  const labelMarksRequired = React.useContext(FieldContext)?.required;
  const triggerId = field.id;
  const labelId = `${triggerId}-label`;
  const valueId = `${triggerId}-value`;
  const requiredId = `${triggerId}-required`;
  const descriptionId = `${triggerId}-description`;
  const errorId = `${triggerId}-field-error`;
  const title = typeof props.label === "string" ? props.label : text.title;
  const {
    committed, open, setOpen, start, end, timeZone, focusedDate, setFocusedDate, triggerRef, rejected,
    generalError, startError, endError, offsetChoices, canApply, fieldProps, panelProps,
    apply, handlePreset, clear, cancel, onCalendarDateChange, onCalendarAnchorChange, onCalendarRangeChange,
  } = usePickerState({ ...props, required: field.required }, range);
  // 방금 버려진 입력의 이유가 앱 오류보다 구체적이다.
  const closedError = errorText(rejected, props) ?? props.error;

  const summary = committed === null ? text.empty
    : isRange(committed) ? `${formatValue(committed.start, props)} – ${formatValue(committed.end, props)}`
      : formatValue(committed, props);
  const inputProps = {
    kind: props.kind, locale, hourCycle: props.hourCycle, timeZone: props.timeZone, timeLabel: text.time,
    disabled: props.disabled, readOnly: props.readOnly, required: field.required,
  };
  const calendarProps = {
    locale, timeZone, ariaLabel: title, messages: props.messages, focusedValue: focusedDate, onFocusChange: setFocusedDate,
    minValue: props.minValue ? toCalendarDate(props.minValue) : undefined,
    maxValue: props.maxValue ? toCalendarDate(props.maxValue) : undefined,
    isDateUnavailable: props.isDateUnavailable, isDisabled: props.disabled, isReadOnly: props.readOnly,
  };
  // 창 안 입력이 바깥 Field에 자기 id를 등록하면 라벨이 닫힌 트리거 대신 창 안을 가리킨다.
  const panel = (
    <FieldContext.Provider value={undefined}>
    <div className="dds-date-picker__body">
      <div className="dds-date-picker__scroll">
      <div className="dds-date-picker__fields" role={range ? "group" : undefined}
        aria-label={range ? title : undefined}>
        <DatePickerField {...inputProps} {...fieldProps("start")} error={errorText(startError, props)} errorPart={startError?.part}
          label={range ? ("startLabel" in props && props.startLabel) || (ko ? "시작" : "Start") : props.kind === "date" ? title : text.date}
          hideLabel={mobile && !range && props.kind === "date"}
          id={range && "startId" in props ? props.startId : props.id} />
        {range && <DatePickerField {...inputProps} {...fieldProps("end")} error={errorText(endError, props)} errorPart={endError?.part}
          label={("endLabel" in props && props.endLabel) || (ko ? "종료" : "End")}
          id={"endId" in props ? props.endId : undefined} />}
      </div>
      <div className="dds-date-picker__calendar-scroll">
        {range
          ? <DateRangePickerCalendar {...calendarProps} visibleMonths={mobile ? 1 : 2}
              // 거꾸로 친 기간은 정상 기간처럼 칠하지 않는다. 시작만 두면 다음 클릭이 종료를 고친다.
              value={{ start: start.day, end: start.day && end.day && end.day.compare(start.day) < 0 ? null : end.day }}
              onChange={onCalendarRangeChange} onAnchorChange={onCalendarAnchorChange} />
          : <DatePickerCalendar {...calendarProps} value={start.day} onChange={onCalendarDateChange} />}
      </div>
      {Boolean(props.presets?.length) && <div className="dds-date-picker__presets" aria-label={text.presets}>
        {props.presets?.map((preset) => <Button key={preset.id} type="button" variant="weak" intent="neutral"
          disabled={props.disabled || props.readOnly} onClick={() => handlePreset(preset as DatePickerPreset<Selection>)}>{preset.label}</Button>)}
      </div>}
      {offsetChoices.map(({ endpoint, values, choose }) => <fieldset key={endpoint} className="dds-date-picker__offsets">
        <legend>{!range ? text.offset : endpoint === "start" ? text.startOffset : text.endOffset}</legend>
        {values.map((candidate) => <label key={candidate.toString()}>
          <input type="radio" name={`${triggerId}-${endpoint}-offset`}
            onChange={() => choose(candidate)} />{offsetLabel(candidate, locale)}
        </label>)}
      </fieldset>)}
      </div>
      <PanelFooter>
      {generalError && <p className="dds-date-picker__error" role="alert">{errorText(generalError, props)}</p>}
      <div className="dds-date-picker__actions">
        <Button type="button" variant="weak" intent="neutral" disabled={props.disabled || props.readOnly}
          onClick={clear}>{text.clear}</Button>
        {(range || props.kind !== "date") && <>
          <Button type="button" variant="weak" intent="neutral" onClick={cancel}>{text.cancel}</Button>
          <Button type="button" onClick={apply} disabled={!canApply || props.disabled || props.readOnly}>{text.apply}</Button>
        </>}
      </div>
      </PanelFooter>
    </div>
    </FieldContext.Provider>
  );
  // 이름은 트리거 자신이 아니라 값 글자를 가리킨다 — 바깥 <label for>가 걸린 버튼은 자기 참조가 내용 대신 그 라벨로 읽힌다.
  const trigger = <Button ref={triggerRef} type="button" id={triggerId} variant="weak" intent="neutral"
    className={`dds-date-picker__trigger${props.size && props.size !== "medium" ? ` dds-date-picker__trigger--size_${props.size}` : ""}`}
    disabled={props.disabled} aria-haspopup="dialog" aria-labelledby={[field.labelId, labelId, valueId].filter(Boolean).join(" ")}
    data-placeholder={committed === null ? "" : undefined} data-readonly={props.readOnly && !props.disabled ? "" : undefined}
    data-invalid={closedError || field.invalid ? "" : undefined}
    aria-describedby={[field.required && requiredId, field.describedBy, props.description && descriptionId, closedError && errorId]
      .filter(Boolean).join(" ") || undefined}>
    <span id={valueId}>{summary}</span>
    <IconBase size={16}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></IconBase>
  </Button>;
  const hidden = (name: string | undefined, value: Selection) => name &&
    <input type="hidden" name={name} disabled={props.disabled} value={isRange(value) ? "" : serializeDatePickerValue(value)} />;
  return (
    <div className={`dds-date-picker${props.className ? ` ${props.className}` : ""}`}>
      <span id={labelId} className="dds-date-picker__label">
        {props.label ?? title}
        {props.required && !labelMarksRequired && <span className="dds-date-picker__required" aria-hidden="true">*</span>}
      </span>
      {/* button에는 aria-required를 쓸 수 없어 설명으로 읽힌다. */}
      {field.required && <span id={requiredId} hidden>{text.required}</span>}
      {mobile
        ? <Sheet.Root side="bottom" open={open} onOpenChange={setOpen}>
            <Sheet.Trigger asChild>{trigger}</Sheet.Trigger>
            <Sheet.Overlay />
            <Sheet.Content {...panelProps} className="dds-date-picker__sheet">
              <Sheet.Title>{title}</Sheet.Title>{panel}
            </Sheet.Content>
          </Sheet.Root>
        : <Popover.Root open={open} onOpenChange={setOpen} placement="bottom-start">
            <Popover.Trigger asChild>{trigger}</Popover.Trigger>
            <Popover.Content {...panelProps} role="dialog" aria-label={title}
              className={`dds-date-picker__popover${range ? " dds-date-picker__popover--range" : ""}`}>
              {panel}
            </Popover.Content>
          </Popover.Root>}
      {props.description && <p id={descriptionId} className="dds-date-picker__description">{props.description}</p>}
      {closedError && <p id={errorId} className="dds-date-picker__error" role="alert">{closedError}</p>}
      {!range && "name" in props && hidden(props.name, committed)}
      {range && "startName" in props && hidden(props.startName, isRange(committed) ? committed.start : null)}
      {range && "endName" in props && hidden(props.endName, isRange(committed) ? committed.end : null)}
    </div>
  );
}

export function DatePicker(props: DatePickerProps) { return <Picker props={props} range={false} />; }
export function DateRangePicker(props: DateRangePickerProps) { return <Picker props={props} range />; }
markFieldControl(DatePicker);
markFieldControl(DateRangePicker);
