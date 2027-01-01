import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { markFieldControl, useFieldControl } from "../field/field-context";
import { CheckIcon } from "../icon/check-icon";
import { MinusIcon } from "../icon/minus-icon";
import { mergeRefs } from "../internal/merge-refs";
import { transitionsSettled } from "../internal/motion-tokens";

import "./checkbox.css";

const checkbox = cva("dds-checkbox", {
  variants: {
    size: {
      small: "dds-checkbox--size_small",
      medium: "dds-checkbox--size_medium",
      large: "dds-checkbox--size_large",
    },
  },
  defaultVariants: {
    size: "medium",
  },
});

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "type">,
    VariantProps<typeof checkbox> {
  /** 부분 선택 상태. DOM 프로퍼티라 checked와 별개로 ref를 통해 반영한다. */
  indeterminate?: boolean;
  /** 기본값 "auto" — 포인터로 누른 변경에서만 아이콘이 150ms 페이드·스케일한다.
   * 키보드·폼 reset·외부 값 변경·최초 렌더는 언제나 즉시. 대량 선택 화면은 "none". */
  motion?: "auto" | "none";
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  (
    {
      className,
      size,
      indeterminate = false,
      motion = "auto",
      children,
      style,
      hidden,
      id,
      required,
      onClick,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const inputRef = React.useRef<HTMLInputElement>(null);

    React.useEffect(() => {
      if (inputRef.current) {
        inputRef.current.indeterminate = indeterminate;
      }
    }, [indeterminate]);

    const setRef = React.useMemo(() => mergeRefs(ref, inputRef), [ref]);
    const field = useFieldControl({
      id,
      required,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
    });

    // 포인터로 누른 변경만 모션을 허용한다. label을 눌러도 결국 input click 하나로 도착하므로
    // 여기 한 곳에서만 판단하면 label·input 클릭이 중복되지 않는다.
    // 키보드 활성화는 detail=0이라 같은 자리에서 걸러지고, 그때 남아 있던 모션 상태도 함께 꺼진다.
    // Safari는 label이 넘긴 input click도 detail=0이라, 바로 앞의 label 클릭을 기억해 구분한다.
    // 사용자가 preventDefault로 취소하면 값이 안 바뀌므로 모션도 켜지 않는다.
    const [pointerMotion, setPointerMotion] = React.useState(false);
    const labelClickRef = React.useRef(false);
    const handleClick = (event: React.MouseEvent<HTMLInputElement>) => {
      // 누르면 브라우저가 부분 선택을 끈다. 앱이 값을 쥐고 있으면 표시도 앱이 준 대로 둔다.
      if (props.checked !== undefined) event.currentTarget.indeterminate = indeterminate;
      onClick?.(event);
      const pointer = event.detail > 0 || labelClickRef.current;
      labelClickRef.current = false;
      setPointerMotion(motion === "auto" && pointer && !event.defaultPrevented);
    };

    return (
      <label
        className={clsx(checkbox({ size }), className)}
        style={style}
        hidden={hidden}
        onClick={(event) => {
          if (event.target !== inputRef.current) labelClickRef.current = event.detail > 0;
        }}
      >
        <input
          type="checkbox"
          ref={setRef}
          id={field.id}
          required={field.required}
          aria-describedby={field.describedBy}
          aria-invalid={field.invalid}
          className="dds-checkbox__input"
          {...props}
          onClick={handleClick}
        />
        <span
          className="dds-checkbox__box"
          aria-hidden="true"
          data-motion={pointerMotion ? "" : undefined}
          // 전환이 끝나면 바로 해제한다 — 포인터 뒤의 프로그램 변경·키보드 조작에 모션이 남지 않는다.
          onTransitionEnd={(event) => transitionsSettled(event.currentTarget) && setPointerMotion(false)}
        >
          <CheckIcon size={16} className="dds-checkbox__check-icon" />
          <MinusIcon size={16} className="dds-checkbox__dash-icon" />
        </span>
        {children != null ? <span className="dds-checkbox__label">{children}</span> : null}
      </label>
    );
  },
);
Checkbox.displayName = "Checkbox";
markFieldControl(Checkbox);
