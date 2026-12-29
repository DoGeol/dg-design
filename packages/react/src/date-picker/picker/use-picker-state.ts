import { getLocalTimeZone, toCalendarDate, today, type CalendarDate } from "@internationalized/date";
import * as React from "react";

import { useFormReset } from "../../internal/select-form";
import { useControllableState } from "../../internal/use-controllable-state";
import { useInputDraft, type InputDraft, type InputError, type InputPart } from "../field";
import {
  DEFAULT_LOCALE,
  getDatePickerState, isValidTimeZone, serializeDatePickerValue, validateDatePickerPreset,
  validateDatePickerRange, validateDatePickerValue,
} from "../model";
import type {
  DatePickerConstraints, DatePickerPreset, DatePickerProps, DatePickerRange,
  DatePickerValidationError, DatePickerValue, DateRangePickerProps,
} from "../model";

export type Selection = DatePickerValue | DatePickerRange | null;
export type PickerProps = DatePickerProps | DateRangePickerProps;
type Endpoint = "start" | "end";

export function isRange(value: Selection): value is DatePickerRange {
  return value !== null && "start" in value && "end" in value;
}

function selectionKey(value: Selection) {
  return isRange(value) ? JSON.stringify([serializeDatePickerValue(value.start), serializeDatePickerValue(value.end)])
    : serializeDatePickerValue(value);
}

const isEmpty = ({ result }: InputDraft) => result.valid && result.value === null;

export function usePickerState(props: PickerProps, range: boolean) {
  const initial = getDatePickerState(props as { value?: Selection; defaultValue?: Selection });
  const [committed, setCommitted] = useControllableState<Selection>({
    value: initial.isControlled ? initial.value : undefined,
    controlled: initial.isControlled,
    defaultValue: initial.isControlled ? null : initial.value,
    onChange: props.onValueChange as (value: Selection) => void,
  });
  const [open, setOpen] = useControllableState<boolean>({
    value: props.open,
    defaultValue: props.defaultOpen ?? false,
    onChange: props.onOpenChange,
  });
  const constraints: DatePickerConstraints = {
    minValue: props.minValue, maxValue: props.maxValue,
    isDateUnavailable: props.isDateUnavailable, required: props.required,
    timeZone: props.kind === "zoned-date-time" ? props.timeZone : undefined,
  };
  const inputOptions = {
    kind: props.kind, locale: props.locale ?? DEFAULT_LOCALE, hourCycle: props.hourCycle, timeZone: constraints.timeZone,
  };
  // 잘못된 timeZone은 today()가 RangeError로 트리를 깨뜨린다 — 오류 보고는 검증(invalid-time-zone)에 맡긴다.
  const timeZone = isValidTimeZone(constraints.timeZone) ? constraints.timeZone : getLocalTimeZone();
  const start = useInputDraft(inputOptions);
  const end = useInputDraft(inputOptions);
  /** 확정이 막힌 이유. `part`가 있으면 그 칸에, 없으면 아래 버튼 곁에 보인다. */
  const [blocked, setBlocked] = React.useState<InputError | null>(null);
  /** 닫히면서 버려진 직접 입력의 이유. 닫힌 필드에 남긴다. */
  const [rejected, setRejected] = React.useState<InputError | null>(null);
  /** 바깥을 눌러 떠난 그 누름이 끝나기 전인지. 이때 닫힌 필드에 오류 문구가 끼어들면 아래 버튼이 밀려 클릭을 놓친다. */
  const [pressing, setPressing] = React.useState(false);
  const [focusedDate, setFocusedDate] = React.useState<CalendarDate | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const inputsRef = React.useRef<Partial<Record<`${Endpoint}-${InputPart}`, HTMLInputElement | null>>>({});
  /** 친 글자가 아직 확정·취소되지 않았는지. 고치지 않은 칸을 떠나는 것은 확정이 아니다. */
  const typedRef = React.useRef(false);
  /** Escape로 떠나는 중인지. 포커스가 트리거로 돌아갈 때의 blur가 초안을 확정하지 않게 한다. */
  const cancelRef = React.useRef(false);
  /** 마지막으로 누른 요소. Safari는 버튼을 눌러도 relatedTarget을 주지 않아 blur만으로는 간 곳을 모른다. */
  const pressRef = React.useRef<Node | null>(null);
  const selectionId = selectionKey(committed);
  const lastSelectionIdRef = React.useRef(selectionId);

  const { restore: restoreStart } = start;
  const { restore: restoreEnd } = end;
  const restoreDraft = React.useCallback((value: Selection) => {
    restoreStart(isRange(value) ? value.start : value);
    restoreEnd(isRange(value) ? value.end : null);
    setBlocked(null);
    typedRef.current = false;
  }, [restoreStart, restoreEnd]);

  /** 달력을 값이 있는 달로 옮긴다. 이미 보이는 달이면 달력이 그대로 둔다. */
  const showSelection = (value: Selection) => {
    const date = isRange(value) ? value.start : value;
    if (date) setFocusedDate(toCalendarDate(date));
  };

  React.useEffect(() => {
    if (selectionId === lastSelectionIdRef.current) return;
    lastSelectionIdRef.current = selectionId;
    setRejected(null);
    if (!open) return;
    restoreDraft(committed);
    showSelection(committed);
  }, [selectionId, committed, open, restoreDraft]);

  // 열림은 외부(controlled open)에서도 바뀌므로 초안 복원·포커스 날짜는 핸들러가 아니라 전이에서 처리한다.
  // 초기값 false 기준이라 처음부터 열린 채 마운트(defaultOpen)도 한 번 걸린다.
  const lastOpenRef = React.useRef(false);
  React.useEffect(() => {
    if (open === lastOpenRef.current) return;
    lastOpenRef.current = open;
    restoreDraft(committed);
    if (!open) return;
    cancelRef.current = false;
    setRejected(null);
    setFocusedDate(today(timeZone));
    showSelection(committed);
  }, [open, committed, restoreDraft, timeZone]);

  React.useEffect(() => {
    if (!open) return;
    const markPress = (event: MouseEvent) => {
      pressRef.current = event.target as Node;
      // Escape 뒤에도 패널이 열려 있다(부모가 닫기를 거부) — 취소된 게 아니니 다음 이탈은 다시 확정한다.
      cancelRef.current = false;
    };
    document.addEventListener("mousedown", markPress, true);
    return () => document.removeEventListener("mousedown", markPress, true);
  }, [open]);

  // 제어 값은 부모 몫이지만 치던 글자와 버려진 입력의 오류는 여기 것이라 함께 지운다.
  useFormReset(triggerRef, () => {
    const value = initial.isControlled ? committed : (props.defaultValue ?? null) as Selection;
    if (selectionKey(committed) !== selectionKey(value)) setCommitted(value);
    restoreDraft(value);
    setRejected(null);
  });

  /** 거부 이유에 고칠 칸을 붙인다. 앱 설정이 틀린 것은 어느 칸을 고쳐도 풀리지 않는다. */
  const locate = (error: DatePickerValidationError): InputError => {
    if (error.code === "invalid-constraint" || error.code === "invalid-time-zone") return error;
    // 선택할 수 없는 날이 시작이 아니면 시작은 맞고 기간이 그 날을 넘은 것이다.
    const endpoint = error.endpoint ?? (range && error.date && start.day?.compare(error.date) ? "end" : "start");
    const bound = error.code === "before-minimum" ? props.minValue : error.code === "after-maximum" ? props.maxValue : undefined;
    // 한계와 같은 날이면 날짜는 맞고 시각이 틀렸다.
    const sameDay = bound && (endpoint === "start" ? start : end).day?.compare(toCalendarDate(bound)) === 0;
    return { ...error, endpoint, part: sameDay ? "time" : "date" };
  };

  /** 거부되면 이유를 돌려준다. */
  const commit = (value: Selection, keepOpen = false): InputError | null => {
    const result = range
      ? validateDatePickerRange(props.kind, value as DatePickerRange | null, constraints)
      : validateDatePickerValue(props.kind, value as DatePickerValue | null, constraints);
    if (!result.valid) {
      const error = locate(result.error);
      setBlocked(error);
      return error;
    }
    if (selectionKey(committed) !== selectionKey(value)) setCommitted(value);
    restoreDraft(value);
    if (keepOpen) return null;
    if (open) setOpen(false);
    queueMicrotask(() => triggerRef.current?.focus());
    return null;
  };

  const commitInput = (keepOpen = false): InputError | null => {
    if (start.result.valid) return commit(start.result.value, keepOpen);
    start.settle(true);
    return start.result.error;
  };

  /** 두 끝을 다 읽었는데 순서가 거꾸로다. 직접 친 값은 오타일 수 있어 뒤집지 않고 종료 칸에 알린다. */
  const reversed = range && start.result.valid && end.result.valid && start.result.value && end.result.value
    ? validateDatePickerRange(props.kind, { start: start.result.value, end: end.result.value }, { timeZone: constraints.timeZone })
    : null;
  const reversedError: InputError | null = reversed && !reversed.valid && reversed.error.code === "reversed-range"
    ? { ...reversed.error, endpoint: "end", part: start.day!.compare(end.day!) === 0 ? "time" : "date" } : null;

  const inputError = (endpoint: Endpoint): InputError | null => {
    if (blocked?.part && blocked.endpoint === endpoint) return blocked;
    const draft = endpoint === "start" ? start : end;
    const { result, revealed } = draft;
    if (!result.valid) {
      if (result.error.code === "incomplete-input" && !revealed) return null;
      return range ? { ...result.error, endpoint } : result.error;
    }
    if (reversedError) return endpoint === "end" ? reversedError : null;
    return range && revealed && isEmpty(draft) && !isEmpty(endpoint === "start" ? end : start)
      ? { code: "incomplete-input", part: "date", endpoint } : null;
  };

  /** 적용이 막히면 고칠 칸으로 옮긴다. */
  const focusInput = (endpoint: Endpoint, part: InputPart = "date") => inputsRef.current[`${endpoint}-${part}`]?.focus();

  const apply = () => {
    // 양 끝을 다 비운 범위는 미완성 입력이 아니라 지우기다 — required는 commit의 검증이 막는다.
    if (start.result.valid && end.result.valid && (!range || isEmpty(start) === isEmpty(end))) {
      const { value } = start.result;
      const error = commit(range && value ? { start: value, end: end.result.value! } : value);
      if (error?.part) focusInput(error.endpoint!, error.part);
      return;
    }
    start.settle(true);
    end.settle(true);
    const endpoint = !start.result.valid || (range && isEmpty(start)) ? "start" : "end";
    const { result } = endpoint === "start" ? start : end;
    focusInput(endpoint, result.valid ? "date" : result.error.part);
  };

  /** 패널 안을 눌러 칸을 떠났는지. 이때 오류 문구가 나타나면 누르던 자리가 밀려 클릭을 놓친다. */
  const pressedInside = (target: EventTarget, panel: Element | null) =>
    pressRef.current !== null && pressRef.current !== target && Boolean(panel?.contains(pressRef.current));

  const singleDate = !range && props.kind === "date";
  const panelProps = {
    onKeyDownCapture: (event: React.KeyboardEvent) => {
      pressRef.current = null;
      cancelRef.current = event.key === "Escape";
      if (cancelRef.current) setRejected(null);
    },
    /** 단일 날짜는 패널을 떠날 때 친 값을 확정한다. */
    onBlur: ({ target, relatedTarget, currentTarget: panel }: React.FocusEvent) => {
      if (!singleDate || !typedRef.current || cancelRef.current) return;
      // 다른 창으로 갔을 때는 activeElement가 칸에 그대로 남는다 — 떠난 게 아니다.
      if (document.activeElement === target || panel.contains(relatedTarget) || pressedInside(target, panel)) return;
      // 트리거나 그 라벨을 눌러 떠났으면 이어지는 click의 토글이 닫는다. 여기서 먼저 닫으면 그 토글이 다시 연다.
      const trigger = triggerRef.current;
      if (pressRef.current) {
        setPressing(true);
        // click은 mouseup과 같은 태스크에서 온다. 누른 채 옮겨 놓으면 click이 없어 mouseup을 기다린다.
        document.addEventListener("mouseup", () => setTimeout(() => setPressing(false)), { capture: true, once: true });
      }
      setRejected(commitInput([trigger, ...trigger?.labels ?? []].some((node) => node?.contains(pressRef.current))));
    },
  };

  const fieldProps = (endpoint: Endpoint) => {
    const draft = endpoint === "start" ? start : end;
    return {
      draft,
      inputRef: (part: InputPart, input: HTMLInputElement | null) => { inputsRef.current[`${endpoint}-${part}`] = input; },
      onTextChange: (part: InputPart, text: string) => {
        typedRef.current = true;
        setBlocked(null);
        const day = draft.change(part, text);
        if (day) setFocusedDate(day);
      },
      onLeave: (part: InputPart, event: React.FocusEvent) => {
        const { result } = draft;
        // 날짜 칸을 떠나 시간 칸으로 가는 길에 빈 시간을 오류로 보이지 않는다.
        const unfinished = !result.valid && (part === "time" || result.error.part === "date");
        draft.settle(unfinished && !pressedInside(event.target, event.target.closest('[role="dialog"]')));
      },
      onEnter: (event: React.KeyboardEvent) => {
        draft.settle(true);
        if (!singleDate) return;
        event.preventDefault();
        commitInput();
      },
    };
  };

  const handlePreset = (preset: DatePickerPreset<Selection>) => {
    const result = range
      ? validateDatePickerPreset(props.kind, preset as DatePickerPreset<DatePickerRange>, constraints, true)
      : validateDatePickerPreset(props.kind, preset as DatePickerPreset<DatePickerValue>, constraints);
    if (!result.valid) { setBlocked(result.error); return; }
    restoreDraft(result.value);
    showSelection(result.value);
    if (singleDate) commit(result.value);
  };

  const drafts = [["start", start], ["end", end]] as const;
  const offsetChoices = drafts.flatMap(([endpoint, { result, restore }]) =>
    !result.valid && result.candidates ? [{ endpoint, values: result.candidates, choose: restore }] : []);

  return {
    committed, open, setOpen, start, end, timeZone, focusedDate, setFocusedDate, triggerRef, rejected: open || pressing ? null : rejected,
    generalError: blocked?.part ? null : blocked, startError: inputError("start"), endError: inputError("end"), offsetChoices,
    // 미완성은 막지 않는다 — 눌러야 무엇이 빠졌는지 알려 준다.
    canApply: !reversedError && drafts.every(([, { result }]) => result.valid || result.error.code === "incomplete-input"),
    fieldProps, panelProps, apply, handlePreset,
    clear: () => { if (singleDate) commit(null); else restoreDraft(null); },
    cancel: () => { triggerRef.current?.focus(); setOpen(false); },
    onCalendarDateChange: (date: CalendarDate) => {
      setBlocked(null);
      start.setDay(date);
      if (singleDate) commit(date);
    },
    /** 범위의 첫 클릭. 종료를 고르기 전까지 종료 칸은 비어 있다. */
    onCalendarAnchorChange: (date: CalendarDate) => { setBlocked(null); start.setDay(date); end.setDay(null); },
    onCalendarRangeChange: (dates: { start: CalendarDate; end: CalendarDate }) => {
      setBlocked(null); start.setDay(dates.start); end.setDay(dates.end);
    },
  };
}
