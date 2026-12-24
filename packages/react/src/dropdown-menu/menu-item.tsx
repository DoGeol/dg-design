import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";

export interface MenuItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** 자식 링크에 항목의 모양과 동작을 얹는다 (예: `<a href>`, 라우터 Link). */
  asChild?: boolean;
  /** 선택됐을 때 호출된다. 호출 뒤 메뉴는 항상 닫힌다. */
  onSelect?: () => void;
  /** critical은 삭제 같은 파괴적 동작 — 글자·하이라이트가 critical 색을 쓴다. */
  intent?: "neutral" | "critical";
}

function block(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * 링크에는 네이티브 disabled가 없다. 자식 자신의 onClick까지 멈춰야 해서 캡처 단계에서 막고,
 * 가운데 클릭은 click이 아니라 auxclick으로 새 탭을 열어 함께 막는다.
 */
const disabledChildProps = {
  "aria-disabled": true,
  "data-disabled": "",
  onClickCapture: block,
  onAuxClickCapture: block,
};

/** 메뉴를 연 Enter를 계속 누르고 있으면 포커스를 받은 첫 항목이 되풀이해 눌린다. */
export function ignoreHeldEnter(event: React.KeyboardEvent) {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
}

/**
 * 닫히는 동안에도 패널은 화면에 남아 두 번째 누름이 항목에 닿는다. 삭제가 두 번 가고 포커스가 트리거를 떠난다.
 * pointer-events로 막으면 누름이 메뉴 아래의 것에 닿으므로 받아서 버린다.
 */
export function ignoreWhileClosing(
  open: boolean,
  { onClickCapture, onMouseDown }: Pick<React.HTMLAttributes<HTMLDivElement>, "onClickCapture" | "onMouseDown">,
): React.HTMLAttributes<HTMLDivElement> {
  return open ? { onClickCapture, onMouseDown } : { onClickCapture: block, onMouseDown: (event) => event.preventDefault() };
}

/** DropdownMenu.Item과 ContextMenu.Item이 함께 쓴다. 메뉴를 닫는 법만 각자 넘긴다. */
export const MenuItem = React.forwardRef<HTMLButtonElement, MenuItemProps & { close: () => void }>(
  (
    { asChild, className, intent = "neutral", disabled, onSelect, close, onClick, onKeyDown, onKeyUp, ...props },
    ref,
  ) => {
    const spaceDownRef = React.useRef(false);
    const Comp: React.ElementType = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : "button"}
        role="menuitem"
        tabIndex={-1}
        disabled={asChild ? undefined : disabled}
        className={clsx(
          "dds-dropdown-menu__item",
          intent === "critical" && "dds-dropdown-menu__item--intent_critical",
          className,
        )}
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          onSelect?.();
          close();
        }}
        // 링크는 Space로 눌리지 않는다. 버튼처럼 뗄 때 누른다 — 누를 때 닫으면 포커스를 돌려받은
        // 트리거 버튼이 같은 Space의 나머지를 받아 메뉴를 다시 연다.
        onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
          onKeyDown?.(event);
          ignoreHeldEnter(event);
          spaceDownRef.current =
            event.key === " " && !event.defaultPrevented && event.currentTarget.tagName !== "BUTTON";
          if (spaceDownRef.current) event.preventDefault();
        }}
        onKeyUp={(event: React.KeyboardEvent<HTMLButtonElement>) => {
          onKeyUp?.(event);
          if (event.key !== " " || !spaceDownRef.current) return;
          spaceDownRef.current = false;
          if (!event.defaultPrevented) event.currentTarget.click();
        }}
        {...props}
        {...(asChild && disabled && disabledChildProps)}
      />
    );
  },
);
MenuItem.displayName = "MenuItem";
