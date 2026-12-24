/**
 * @title ContextMenu
 * @summary 영역을 우클릭하면 그 지점에 뜨는 행동 메뉴 — DropdownMenu와 같은 항목 구성.
 *
 * ## 언제 쓰나
 *
 * - 파일·카드·표 행처럼 개체 위 우클릭으로 여는 단축 행동(복사, 이름 바꾸기, 삭제).
 * - 체크·라디오 항목도 쓸 수 있다(고른 뒤 메뉴가 닫히지 않는다).
 *
 * ## 쓰지 말 때
 *
 * - **마우스 전용**이다 — 브라우저가 `contextmenu` 이벤트를 내면 메뉴 키로도 열리지만, 키보드·터치 long-press로 열린다고 보장하지 않는다. 같은 행동이 화면의 버튼이나 `DropdownMenu`로도 닿아야 한다.
 * - 버튼으로 여는 메뉴 — `DropdownMenu`.
 * - 값 고르기 — `Select`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `ContextMenu.Root` | `open`·`defaultOpen`·`onOpenChange` | |
 * | `ContextMenu.Trigger` | `asChild` | 우클릭을 받을 영역. 기본 `<div>` |
 * | `ContextMenu.Content` | `aria-label` | `role="menu"`, 우클릭 지점 기준 배치. 이름 기본값은 "메뉴". 우클릭한 요소가 스크롤로 움직이면 닫힌다 |
 * | `ContextMenu.Item` | `onSelect`·`intent`·`disabled`·`asChild` | 선택하면 메뉴가 항상 닫힌다. 이동하는 항목은 `asChild`로 링크를 감싼다 |
 * | `ContextMenu.CheckboxItem` · `RadioGroup` · `RadioItem` | DropdownMenu와 같다 | 닫히지 않는다 |
 * | `ContextMenu.Sub` · `SubTrigger` · `SubContent` | DropdownMenu와 같다 | 항목에서 여는 하위 메뉴 |
 * | `ContextMenu.Separator` · `Label` · `Shortcut` | — | |
 *
 * ## 접근성
 *
 * - 연 뒤의 키보드(화살표·Enter·Esc·Tab)와 하위 메뉴는 DropdownMenu와 같다.
 * - 우클릭 말고는 여는 경로를 보장하지 않으니 메뉴의 행동을 다른 UI로도 제공한다(아래 `RowMenuWithMore` 예제).
 * - `ContextMenu.Content`에 `aria-label`로 무엇의 메뉴인지 적는다.
 * - 서버 컴포넌트 파일에서는 named export(`ContextMenuItem`)를 쓴다.
 */
import { Button } from "@dg-design/react/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRoot,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@dg-design/react/context-menu";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import { MoreIcon } from "@dg-design/react/icon";

/** 카드 우클릭 메뉴 */
export function CardMenu({ onDelete }: { onDelete?: () => void }) {
  return (
    <ContextMenuRoot>
      <ContextMenuTrigger>
        <div
          style={{
            padding: "var(--dds-dimension-x4)",
            border: "1px solid var(--dds-color-stroke-neutral-weak)",
          }}
        >
          프로젝트 계획서 (우클릭)
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem>
          열기
          <ContextMenuShortcut>Enter</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem>이름 바꾸기</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem intent="critical" onSelect={onDelete}>
          삭제
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenuRoot>
  );
}

/** 기존 요소(표 행 등)를 asChild로 트리거에 쓴다 */
export function RowMenu() {
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <p>2024년 보고서</p>
      </ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item>복사</ContextMenu.Item>
        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>이동</ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Item>받은 문서</ContextMenu.Item>
            <ContextMenu.Item>보관함</ContextMenu.Item>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>
        <ContextMenu.CheckboxItem defaultChecked>즐겨찾기</ContextMenu.CheckboxItem>
      </ContextMenu.Content>
    </ContextMenu.Root>
  );
}

/** 같은 행동을 더 보기 버튼으로도 준다 — 터치·키보드 사용자는 이쪽으로 닿는다 */
export function RowMenuWithMore({ onDelete }: { onDelete?: () => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--dds-dimension-x2)" }}>
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <a href="/reports/2024">2024년 보고서</a>
        </ContextMenu.Trigger>
        <ContextMenu.Content aria-label="2024년 보고서 메뉴">
          <ContextMenu.Item asChild>
            <a href="/reports/2024/edit">편집</a>
          </ContextMenu.Item>
          <ContextMenu.Item intent="critical" onSelect={onDelete}>
            삭제
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button intent="neutral" variant="ghost" size="small" iconOnly aria-label="2024년 보고서 더 보기">
            <MoreIcon size={16} />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item asChild>
            <a href="/reports/2024/edit">편집</a>
          </DropdownMenu.Item>
          <DropdownMenu.Item intent="critical" onSelect={onDelete}>
            삭제
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  );
}
