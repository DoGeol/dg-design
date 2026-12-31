import "../internal/scroll-fade.css";
import "./table.css";

import clsx from "clsx";
import * as React from "react";

export interface TableRootProps extends React.TableHTMLAttributes<HTMLTableElement> {
  wrapperProps?: Omit<
    React.HTMLAttributes<HTMLDivElement>,
    "children" | "dangerouslySetInnerHTML"
  >;
  wrapperRef?: React.Ref<HTMLDivElement>;
  /** 첫 칸과 마지막 칸의 바깥쪽 여백을 없애 글자를 표 밖의 제목과 맞춘다. */
  flush?: boolean;
  /** 표를 카드처럼 테두리와 둥근 모서리로 감싼다. 회색 바탕에 바로 놓는 표에 쓴다. */
  framed?: boolean;
}

/**
 * 어드민 표는 뷰포트를 쉽게 넘친다 — table을 overflow-x:auto div로 감싼다.
 * table의 className·ref·HTML 속성은 기존처럼 table에 전달한다. 이름 있는
 * 키보드 스크롤 영역이 필요하면 wrapperProps와 wrapperRef를 별도로 쓴다.
 */
export const TableRoot = React.forwardRef<HTMLTableElement, TableRootProps>(
  ({ className, wrapperProps, wrapperRef, flush, framed, ...props }, ref) => (
    <div
      {...wrapperProps}
      ref={wrapperRef}
      className={clsx("dds-table__wrapper", framed && "dds-table__wrapper--framed", wrapperProps?.className)}
    >
      <table ref={ref} className={clsx("dds-table", flush && "dds-table--flush", className)} {...props} />
    </div>
  ),
);
TableRoot.displayName = "Table.Root";

export interface TableHeaderProps extends React.HTMLAttributes<HTMLTableSectionElement> {}

export const TableHeader = React.forwardRef<HTMLTableSectionElement, TableHeaderProps>(
  ({ className, ...props }, ref) => (
    <thead ref={ref} className={clsx("dds-table__header", className)} {...props} />
  ),
);
TableHeader.displayName = "Table.Header";

export interface TableBodyProps extends React.HTMLAttributes<HTMLTableSectionElement> {}

export const TableBody = React.forwardRef<HTMLTableSectionElement, TableBodyProps>(
  ({ className, ...props }, ref) => (
    <tbody ref={ref} className={clsx("dds-table__body", className)} {...props} />
  ),
);
TableBody.displayName = "Table.Body";

export interface TableFooterProps extends React.HTMLAttributes<HTMLTableSectionElement> {}

export const TableFooter = React.forwardRef<HTMLTableSectionElement, TableFooterProps>(
  ({ className, ...props }, ref) => (
    <tfoot ref={ref} className={clsx("dds-table__footer", className)} {...props} />
  ),
);
TableFooter.displayName = "Table.Footer";

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {}

export const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, ...props }, ref) => (
    <tr ref={ref} className={clsx("dds-table__row", className)} {...props} />
  ),
);
TableRow.displayName = "Table.Row";

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {}

// scope 기본값 "col": Head는 대부분 헤더 행의 열 머리글로 쓰인다. 행 머리글로 쓸
// 드문 경우는 소비자가 scope="row"를 넘겨 덮어쓸 수 있다 (신규 prop 아님, 네이티브 th 속성).
export const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, scope = "col", ...props }, ref) => (
    <th ref={ref} scope={scope} className={clsx("dds-table__head", className)} {...props} />
  ),
);
TableHead.displayName = "Table.Head";

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {}

export const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, ...props }, ref) => (
    <td ref={ref} className={clsx("dds-table__cell", className)} {...props} />
  ),
);
TableCell.displayName = "Table.Cell";

export interface TableCaptionProps extends React.HTMLAttributes<HTMLTableCaptionElement> {}

export const TableCaption = React.forwardRef<HTMLTableCaptionElement, TableCaptionProps>(
  ({ className, ...props }, ref) => (
    <caption ref={ref} className={clsx("dds-table__caption", className)} {...props} />
  ),
);
TableCaption.displayName = "Table.Caption";

/**
 * compound: Table.Root/Header/Body/Footer/Row/Head/Cell/Caption.
 * 정렬·필터·선택·가상화 등 데이터 로직은 없다 — 스타일드 마크업만 제공하고
 * 나머지는 소비자(tanstack 등) 몫이다.
 */
export const Table = {
  Root: TableRoot,
  Header: TableHeader,
  Body: TableBody,
  Footer: TableFooter,
  Row: TableRow,
  Head: TableHead,
  Cell: TableCell,
  Caption: TableCaption,
};
