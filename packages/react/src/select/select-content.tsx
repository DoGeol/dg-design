import clsx from "clsx";
import * as React from "react";
import { createPortal } from "react-dom";

import { Button } from "../button/Button";
import { mergeRefs } from "../internal/merge-refs";
import { closeOnTab, handleOpenKeyDown } from "../internal/select-core";
import { SelectSearchInput, SelectSearchStatus } from "../internal/select-search";
import { SelectSheet } from "../internal/select-sheet";
import { useSelectContext } from "./select-context";

export interface SelectContentProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Sheet 표시일 때 위에 보일 제목. 없으면 Field 라벨이 dialog 이름이 된다. 팝오버에서는 쓰지 않는다. */
  title?: React.ReactNode;
  /**
   * 옵션이 하나도 없을 때(불러오는 중 등) 목록에 보일 문구.
   * 검색을 쓰면 보일 옵션이 없을 때의 문구이고 기본은 "검색 결과가 없습니다."다. `null`이면 넣지 않는다.
   */
  emptyText?: React.ReactNode;
}

/** 목록의 무엇을 눌러도 검색 입력에서 포커스를 빼앗지 않는다. */
function keepSearchFocus(event: React.MouseEvent) {
  if (!(event.target as HTMLElement).closest("input, .dds-select__done")) event.preventDefault();
}

/** ref와 속성은 목록(listbox)에 붙는다. 검색 팝오버의 `className`·`style`만 검색 입력을 함께 담은 패널에 붙는다. */
export const SelectContent = React.forwardRef<HTMLDivElement, SelectContentProps>(
  (
    { className, style, onKeyDown, title, emptyText, children, "aria-describedby": ariaDescribedBy, ...props },
    ref,
  ) => {
    const context = useSelectContext("Select.Content");
    const { search, sheet } = context;
    // Sheet 표시(dialog)와 검색 팝오버에서는 바깥 패널이 presence·포커스·바깥 클릭 기준이다.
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
    const triggerId = context.triggerNode?.id || context.triggerId;
    const labelledBy = context.labelledBy ?? triggerId;
    const state = context.open ? "open" : "closed";
    // listbox에는 옵션만 둘 수 있어, 검색 입력·안내와 함께 담을 패널을 따로 둔다.
    const inPanel = search !== undefined && !sheet;
    const empty = !search && emptyText != null && context.options.length === 0;
    const popoverClass = clsx(
      "dds-select__content",
      // 칩 트리거는 좁아서 트리거 폭을 따르면 선택지가 잘린다 — 패널 최소 폭을 따로 준다.
      context.triggerNode?.classList.contains("dds-select__trigger--variant_chip") && "dds-select__content--chip",
      className,
    );

    const listbox = (
      <div
        ref={sheet || inPanel ? ref : setRef}
        id={context.contentId}
        role="listbox"
        tabIndex={-1}
        aria-labelledby={triggerId}
        aria-describedby={[empty && emptyId, ariaDescribedBy].filter(Boolean).join(" ") || undefined}
        data-state={state}
        className={
          inPanel ? "dds-select__listbox" : sheet ? clsx("dds-select__listbox", className) : popoverClass
        }
        style={inPanel ? undefined : style}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          closeOnTab(event, context.setOpen);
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
        {empty ? (
          <div id={emptyId} className="dds-select__empty">
            {emptyText}
          </div>
        ) : null}
      </div>
    );

    const body = search ? (
      <>
        <SelectSearchInput
          search={search}
          sheet={sheet}
          setOpen={context.setOpen}
          aria-controls={context.contentId}
          aria-autocomplete="list"
          aria-activedescendant={
            search.activeValue === undefined ? undefined : search.optionId(search.activeValue)
          }
          aria-labelledby={
            search.searchProps["aria-labelledby"] ?? (search.searchProps["aria-label"] ? undefined : labelledBy)
          }
          className="dds-select__search"
          onNavigate={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              search.moveActive(event.key === "ArrowDown" ? 1 : -1);
            } else if (event.key === "Enter") {
              event.preventDefault();
              // 누른 것과 같게 한다 — Option의 onClick과 그 preventDefault도 그대로 듣는다.
              if (search.activeValue !== undefined) {
                document.getElementById(search.optionId(search.activeValue))?.click();
              }
            }
          }}
        />
        {listbox}
        <SelectSearchStatus className="dds-select__status" empty={search.empty}>
          {emptyText}
        </SelectSearchStatus>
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
          labelledBy={labelledBy}
          // 결과가 줄 때 입력이 움직이거나 화면 키보드 뒤로 내려가지 않게 높이를 고정한다.
          size={search ? "tall" : "fit"}
          onMouseDown={search && keepSearchFocus}
        >
          {body}
          {/* 결과가 없으면 고를 것도 없다 — 터치 스크린리더에는 Escape가 없어 나갈 버튼을 둔다. */}
          {search ? (
            <Button
              intent="neutral"
              variant="weak"
              className="dds-select__done"
              onClick={() => context.setOpen(false)}
            >
              닫기
            </Button>
          ) : null}
        </SelectSheet>
      ) : inPanel ? (
        <div
          ref={panelRef}
          data-state={state}
          className={popoverClass}
          style={style}
          onMouseDown={keepSearchFocus}
        >
          {body}
        </div>
      ) : (
        listbox
      ),
      context.container,
    );
  },
);
SelectContent.displayName = "Select.Content";
