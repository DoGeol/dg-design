import "./heading.css";

import clsx from "clsx";
import * as React from "react";

const LEVEL = { page: "h1", section: "h2", card: "h3" } as const;

export interface HeadingProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  /** 페이지(24) · 묶음(18, 기본) · 카드(16) 제목. 모양만 정하고 문서 단계는 `as`가 정한다. */
  size?: "page" | "section" | "card";
  /** 제목 요소. 기본은 page `h1`, section `h2`, card `h3`다. */
  as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  /** 제목 요소의 id. 묶음의 `aria-labelledby`로 잇는다. */
  titleId?: string;
  /** 제목 옆 건수. 제목의 일부로 읽히니 단위를 붙여 준다(`"12건"`). */
  count?: React.ReactNode;
  description?: React.ReactNode;
  /** 오른쪽 행동. 좁으면 아래로 내려간다. */
  action?: React.ReactNode;
}

/** 제목 줄 — 제목·건수·설명과 오른쪽 행동. */
export const Heading = React.forwardRef<HTMLDivElement, HeadingProps>(
  ({ title, size = "section", as: Title = LEVEL[size], titleId, count, description, action, className, ...props }, ref) => (
    <div ref={ref} className={clsx("dds-heading", `dds-heading--size_${size}`, className)} {...props}>
      <div className="dds-heading__text">
        <Title id={titleId} className="dds-heading__title">
          {title}
          {count != null && (
            <>
              {" "}
              <span className="dds-heading__count">{count}</span>
            </>
          )}
        </Title>
        {description && <p className="dds-heading__description">{description}</p>}
      </div>
      {action && <div className="dds-heading__action">{action}</div>}
    </div>
  ),
);
Heading.displayName = "Heading";
