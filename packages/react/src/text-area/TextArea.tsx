import "./text-area.css";

import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { markFieldControl, useFieldControl } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";
import { useFormReset } from "../internal/select-form";
import { useAutoResize } from "./use-auto-resize";

const textArea = cva("dds-text-area", {
  variants: {
    size: {
      xsmall: "dds-text-area--size_xsmall",
      small: "dds-text-area--size_small",
      medium: "dds-text-area--size_medium",
      large: "dds-text-area--size_large",
    },
    // box·line은 모바일 밀도 안에서만 외관이 바뀐다(CSS). 그 밖에서는 outline으로 그린다.
    variant: {
      // 기본 outline은 클래스 없이 기본 규칙 그대로
      outline: "",
      box: "dds-text-area--variant_box",
      line: "dds-text-area--variant_line",
    },
  },
  defaultVariants: {
    size: "medium",
    variant: "outline",
  },
});

export interface TextAreaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    VariantProps<typeof textArea> {
  /** true면 입력량에 따라 높이가 늘어난다. `rows`가 최소 줄 수다. 기본 false — rows 높이로 고정. */
  autoResize?: boolean;
  /** true면 세로 손잡이로 높이를 조절할 수 있다. 기본 false. autoResize와 함께 주면 autoResize가 이긴다(손잡이 없음). */
  resizable?: boolean;
  /** 최대 줄 수. autoResize 확장과 resizable 드래그 둘 다 여기서 멈추고 넘치면 세로 스크롤된다. rows보다 작으면 rows가 이긴다. */
  maxRows?: number;
  /**
   * 상자 안 아래쪽 줄의 앞. 파일 붙이기 같은 보조 버튼을 둔다. `endActions`와 이것 중 하나라도 넘기면 값이 비어도
   * wrapper div가 생기고 `className`·`style`이 그리로 간다. 도중에 넣고 빼지 않는다.
   */
  startActions?: React.ReactNode;
  /** 아래쪽 줄의 끝. 보내기 버튼을 둔다. `showCount`의 글자 수는 이 앞에 선다. */
  endActions?: React.ReactNode;
  /** true면 textarea 아래에 글자 수를 보인다. maxLength가 있으면 "현재/최대". 켜면 wrapper div가 생긴다. */
  showCount?: boolean;
}

export const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>(
  (allProps, ref) => {
    const {
      className,
      size,
      variant,
      autoResize = false,
      resizable = false,
      maxRows,
      showCount = false,
      startActions,
      endActions,
      rows = 3,
      id,
      required,
      onInput,
      onChange,
      style,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    } = allProps;
    // 값이 아니라 prop 유무로 가른다 — 입력 도중 버튼이 생길 때 구조가 바뀌면 포커스와 값을 잃는다.
    const hasActions = "startActions" in allProps || "endActions" in allProps;
    const field = useFieldControl({
      id,
      required,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
    });
    const innerRef = React.useRef<HTMLTextAreaElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, innerRef), [ref]);
    const { handleInput } = useAutoResize(innerRef, autoResize);

    const countId = React.useId();
    // controlled면 value가 기준, uncontrolled면 onChange로 따라간다.
    const [typedLength, setTypedLength] = React.useState(String(props.defaultValue ?? "").length);
    const count = props.value !== undefined ? String(props.value).length : typedLength;

    // uncontrolled 카운트는 onChange만 들어서 form reset을 놓친다 — reset된 실제 글자 수에 맞춘다.
    const uncontrolledCount = showCount && props.value === undefined;
    useFormReset(innerRef, uncontrolledCount ? () => setTypedLength(innerRef.current?.value.length ?? 0) : undefined);

    const textarea = (
      <textarea
        ref={setRef}
        id={field.id}
        required={field.required}
        rows={rows}
        aria-describedby={[field.describedBy, showCount ? countId : undefined].filter(Boolean).join(" ") || undefined}
        aria-invalid={field.invalid}
        className={clsx(
          // 베이스 .dds-text-area의 상태 규칙은 바깥 상자가 맡아, 안쪽은 크기만 나눠 쓴다.
          hasActions ? ["dds-text-area__input", `dds-text-area--size_${size ?? "medium"}`] : textArea({ size, variant }),
          resizable && "dds-text-area--resizable",
          autoResize && "dds-text-area--auto-resize",
          maxRows !== undefined && "dds-text-area--max-rows",
          !hasActions && className,
        )}
        style={{
          ...(autoResize && { "--dds-text-area-min-rows": rows }),
          ...(maxRows !== undefined && { "--dds-text-area-max-rows": maxRows }),
          ...(!hasActions && style),
        } as React.CSSProperties}
        onInput={(event) => {
          handleInput();
          onInput?.(event);
        }}
        {...props}
        onChange={(event) => {
          setTypedLength(event.target.value.length);
          onChange?.(event);
        }}
      />
    );

    // 카운터는 aria-live 없이 describedby로만 연결한다 — 매 타이핑마다 읽히지 않게.
    const counter = showCount ? (
      <span id={countId} className="dds-text-area__count">
        {props.maxLength != null ? `${count}/${props.maxLength}` : count}
      </span>
    ) : null;

    if (hasActions) {
      return (
        <div
          className={clsx(
            "dds-text-area__box",
            variant && variant !== "outline" && `dds-text-area__box--variant_${variant}`,
            className,
          )}
          style={style}
        >
          {textarea}
          <div
            className="dds-text-area__actions"
            // 버튼 사이 빈 곳을 눌러도 입력에 포커스가 간다.
            onMouseDown={(event) => {
              if (event.target !== event.currentTarget) return;
              event.preventDefault();
              innerRef.current?.focus();
            }}
          >
            {startActions}
            <span className="dds-text-area__actions-end">
              {counter}
              {endActions}
            </span>
          </div>
        </div>
      );
    }
    if (!counter) return textarea;

    return (
      <div className="dds-text-area__wrapper">
        {textarea}
        {counter}
      </div>
    );
  },
);
TextArea.displayName = "TextArea";
markFieldControl(TextArea);
