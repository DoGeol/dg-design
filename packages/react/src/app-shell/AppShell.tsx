import "./app-shell.css";

import { Slot } from "@radix-ui/react-slot";
import clsx from "clsx";
import * as React from "react";

import { Button } from "../button/Button";
import { MenuIcon } from "../icon/menu-icon";
import { devWarn } from "../internal/dev-warning";
import { SheetBody, SheetClose, SheetContent, SheetOverlay, SheetRoot, SheetTitle, SheetToolbar, SheetTrigger } from "../sheet/Sheet";
import { Spinner } from "../spinner/Spinner";

/** app-shell.css의 `@media`와 같은 값이어야 한다. */
const NARROW = "(max-width: 40rem)";
const ITEM = "dds-app-shell__nav-item";
/** 아래 탭 한 칸이 손가락으로 누를 만한 폭을 지키는 한계. */
const MAX_TABS = 5;

export interface AppShellMessages {
  /** 맨 처음 Tab을 누르면 나오는 링크. */
  skip: string;
  openMenu: string;
  closeMenu: string;
}
const DEFAULT_MESSAGES: AppShellMessages = { skip: "본문으로 바로 가기", openMenu: "메뉴 열기", closeMenu: "메뉴 닫기" };

interface AppShellContextValue {
  menu: "list" | "icon";
  mainId: string;
  messages: AppShellMessages;
  open: boolean;
  setOpen: (open: boolean) => void;
}
const AppShellContext = React.createContext<AppShellContextValue | null>(null);

function useAppShell(part: string) {
  const context = React.useContext(AppShellContext);
  if (!context) throw new Error(`AppShell.${part} must be used within AppShell.Root`);
  return context;
}

export interface AppShellRootProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 메뉴의 모양. `list`(기본)는 메뉴가 많은 관리 화면용이고 좁은 화면에서 왼쪽 서랍이 된다.
   * `icon`은 메뉴가 다섯 개까지일 때 쓰고 좁은 화면에서 아래 탭이 된다.
   */
  menu?: "list" | "icon";
  /** 본문의 id. "본문으로 바로 가기"가 가리킨다. 기본값은 "main". */
  mainId?: string;
  /** 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<AppShellMessages>;
}

/** 상단바·메뉴·본문의 자리를 잡는다. 스크롤은 페이지가 하고 상단바와 메뉴는 붙어 있는다. 세 부품을 직속 자식으로 둔다. */
export const AppShellRoot = React.forwardRef<HTMLDivElement, AppShellRootProps>(
  ({ menu = "list", mainId = "main", messages: custom, className, children, ...props }, ref) => {
    const [open, setOpen] = React.useState(false);
    const messages = {
      ...DEFAULT_MESSAGES,
      ...Object.fromEntries(Object.entries(custom ?? {}).filter(([, value]) => value !== undefined)),
    };
    return (
      <AppShellContext.Provider value={{ menu, mainId, messages, open, setOpen }}>
        {/* 서랍의 틀은 메뉴 버튼까지 감싼다. Safari는 버튼을 눌러도 포커스를 주지 않아, 닫은 뒤 돌아갈 버튼을 Trigger가 알려 준다. */}
        <SheetRoot side="left" open={open} onOpenChange={setOpen}>
          <div ref={ref} className={clsx("dds-app-shell", `dds-app-shell--menu_${menu}`, className)} {...props}>
            <a className="dds-app-shell__skip" href={`#${mainId}`}>
              {messages.skip}
            </a>
            {children}
          </div>
        </SheetRoot>
      </AppShellContext.Provider>
    );
  },
);
AppShellRoot.displayName = "AppShell.Root";

/** 상단바. 목록 메뉴면 좁은 화면에서 맨 앞에 메뉴 버튼이 저절로 붙는다. */
export const AppShellHeader = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>(
  ({ className, children, ...props }, ref) => {
    const { menu, messages } = useAppShell("Header");
    return (
      <header ref={ref} className={clsx("dds-app-shell__header", className)} {...props}>
        {menu === "list" && (
          <SheetTrigger asChild>
            <Button type="button" intent="neutral" variant="ghost" iconOnly className="dds-app-shell__menu-button" aria-label={messages.openMenu}>
              <MenuIcon size={20} />
            </Button>
          </SheetTrigger>
        )}
        {children}
      </header>
    );
  },
);
AppShellHeader.displayName = "AppShell.Header";

/** 메뉴. `NavGroup`을 자식으로 둔다. 목록 메뉴의 서랍에는 같은 자식을 한 번 더 그린다. */
export const AppShellNav = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>(
  ({ className, children, "aria-label": label = "메뉴", ...props }, ref) => {
    const { menu, messages, open, setOpen } = useAppShell("Nav");
    const navRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
      if (menu !== "icon") return;
      const count = navRef.current?.querySelectorAll(`.${ITEM}`).length ?? 0;
      if (count > MAX_TABS) devWarn(`AppShell의 아이콘 메뉴는 ${MAX_TABS}개까지다(지금 ${count}개). 좁은 화면의 아래 탭이 누르기 어려워진다. menu="list"를 쓴다.`);
    }, [menu, children]);

    // 열어 둔 채 화면을 넓히면 옆 메뉴가 나온다. 서랍이 남으면 같은 메뉴가 둘이다.
    React.useEffect(() => {
      if (!open) return;
      const narrow = window.matchMedia?.(NARROW);
      if (!narrow) return;
      const close = () => !narrow.matches && setOpen(false);
      narrow.addEventListener("change", close);
      return () => narrow.removeEventListener("change", close);
    }, [open, setOpen]);

    /** 화면을 옮기면 닫는다. 새 탭으로 여는 누르기는 남긴다. 라우터의 Link가 기본 동작을 막으므로 defaultPrevented는 보지 않는다. */
    const closeOnMove = (event: React.MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if ((event.target as Element).closest(`a[href], .${ITEM}`)) setOpen(false);
    };

    return (
      <>
        <nav ref={ref} aria-label={label} className={clsx("dds-app-shell__nav", className)} {...props}>
          <div ref={navRef} className="dds-app-shell__groups">
            {children}
          </div>
        </nav>
        {menu === "list" && (
          <>
            <SheetOverlay />
            <SheetContent className="dds-app-shell__drawer">
              <SheetToolbar>
                <SheetTitle>{label}</SheetTitle>
                <SheetClose aria-label={messages.closeMenu} />
              </SheetToolbar>
              <SheetBody>
                <nav aria-label={label} className="dds-app-shell__groups" onClick={closeOnMove}>
                  {children}
                </nav>
              </SheetBody>
            </SheetContent>
          </>
        )}
      </>
    );
  },
);
AppShellNav.displayName = "AppShell.Nav";

export interface AppShellNavGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 묶음의 이름. 메뉴가 적으면 뺀다. */
  label?: React.ReactNode;
}

export const AppShellNavGroup = React.forwardRef<HTMLDivElement, AppShellNavGroupProps>(({ label, className, children, ...props }, ref) => {
  const id = React.useId();
  return (
    <div
      ref={ref}
      role={label ? "group" : undefined}
      aria-labelledby={label ? id : undefined}
      className={clsx("dds-app-shell__nav-group", className)}
      {...props}
    >
      {label ? (
        <span id={id} className="dds-app-shell__nav-label">
          {label}
        </span>
      ) : null}
      {/* list-style: none이면 Safari가 목록 의미를 지워서 role을 다시 단다. */}
      <ul role="list" className="dds-app-shell__nav-list">
        {children}
      </ul>
    </div>
  );
});
AppShellNavGroup.displayName = "AppShell.NavGroup";

export interface AppShellNavItemProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** 지금 보고 있는 화면. */
  current?: boolean;
  /** 자식 엘리먼트에 스타일만 입힌다 — 라우터 Link로 교체할 때. */
  asChild?: boolean;
}

/** 메뉴 하나. `<li>` 안의 링크이고 `className`과 `ref`는 링크로 간다. */
export const AppShellNavItem = React.forwardRef<HTMLAnchorElement, AppShellNavItemProps>(
  ({ current = false, asChild, className, ...props }, ref) => {
    const Comp = asChild ? Slot : "a";
    return (
      <li>
        <Comp ref={ref} aria-current={current ? "page" : undefined} className={clsx(ITEM, className)} {...props} />
      </li>
    );
  },
);
AppShellNavItem.displayName = "AppShell.NavItem";

export interface AppShellNavPendingProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** 이 메뉴로 옮겨 가는 중인가. Next.js면 `useLinkStatus().pending`이다. */
  pending: boolean;
}

/** 누른 메뉴의 화면이 뜰 때까지 도는 표시. `NavItem` 안에 둔다. 줄 끝에 얹혀 건수나 글자를 밀지 않는다. 0.1초 안에 끝나면 보이지 않는다. */
export const AppShellNavPending = React.forwardRef<HTMLSpanElement, AppShellNavPendingProps>(
  ({ pending, className, ...props }, ref) =>
    pending ? (
      <span ref={ref} className={clsx("dds-app-shell__nav-pending", className)} {...props}>
        <Spinner size="small" />
      </span>
    ) : null,
);
AppShellNavPending.displayName = "AppShell.NavPending";

/** 본문. id는 `Root`의 `mainId`가 정한다. */
export const AppShellMain = React.forwardRef<HTMLElement, Omit<React.HTMLAttributes<HTMLElement>, "id">>(({ className, ...props }, ref) => {
  const { mainId } = useAppShell("Main");
  return <main ref={ref} tabIndex={-1} className={clsx("dds-app-shell__main", className)} {...props} id={mainId} />;
});
AppShellMain.displayName = "AppShell.Main";

export const AppShell = {
  Root: AppShellRoot,
  Header: AppShellHeader,
  Nav: AppShellNav,
  NavGroup: AppShellNavGroup,
  NavItem: AppShellNavItem,
  NavPending: AppShellNavPending,
  Main: AppShellMain,
};
