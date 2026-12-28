import clsx from "clsx";
import * as React from "react";

import { Collapsible } from "../collapsible/Collapsible";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { devWarn } from "../internal/dev-warning";
import { useControllableState } from "../internal/use-controllable-state";
import { useSelectionIndicator } from "../internal/use-selection-indicator";
import {
  useTableOfContentsActiveId,
  type UseTableOfContentsActiveIdOptions,
} from "./use-table-of-contents-active-id";
// icon.css 뒤에 실려야 화살표 색이 이긴다.
import "./table-of-contents.css";

export { useTableOfContentsActiveId, type UseTableOfContentsActiveIdOptions };

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export interface TableOfContentsItem {
  /** 문서 내 대상 요소의 id (# 제외) */
  id: string;
  /** 목차에 표시할 텍스트 라벨 */
  label: string;
  /** 문서 내 상대적 깊이 (1~6) */
  depth: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface TableOfContentsBaseProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  /** 목차 항목 목록 */
  items: readonly TableOfContentsItem[];
  /** 목차의 접근 가능한 이름(aria-label) 및 제목/접기 버튼 문구 */
  label: string;
  /** 현재 활성화된 항목의 id. 일치하는 항목에 aria-current="location"이 부여됩니다. */
  activeId?: string | null;
}

export interface TableOfContentsInlineProps extends TableOfContentsBaseProps {
  /** inline 목차. 펼침 상태를 항상 유지합니다. */
  variant?: "inline";
  open?: never;
  defaultOpen?: never;
  onOpenChange?: never;
}

export interface TableOfContentsCollapsibleProps
  extends TableOfContentsBaseProps {
  /** collapsible 목차. 접기/펼치기 가능한 구조를 가집니다. */
  variant: "collapsible";
  /** 제어형 열림 상태 */
  open?: boolean;
  /** 비제어형 기본 열림 상태 (기본 false) */
  defaultOpen?: boolean;
  /** 열림 상태 변경 콜백 */
  onOpenChange?: (open: boolean) => void;
}

export type TableOfContentsProps =
  | TableOfContentsInlineProps
  | TableOfContentsCollapsibleProps;

interface NormalizedItem extends Omit<TableOfContentsItem, "depth"> {
  depth: number;
}

interface TocTreeNode {
  item: NormalizedItem;
  children: TocTreeNode[];
}

function processItems(rawItems: readonly TableOfContentsItem[] | undefined): {
  valid: boolean;
  tree: TocTreeNode[];
} {
  if (!rawItems || rawItems.length === 0) {
    return { valid: false, tree: [] };
  }

  const seenIds = new Set<string>();
  const validItems: TableOfContentsItem[] = [];

  for (const item of rawItems) {
    const id = typeof item?.id === "string" ? item.id.trim() : "";
    const label = typeof item?.label === "string" ? item.label.trim() : "";

    if (!id || !label) {
      devWarn(
        `[TableOfContents] 항목의 id 또는 label이 비어 있어 제외되었습니다: id="${item?.id}", label="${item?.label}"`,
      );
      continue;
    }

    if (seenIds.has(id)) {
      devWarn(
        `[TableOfContents] 중복된 id("${id}")가 감지되어 첫 번째 항목만 유지됩니다.`,
      );
      continue;
    }

    seenIds.add(id);
    validItems.push({
      ...item,
      id,
      label,
    });
  }

  const firstValid = validItems[0];
  if (!firstValid || validItems.length === 0) {
    return { valid: false, tree: [] };
  }

  // depth 정규화:
  // 첫 항목 depth가 1이 아니면 1로 정규화한다.
  // 앞 항목보다 2단계 이상 깊으면 1단계만 내려간다.
  const normalizedItems: NormalizedItem[] = [];
  const depthShift = firstValid.depth - 1;

  for (let i = 0; i < validItems.length; i++) {
    const item = validItems[i];
    if (!item) continue;
    let depth: number;

    if (i === 0) {
      depth = 1;
    } else {
      const prev = normalizedItems[i - 1];
      const prevDepth = prev ? prev.depth : 1;
      const targetDepth = Math.max(1, item.depth - depthShift);
      if (targetDepth > prevDepth + 1) {
        depth = prevDepth + 1;
      } else {
        depth = targetDepth;
      }
    }

    normalizedItems.push({
      ...item,
      depth,
    });
  }

  // 중첩 ol/li 트리 구축
  const tree: TocTreeNode[] = [];
  const stack: { node: TocTreeNode; depth: number }[] = [];

  for (const item of normalizedItems) {
    const newNode: TocTreeNode = { item, children: [] };
    while (
      stack.length > 0 &&
      stack[stack.length - 1] &&
      (stack[stack.length - 1]?.depth ?? 0) >= item.depth
    ) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    if (!parent) {
      tree.push(newNode);
    } else {
      parent.node.children.push(newNode);
    }
    stack.push({ node: newNode, depth: item.depth });
  }

  return { valid: true, tree };
}

/** 목차가 자기 스크롤 영역에 있을 때 현재 항목이 그 안에서 보이게 한다. */
function useFollowActiveLink(activeId: string | null | undefined) {
  const linkRef = React.useRef<HTMLAnchorElement | null>(null);

  React.useEffect(() => {
    const link = linkRef.current;
    const nav = link?.closest("nav");
    // 사용자가 목차를 직접 훑는 중이면 끌고 가지 않는다. inert는 접힌 목차다.
    if (
      !link ||
      !nav ||
      !activeId ||
      link.closest("[inert]") ||
      // 터치는 탭한 뒤에도 :hover가 남아 훑는 중으로 보지 않는다.
      (nav.matches(":hover") && window.matchMedia?.("(hover: hover)").matches) ||
      nav.querySelector(":focus-visible")
    ) {
      return;
    }

    let scroller = link.parentElement;
    while (
      scroller &&
      !(
        scroller.scrollHeight > scroller.clientHeight &&
        /auto|scroll/.test(getComputedStyle(scroller).overflowY)
      )
    ) {
      scroller = scroller.parentElement;
    }

    // 본문까지 담은 스크롤 영역(페이지 포함)을 움직이면 읽던 자리를 잃는다.
    const target = document.getElementById(activeId);
    if (!scroller || !target || scroller.contains(target)) return;

    const top = scroller.getBoundingClientRect().top + scroller.clientTop;
    const rect = link.getBoundingClientRect();
    const above = rect.top - top;
    const below = rect.bottom - (top + scroller.clientHeight);
    if (above < 0) scroller.scrollTop += above;
    else if (below > 0) scroller.scrollTop += below;
  }, [activeId]);

  return linkRef;
}

function TocTree({
  nodes,
  activeId,
}: {
  nodes: readonly TocTreeNode[];
  activeId: string | null | undefined;
}) {
  const linkRef = useFollowActiveLink(activeId);
  const animateNextRef = React.useRef(false);
  const lastRef = React.useRef(activeId);
  // 표시선을 옮기는 훅의 layout effect보다 먼저 돌아야 한다.
  useIsomorphicLayoutEffect(() => {
    animateNextRef.current = lastRef.current !== activeId;
    lastRef.current = activeId;
  });
  // 표시선이 볼 항목은 늘 활성 링크 하나다. 그 링크가 바뀌면 같은 이름으로 다시 등록된다.
  const { containerRef, indicatorRef, registerItem, measured } = useSelectionIndicator<HTMLDivElement>({
    enabled: true,
    value: "active",
    animateNextRef,
  });
  const activeRef = React.useCallback(
    (node: HTMLAnchorElement | null) => {
      linkRef.current = node;
      registerItem("active", node);
    },
    [linkRef, registerItem],
  );
  return (
    <div ref={containerRef} className="dds-table-of-contents__track" data-indicator={measured ? "" : undefined}>
      <span ref={indicatorRef} aria-hidden="true" className="dds-table-of-contents__indicator" />
      {renderTocTree(nodes, activeId, activeRef)}
    </div>
  );
}

function renderTocTree(
  nodes: readonly TocTreeNode[],
  activeId: string | null | undefined,
  activeRef: React.Ref<HTMLAnchorElement>,
): React.ReactNode {
  if (nodes.length === 0) return null;

  return (
    <ol className="dds-table-of-contents__list">
      {nodes.map((node) => {
        const isActive = activeId != null && activeId === node.item.id;
        return (
          <li
            key={node.item.id}
            className="dds-table-of-contents__item"
            data-depth={node.item.depth}
          >
            <a
              ref={isActive ? activeRef : undefined}
              href={`#${encodeURIComponent(node.item.id)}`}
              className="dds-table-of-contents__link"
              aria-current={isActive ? "location" : undefined}
            >
              {node.item.label}
            </a>
            {node.children.length > 0
              ? renderTocTree(node.children, activeId, activeRef)
              : null}
          </li>
        );
      })}
    </ol>
  );
}

interface CollapsibleContentWrapperProps
  extends Omit<TableOfContentsCollapsibleProps, "variant"> {
  tree: readonly TocTreeNode[];
}

const CollapsibleNav = React.forwardRef<HTMLElement, CollapsibleContentWrapperProps>(
  (props, ref) => {
    const {
      label,
      activeId,
      className,
      items: _items,
      tree,
      open: openProp,
      defaultOpen = false,
      onOpenChange,
      ...rest
    } = props;

    const [open, setOpen] = useControllableState({
      value: openProp,
      controlled: "open" in props,
      defaultValue: defaultOpen,
      onChange: onOpenChange,
    });

    const triggerRef = React.useRef<HTMLButtonElement>(null);
    const contentRef = React.useRef<HTMLDivElement>(null);
    const prevOpenRef = React.useRef(open);

    // 프로그램적으로 접힐 때 초점이 내용 안에 있으면 트리거로 복귀
    useIsomorphicLayoutEffect(() => {
      if (prevOpenRef.current && !open) {
        if (
          contentRef.current &&
          contentRef.current.contains(document.activeElement)
        ) {
          triggerRef.current?.focus();
        }
      }
      prevOpenRef.current = open;
    }, [open]);

    return (
      <nav
        {...rest}
        ref={ref}
        aria-label={label}
        className={clsx(
          "dds-table-of-contents",
          "dds-table-of-contents--collapsible",
          className,
        )}
      >
        <Collapsible.Root open={open} onOpenChange={setOpen}>
          <Collapsible.Trigger
            ref={triggerRef}
            className="dds-table-of-contents__trigger"
          >
            <span className="dds-table-of-contents__trigger-label">{label}</span>
            <ChevronDownIcon
              aria-hidden="true"
              className="dds-table-of-contents__chevron"
            />
          </Collapsible.Trigger>
          <Collapsible.Content
            ref={contentRef}
            className="dds-table-of-contents__content"
          >
            <TocTree nodes={tree} activeId={activeId} />
          </Collapsible.Content>
        </Collapsible.Root>
      </nav>
    );
  },
);
CollapsibleNav.displayName = "TableOfContents.CollapsibleNav";

export const TableOfContents = React.forwardRef<
  HTMLElement,
  TableOfContentsProps
>((props, ref) => {
  const { items, label, activeId, variant = "inline", className, ...rest } =
    props;

  const { valid, tree } = React.useMemo(() => processItems(items), [items]);

  // 유효 항목이 0개거나 label이 비어있으면 null 렌더 (빈 nav·접기 버튼을 만들지 않는다)
  if (!valid || !label || !label.trim()) {
    return null;
  }

  if (variant === "collapsible") {
    return (
      <CollapsibleNav
        {...(rest as TableOfContentsCollapsibleProps)}
        ref={ref}
        className={className}
        items={items}
        label={label}
        activeId={activeId}
        tree={tree}
      />
    );
  }

  return (
    <nav
      {...rest}
      ref={ref}
      aria-label={label}
      className={clsx(
        "dds-table-of-contents",
        "dds-table-of-contents--inline",
        className,
      )}
    >
      <p className="dds-table-of-contents__title">{label}</p>
      <TocTree nodes={tree} activeId={activeId} />
    </nav>
  );
});

TableOfContents.displayName = "TableOfContents";
