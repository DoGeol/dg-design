import "./description-list.css";

import clsx from "clsx";
import * as React from "react";

export interface DescriptionListRootProps extends React.HTMLAttributes<HTMLDListElement> {
  /**
   * - `inline`(기본): 이름은 왼쪽, 값은 오른쪽. 이름 열은 가장 긴 이름에 맞춘다.
   * - `stacked`: 이름 아래에 값. 폭이 되는 만큼 여러 단으로 늘어놓는다.
   */
  layout?: "inline" | "stacked";
}

export const DescriptionListRoot = React.forwardRef<HTMLDListElement, DescriptionListRootProps>(
  ({ layout = "inline", className, ...props }, ref) => (
    <dl ref={ref} className={clsx("dds-description-list", `dds-description-list--layout_${layout}`, className)} {...props} />
  ),
);
DescriptionListRoot.displayName = "DescriptionList.Root";

export interface DescriptionListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 항목의 이름. 값은 children으로 준다. */
  label: React.ReactNode;
}

export const DescriptionListItem = React.forwardRef<HTMLDivElement, DescriptionListItemProps>(
  ({ label, className, children, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-description-list__item", className)} {...props}>
      <dt className="dds-description-list__label">{label}</dt>
      <dd className="dds-description-list__value">{children}</dd>
    </div>
  ),
);
DescriptionListItem.displayName = "DescriptionList.Item";

export const DescriptionList = {
  Root: DescriptionListRoot,
  Item: DescriptionListItem,
};
