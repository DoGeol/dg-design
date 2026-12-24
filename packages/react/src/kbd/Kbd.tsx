import "./kbd.css";

import clsx from "clsx";
import * as React from "react";

export type KbdProps = React.HTMLAttributes<HTMLElement>;

export const Kbd = React.forwardRef<HTMLElement, KbdProps>(({ className, ...props }, ref) => (
  <kbd ref={ref} className={clsx("dds-kbd", className)} {...props} />
));
Kbd.displayName = "Kbd";
