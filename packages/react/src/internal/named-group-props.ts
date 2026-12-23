import type * as React from "react";

/** `role="group"` 묶음의 props. 이름 없는 묶음은 무엇의 묶음인지 읽히지 않아 이름 하나를 타입으로 요구한다. */
export type NamedGroupProps = Omit<React.HTMLAttributes<HTMLDivElement>, "role" | "aria-label" | "aria-labelledby"> &
  ({ "aria-label": string; "aria-labelledby"?: undefined } | { "aria-labelledby": string; "aria-label"?: undefined });
