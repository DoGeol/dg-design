import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { Button } from "../button/Button";
import { mergeRefs } from "../internal/merge-refs";
import { closeOnTab, handleOpenKeyDown } from "../internal/select-core";
import { SelectSheet } from "../internal/select-sheet";
import { comboboxOf, useMultiSelectContext } from "./multi-select-context";
import {
  MultiSelectContentSearch,
  MultiSelectCreateItem,
  MultiSelectSearchFeedback,
} from "./multi-select-search";

export interface MultiSelectContentProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Sheet 표시일 때 위에 보일 제목. 없으면 Field 라벨이 dialog 이름이 된다. */
  title?: React.ReactNode;
  /** 보일 옵션이 없을 때의 문구. 검색을 쓰면 기본은 "검색 결과가 없습니다."이고, `null`이면 넣지 않는다. */
  emptyText?: React.ReactNode;
}

/** ref와 속성은 목록(listbox)에 붙는다. 검색 모드 팝오버의 `className`·`style`만 검색 입력을 함께 담은 패널에 붙는다. */
export const MultiSelectContent = React.forwardRef<HTMLDivElement, MultiSelectContentProps>(
  (
    { className, style, onKeyDown, title, emptyText, children, "aria-describedby": ariaDescribedBy, ...props },
    ref,
  ) => {
    const context = useMultiSelectContext("MultiSelect.Content");
    const { search, sheet } = context;
    const panelRef = React.useMemo(
      () =>
        mergeRefs(
          context.contentRef as React.RefObject<HTMLDivElement | null>,
          context.setContentNode as React.Ref<HTMLDivElement>,
        ),
      [context.contentRef, context.setContentNode],
    );
    const setRef = React.useMemo(() => mergeRefs(ref, panelRef), [ref, panelRef]);
    const emptyId = React.useId();
    if (!context.present || !context.container) return null;

    // Trigger에 id를 직접 주면 context.triggerId인 요소는 문서에 없다.
    const triggerId = comboboxOf(context.triggerNode)?.id || context.triggerId;
    const state = context.open ? "open" : "closed";
    // listbox에는 옵션만 둘 수 있어, 검색 입력·안내와 함께 담을 패널을 따로 둔다.
    const inPanel = search !== undefined && !sheet;
    const empty = !search && emptyText != null && context.options.length === 0;

    const listbox = (
      <div
        ref={sheet || inPanel ? ref : setRef}
        id={context.contentId}
        role="listbox"
        tabIndex={-1}
        aria-multiselectable="true"
        aria-labelledby={triggerId}
        aria-describedby={[empty && emptyId, ariaDescribedBy].filter(Boolean).join(" ") || undefined}
        data-state={state}
        className={clsx(
          sheet || inPanel ? "dds-select__listbox" : "dds-select__content",
          !inPanel && className,
        )}
        style={inPanel ? undefined : style}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          // Sheet에서는 Tab이 "완료" 버튼으로, 패널 안 검색에서는 Shift+Tab이 검색 입력으로 간다.
          if (!sheet && !(search && event.shiftKey)) closeOnTab(event, context.setOpen);
          // 열린 상태 typeahead는 Select와 같다 — 포커스만 옮기고 값은 Enter·클릭이 정한다.
          const handled = handleOpenKeyDown(
            event,
            context.contentRef.current,
            context.options,
            context.typeahead,
          );
          if (handled) event.preventDefault();
        }}
        {...props}
      >
        {children}
        {search?.showCreate ? <MultiSelectCreateItem /> : null}
        {empty ? (
          <div id={emptyId} className="dds-select__empty">
            {emptyText}
          </div>
        ) : null}
      </div>
    );
    const body = search ? (
      <>
        {search.mode === "content" ? <MultiSelectContentSearch /> : null}
        {listbox}
        <MultiSelectSearchFeedback
          emptyText={emptyText === undefined ? "검색 결과가 없습니다." : emptyText}
        />
      </>
    ) : (
      listbox
    );

    return createPortal(
      sheet ? (
        <SelectSheet
          ref={panelRef}
          open={context.open}
          title={title}
          labelledBy={context.labelledBy ?? triggerId}
        >
          {body}
          {/* 골라도 닫히지 않으니 끝낼 버튼이 있어야 한다 — 터치 스크린리더에는 Escape가 없다. */}
          <Button className="dds-multi-select__done" onClick={() => context.setOpen(false)}>
            완료
          </Button>
        </SelectSheet>
      ) : inPanel ? (
        <div
          ref={panelRef}
          data-state={state}
          className={clsx("dds-select__content", className)}
          style={style}
          // 트리거 안 검색은 DOM 포커스가 입력에 있어야 한다 — 목록의 무엇을 눌러도 빼앗지 않는다.
          onMouseDown={
            search.mode === "trigger" ? (event) => event.preventDefault() : undefined
          }
        >
          {body}
        </div>
      ) : (
        body
      ),
      context.container,
    );
  },
);
MultiSelectContent.displayName = "MultiSelect.Content";
