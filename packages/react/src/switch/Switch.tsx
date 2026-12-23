import "./switch.css";

import { cva, type VariantProps } from "class-variance-authority";
import clsx from "clsx";
import * as React from "react";

import { markFieldControl, useFieldControl } from "../field/field-context";

const switchRoot = cva("dds-switch", {
  variants: {
    size: {
      small: "dds-switch--size_small",
      medium: "dds-switch--size_medium",
      large: "dds-switch--size_large",
    },
    labelPlacement: {
      end: "",
      start: "dds-switch--label_start",
    },
  },
  defaultVariants: {
    size: "medium",
    labelPlacement: "end",
  },
});

export interface SwitchProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "type" | "role">,
    VariantProps<typeof switchRoot> {}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  (
    {
      className,
      size,
      labelPlacement,
      children,
      style,
      hidden,
      id,
      required,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref,
  ) => {
    const field = useFieldControl({
      id,
      required,
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
    });

    return (
      <label
        className={clsx(switchRoot({ size, labelPlacement }), className)}
        style={style}
        hidden={hidden}
      >
        <input
          type="checkbox"
          role="switch"
          ref={ref}
          id={field.id}
          required={field.required}
          aria-describedby={field.describedBy}
          aria-invalid={field.invalid}
          className="dds-switch__input"
          {...props}
        />
        <span className="dds-switch__track" aria-hidden="true">
          <span className="dds-switch__thumb" />
        </span>
        {children != null ? <span className="dds-switch__label">{children}</span> : null}
      </label>
    );
  },
);
Switch.displayName = "Switch";
markFieldControl(Switch);
