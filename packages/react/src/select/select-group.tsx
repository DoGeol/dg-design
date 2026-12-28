import clsx from "clsx";
import * as React from "react";

import { SelectGroupContext } from "./select-context";

export interface SelectGroupProps extends React.HTMLAttributes<HTMLDivElement> {}

export const SelectGroup = React.forwardRef<HTMLDivElement, SelectGroupProps>(
  ({ className, children, ...props }, ref) => {
    const labelId = React.useId();
    return (
      <SelectGroupContext.Provider value={labelId}>
        <div
          ref={ref}
          role="group"
          aria-labelledby={labelId}
          className={clsx("dds-select__group", className)}
          {...props}
        >
          {children}
        </div>
      </SelectGroupContext.Provider>
    );
  },
);
SelectGroup.displayName = "Select.Group";

export interface SelectLabelProps extends React.HTMLAttributes<HTMLDivElement> {}

export const SelectLabel = React.forwardRef<HTMLDivElement, SelectLabelProps>(
  ({ className, id, ...props }, ref) => {
    const groupLabelId = React.useContext(SelectGroupContext);
    return (
      <div
        ref={ref}
        id={id ?? groupLabelId}
        className={clsx("dds-select__label", className)}
        {...props}
      />
    );
  },
);
SelectLabel.displayName = "Select.Label";
