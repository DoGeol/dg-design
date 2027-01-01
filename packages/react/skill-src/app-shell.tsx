/**
 * @title AppShell
 * @summary 앱의 틀. 상단바, 메뉴, 본문의 자리와 "본문으로 바로 가기"를 맡고, 좁은 화면에서 메뉴를 서랍이나 아래 탭으로 바꾼다.
 *
 * ## 언제 쓰나
 *
 * - 메뉴가 늘 보이는 관리 화면이나 업무 앱. 레이아웃 파일에서 한 번만 쓴다.
 * - 메뉴가 여섯 개 이상이거나 묶음이 있으면 `menu="list"`(기본). 좁은 화면(40rem 이하)에서 왼쪽 서랍이 되고 상단바 맨 앞에 메뉴 버튼이 저절로 생긴다.
 * - 메뉴가 다섯 개까지면 `menu="icon"`. 좁은 화면에서 아래 탭이 된다.
 *
 * ## 쓰지 말 때
 *
 * - 한 화면 안에서 내용을 바꾸는 메뉴는 `Tabs`, 긴 문서의 목차는 `TableOfContents`.
 * - 소개 페이지처럼 메뉴가 위에만 있는 사이트. 옆 메뉴가 없으면 얻는 것이 적다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `AppShell.Root` | `menu`(`list` 기본 · `icon`) · `mainId`(기본 `main`) · `messages` | `Header`·`Nav`·`Main`을 **직속 자식**으로 둔다. 앱 컴포넌트로 감싸도 되지만 사이에 다른 요소를 두지 않는다 |
 * | `AppShell.Header` | | 상단바. 안은 가로로 놓인 flex다. 목록 메뉴를 쓰면 메뉴 버튼이 여기에 생기므로 꼭 둔다 |
 * | `AppShell.Nav` | `aria-label`(기본 "메뉴") | 서랍의 제목으로도 쓰인다 |
 * | `AppShell.NavGroup` | `label` | 묶음. 이름이 없어도 `NavItem`은 이 안에 둔다 |
 * | `AppShell.NavItem` | `current` · `asChild` · `a`의 속성 | 메뉴 하나. 라우터의 `Link`는 `asChild`로 넣는다. 아이콘은 글자 앞에 그대로 둔다 |
 * | `AppShell.NavPending` | `pending`(필수) | 누른 메뉴의 화면이 뜰 때까지 도는 표시. `NavItem` 안 맨 뒤에 둔다. 줄 끝에 얹혀 아래의 건수를 흐리고, 아무것도 밀지 않는다. 0.1초 안에 끝나면 보이지 않는다 |
 * | `AppShell.Main` | | 본문. 안쪽 여백이 있다. 꽉 채우는 화면은 `style={{ padding: 0 }}` |
 *
 * - **스크롤은 페이지가 한다.** 상단바와 메뉴는 붙어 있는다. 본문에 `overflow`를 주지 않는다. 주면 `DataTable`의 붙는 머리글과 뒤로 가기의 스크롤 자리가 어긋난다.
 * - 표의 머리글, `#주소`로 찾아간 곳, 키보드로 옮긴 포커스는 상단바와 아래 탭에 가리지 않게 맞춰 둔다.
 * - 상단바 높이와 메뉴 폭은 `:root`에서 `--dds-app-shell-header-height`(기본 3.5rem)와 `--dds-app-shell-nav-width`(기본 목록 15rem, 아이콘 5.5rem)로 바꾼다.
 * - `current`는 앱이 정한다. 하위 화면에서도 켜지게 `path.startsWith(href)`로 견준다.
 * - 목록 메뉴의 자식은 옆 메뉴와 서랍에 두 번 그려진다. `NavItem` 안에 `id`를 쓰지 않는다.
 * - 아래 탭을 쓰는 앱은 `Toast.Provider`에 `placement="auto"`를 주어 알림이 탭을 덮지 않게 한다.
 * - Next.js에서 이동 중 표시를 붙이는 법. `useLinkStatus`는 `Link`의 자식에서만 값을 주므로 작은 부품으로 나눈다.
 *   `const Pending = () => <AppShell.NavPending pending={useLinkStatus().pending} />` → `<Link href={href}>{label}<Pending /></Link>`
 * - `messages`: `{ skip, openMenu, closeMenu }`. 준 것만 바뀐다.
 *
 * ## 접근성
 *
 * - 첫 Tab에 "본문으로 바로 가기"가 나온다. 앱이 따로 만들지 않는다.
 * - 화면을 옮긴 뒤의 포커스와 제목 알림은 라우터의 몫이다.
 * - 서랍은 `Sheet`다. 뒤를 막고 Escape로 닫히며, 메뉴를 고르면 닫힌다.
 */
import { AppShell } from "@dg-design/react/app-shell";
import { Badge } from "@dg-design/react/badge";
import { Button } from "@dg-design/react/button";
import { BellIcon, SearchIcon, SettingsIcon } from "@dg-design/react/icon";
import * as React from "react";

const MENU = [
  { group: "운영", items: [{ label: "승인 요청", href: "/approvals", count: 6 }, { label: "문의", href: "/tickets" }] },
  { group: "고객", items: [{ label: "고객사", href: "/customers" }, { label: "요금과 한도", href: "/plans" }] },
];

/** 메뉴가 많은 관리 화면. `path`는 라우터에서 받는다(Next.js면 `usePathname()`) */
export function AdminLayout({ path = "/tickets/12", children }: { path?: string; children?: React.ReactNode }) {
  return (
    <AppShell.Root>
      <AppShell.Header>
        <strong style={{ flex: 1 }}>샘플 관리</strong>
        <Button size="small" intent="neutral" variant="ghost">내 계정</Button>
      </AppShell.Header>
      <AppShell.Nav aria-label="관리 메뉴">
        {MENU.map(({ group, items }) => (
          <AppShell.NavGroup key={group} label={group}>
            {items.map(({ label, href, count }) => (
              // 라우터 Link를 쓰면: <AppShell.NavItem key={href} asChild current={…}><Link href={href}>{label}</Link></AppShell.NavItem>
              <AppShell.NavItem key={href} href={href} current={path.startsWith(href)}>
                {label}
                {count ? <Badge size="small" style={{ marginInlineStart: "auto" }}>{count}</Badge> : null}
              </AppShell.NavItem>
            ))}
          </AppShell.NavGroup>
        ))}
      </AppShell.Nav>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell.Root>
  );
}

/** 메뉴가 적은 업무 앱. 좁은 화면에서는 아래 탭이 된다 */
export function WorkLayout({ path = "/search", children }: { path?: string; children?: React.ReactNode }) {
  return (
    <AppShell.Root menu="icon">
      <AppShell.Nav>
        <AppShell.NavGroup>
          <AppShell.NavItem href="/search" current={path.startsWith("/search")}>
            <SearchIcon />
            찾기
          </AppShell.NavItem>
          <AppShell.NavItem href="/alerts" current={path.startsWith("/alerts")}>
            <BellIcon />
            알림
          </AppShell.NavItem>
          <AppShell.NavItem href="/settings" current={path.startsWith("/settings")}>
            <SettingsIcon />
            설정
          </AppShell.NavItem>
        </AppShell.NavGroup>
      </AppShell.Nav>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell.Root>
  );
}
