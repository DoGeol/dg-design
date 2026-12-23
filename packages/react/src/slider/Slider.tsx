import "./slider.css";

import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { markFieldControl, useFieldControl } from "../field/field-context";
import { mergeRefs } from "../internal/merge-refs";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

const slider = cva("dds-slider", {
  variants: {
    size: {
      small: "dds-slider--size_small",
      medium: "dds-slider--size_medium",
    },
  },
  defaultVariants: {
    size: "medium",
  },
});

export interface SliderProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "type">,
    VariantProps<typeof slider> {}

function calculateFillPercent(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  const clamped = Math.min(Math.max(value, min), max);
  const percent = ((clamped - min) / (max - min)) * 100;
  return Number.isFinite(percent) ? percent : 0;
}

export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
  (
    {
      className,
      size,
      min = 0,
      max = 100,
      step = 1,
      value,
      defaultValue,
      onChange,
      onInput,
      id,
      style,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const minVal = Number(min);
    const maxVal = Number(max);

    const isControlled = value !== undefined;
    const [inputValue, setInputValue] = React.useState<number>(() =>
      Number(value ?? defaultValue ?? (minVal + maxVal) / 2),
    );

    // 브라우저는 값을 step·범위에 맞춰 고치고(defaultValue 7·step 5 → 5) form reset으로도 되돌린다 —
    // 채움은 prop이 아니라 input의 실제 값을 따른다.
    const innerRef = React.useRef<HTMLInputElement>(null);
    const setRef = React.useMemo(() => mergeRefs(ref, innerRef), [ref]);
    // 그리기 전에 맞춘다 — controlled 값이 바뀔 때 채움이 엄지보다 한 프레임 늦지 않게.
    useIsomorphicLayoutEffect(() => {
      if (innerRef.current) setInputValue(innerRef.current.valueAsNumber);
    }, [value, min, max, step]);
    React.useEffect(() => {
      const input = innerRef.current;
      const form = input?.form;
      if (isControlled || !form) return;
      // reset 이벤트는 값이 되돌려지기 전에 온다 — 한 틱 뒤에 읽는다.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const reset = () => {
        timer = setTimeout(() => setInputValue(input.valueAsNumber));
      };
      form.addEventListener("reset", reset);
      return () => {
        form.removeEventListener("reset", reset);
        clearTimeout(timer);
      };
    }, [isControlled]);

    const fillPercent = calculateFillPercent(inputValue, minVal, maxVal);

    const handleInput: React.InputEventHandler<HTMLInputElement> = (event) => {
      onInput?.(event);
      if (!isControlled) {
        setInputValue(Number(event.currentTarget.value));
      }
    };

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(event);
      if (!isControlled) {
        setInputValue(Number(event.currentTarget.value));
      }
    };

    // range에는 required가 없다 — Field.Root의 required도 읽지 않는다.
    const field = useFieldControl({ id, "aria-describedby": ariaDescribedBy, "aria-invalid": ariaInvalid });

    const mergedStyle: React.CSSProperties = {
      ...style,
      ["--dds-slider-fill" as string]: `${fillPercent}%`,
    };

    return (
      <input
        type="range"
        ref={setRef}
        id={field.id}
        min={min}
        max={max}
        step={step}
        value={value}
        defaultValue={defaultValue}
        aria-describedby={field.describedBy}
        aria-invalid={field.invalid}
        className={clsx(slider({ size }), className)}
        style={mergedStyle}
        onInput={handleInput}
        onChange={handleChange}
        {...props}
      />
    );
  },
);
Slider.displayName = "Slider";
markFieldControl(Slider);
