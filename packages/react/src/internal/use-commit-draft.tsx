import "../field/field.css";

import * as React from "react";
import { flushSync } from "react-dom";

import { FieldContext } from "../field/field-context";
import type { TextFieldProps } from "../text-field/TextField";
import { mergeRefs } from "./merge-refs";
import { useFormReset } from "./select-form";
import { useLatestRef } from "./use-latest-ref";

// React 18 서버 렌더는 useLayoutEffect에 경고를 낸다.
const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

interface CommitDraftOptions {
  /** 확정된 값. 밖에서 바뀌면 치던 글자를 버린다. */
  value: unknown;
  /** 확정된 값을 칸에 쓰는 글자. */
  shown: string;
  /** 친 글자를 읽는다. 읽을 수 없으면 오류 문구를, 읽었으면 값을 확정하는 함수를 돌려준다. */
  read: (text: string, input: HTMLInputElement) => string | (() => void);
  /** 폼 reset. 초안은 이미 버렸다. */
  onReset: () => void;
  /** 초안이 바뀌거나 버려질 때. 값이 밖에서 바뀌어 버릴 때는 부르지 않는다. */
  onEdit?: () => void;
  /** Enter·Escape가 아닌 키. 조합 중이거나 앱이 막은 키는 오지 않는다. */
  onOtherKey?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

/** 치는 글자를 따로 들고 있다가 칸을 떠나거나, Enter를 누르거나, 칸 밖을 누를 때 확정하는 한 줄 입력(NumberField·ColorField·TimeField)의 공용 배선. */
export function useCommitDraft(
  props: Omit<TextFieldProps, "value" | "defaultValue">,
  ref: React.ForwardedRef<HTMLInputElement>,
  { value, shown, read, onReset, onEdit, onOtherKey }: CommitDraftOptions,
) {
  /** 고치는 중인 글자. `null`이면 값을 보인다. */
  const [draft, setDraft] = React.useState<string | null>(null);
  /** 다음 렌더 전에 blur가 또 와도 확정한 초안을 다시 확정하지 않는다. */
  const draftRef = React.useRef<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const setRef = React.useMemo(() => mergeRefs(ref, inputRef), [ref]);
  const errorId = React.useId();

  const register = React.useContext(FieldContext)?.register;
  const failing = error !== null;
  // 화면에 그리기 전에 알려야 앱 오류와 함께 보이는 순간이 없다.
  useIsomorphicLayoutEffect(() => {
    if (failing) return register?.(errorId, "control-error");
  }, [register, errorId, failing]);

  const write = React.useCallback((text: string | null, message: string | null = null, clicked = false) => {
    draftRef.current = text;
    setDraft(text);
    // 다음 렌더를 기다리지 않아야 앱이 blur()를 부른 직후에 읽어도 맞다.
    inputRef.current?.setCustomValidity(message ?? "");
    if (!message || clicked || !document.querySelector(":active")) {
      setError(message);
      return;
    }
    // 누르는 도중에 문구가 끼어들면 누르던 버튼이 밀려 클릭을 놓친다. 손을 뗀 뒤에 보인다.
    const released = new AbortController();
    const reveal = () => {
      released.abort();
      setTimeout(() => {
        const input = inputRef.current;
        // 그 사이 값이 비워졌으면 validationMessage는 브라우저의 required 문구다.
        if (input?.validity.customError) setError(input.validationMessage);
      });
    };
    // pointerdown을 막은 화면(캔버스)에는 mouseup이 없고, 터치는 pointerup 뒤에 blur가 온다. 끌기는 dragend로만 끝난다.
    for (const type of ["pointerup", "mouseup", "dragend"]) {
      document.addEventListener(type, reveal, { capture: true, signal: released.signal });
    }
  }, []);
  const edit = (text: string | null, message?: string, clicked?: boolean) => {
    onEdit?.();
    write(text, message, clicked);
  };

  // 값이 밖에서 바뀌면 치던 글자는 옛 값을 고치던 것이다.
  React.useEffect(() => write(null), [value, write]);
  useFormReset(inputRef, () => {
    edit(null);
    onReset();
  });

  /** 읽을 수 없으면 오류를 보이고 false. `clicked`는 click에서 불렀다는 뜻이라 손을 뗄 때를 기다리지 않는다. */
  const commit = (input: HTMLInputElement, clicked?: boolean): boolean => {
    const text = draftRef.current;
    if (text === null) return true;
    const result = read(text, input);
    if (typeof result === "string") {
      edit(text, result, clicked);
      return false;
    }
    edit(null);
    result();
    return true;
  };

  // 버튼을 눌러도 포커스가 칸에 남을 수 있다(mousedown을 막은 버튼. iOS Safari도 그럴 것으로 보지만 실기기로 확인하지 못했다). 그러면 blur가 오지 않아
  // 버튼의 onClick과 뒤따르는 submit이 옛 값을 읽는다. 둘보다 먼저 확정하고 다시 그린다.
  const commitRef = useLatestRef(commit);
  const typing = draft !== null;
  React.useEffect(() => {
    if (!typing) return;
    const onClick = (event: MouseEvent) => {
      const input = inputRef.current;
      if (!input || draftRef.current === null || document.activeElement !== input) return;
      const target = event.target as Element;
      // 칸에서 글자를 끌어 고르다 밖에서 손을 떼면 click은 칸을 품은 요소로 온다. 아무것도 누르지 않은 것이다.
      if (target.contains(input)) return;
      // 칸이 띄운 목록을 누른 것은 고르는 것이다. 여기서 친 글자를 확정하면 값이 두 번 바뀐다.
      if (document.getElementById(input.getAttribute("aria-controls") ?? "")?.contains(target)) return;
      // 라벨과 칸 안의 단위·빈 자리를 누른 것은 칸을 떠난 것이 아니다.
      const pressed = target.closest?.("a, button, input, label, .dds-text-field__wrapper");
      if (pressed?.contains(input) || (pressed as HTMLLabelElement | null | undefined)?.control === input) return;
      flushSync(() => commitRef.current(input, true));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [typing, commitRef]);

  const inputProps = {
    ...props,
    ref: setRef,
    value: draft ?? shown,
    "aria-invalid": error ? true : props["aria-invalid"],
    "aria-describedby": [props["aria-describedby"], error && errorId].filter(Boolean).join(" ") || undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      props.onChange?.(event);
      edit(event.target.value === shown ? null : event.target.value);
    },
    onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
      // 다른 창으로 갔을 때는 칸을 떠난 것이 아니다.
      if (document.activeElement !== event.target) commit(event.target);
      props.onBlur?.(event);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      props.onKeyDown?.(event);
      // Safari는 조합을 끝내는 키를 isComposing=false로 보내 229까지 본다.
      if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (event.key === "Enter") {
        // 브라우저 검증을 끈 폼도 읽지 못한 채 제출하지 않는다.
        if (!commit(event.currentTarget)) event.preventDefault();
      } else if (event.key === "Escape") {
        if (draft === null) return;
        // Dialog는 preventDefault된 Escape로 닫히지 않는다.
        event.preventDefault();
        edit(null);
      } else onOtherKey?.(event);
    },
  } satisfies TextFieldProps & React.RefAttributes<HTMLInputElement>;

  const errorMessage = error ? (
    <p id={errorId} role="alert" className="dds-field__error-message dds-field__error-message--control">
      {error}
    </p>
  ) : null;

  return { inputProps, edit, errorMessage };
}
