/**
 * @title Kbd
 * @summary 눌러야 할 키나 단축키를 글자로 보여 주는 표시.
 *
 * ## 언제 쓰나
 *
 * - 버튼·Tooltip 안에 그 행동의 단축키를 함께 보여 준다.
 * - 단축키 도움말 표나 안내 문장에 키 이름을 적는다.
 *
 * ## 쓰지 말 때
 *
 * - `DropdownMenu`·`ContextMenu` 항목의 단축키 — `DropdownMenu.Shortcut`·`ContextMenu.Shortcut`. 항목 끝에 정렬되는 흐린 글자이고 모바일 밀도에서 숨는다. 메뉴 항목 안에 Kbd를 넣지 않는다.
 * - 상태·분류 라벨 — `Badge`.
 * - 명령어나 코드 조각 — `<code>`나 `CodeBlock`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `children` | 글자 | 받은 글자만 그린다. 키 바인딩을 걸거나 운영체제에 맞춰 기호를 바꾸지 않는다 |
 *
 * 나머지는 `kbd`의 HTML 속성 그대로다. 크기·색 prop은 없다.
 *
 * - 함께 누르는 키는 `<Kbd>Ctrl+K</Kbd>` 하나에 적는다. 따로 그린 Kbd가 이웃하면 사이를 4px 띄운다. `gap`이 있는 부모(Button 포함) 안에서는 그 간격에 더해지므로 하나로 적는다. 사이에 글자나 공백이 있어도 뒤쪽 Kbd 앞에 4px이 더해진다.
 * - Mac과 Windows가 다르면 "⌘/Ctrl+K"로 함께 적는다. 서버는 운영체제를 몰라서, 하나만 고르면 첫 화면 뒤에 글자와 폭이 바뀐다.
 * - 줄바꿈하지 않는다. 긴 순서는 Kbd 여러 개로 나눈다.
 *
 * ## 접근성
 *
 * - 버튼 안이나 그 버튼의 Tooltip 안의 보조 표시: Kbd에 `aria-hidden`을 주고, 단축키는 버튼의 `aria-keyshortcuts`로 알린다. 버튼의 `aria-label`에 단축키를 섞지 않는다.
 * - 키가 곧 내용일 때(단축키 표·문장): 숨기지 않는다. `Esc`·`Enter`·`Shift`는 글자로 적으면 된다.
 * - 기호만 보일 때는 `<Kbd role="img" aria-label="Command K">⌘K</Kbd>`로 이름을 준다. `role` 없이 `aria-label`만 주지 않는다 — `kbd`에는 허용되지 않는다.
 * - 모바일에서도 저절로 숨지 않는다. 좁은 화면의 버튼에서 뺄지는 앱이 정한다.
 */
import { Button } from "@dg-design/react/button";
import { Kbd } from "@dg-design/react/kbd";
import { Table } from "@dg-design/react/table";
import { Tooltip } from "@dg-design/react/tooltip";

/** 버튼 안의 단축키 — 낭독은 aria-keyshortcuts가 맡는다 */
export function ButtonShortcut() {
  return (
    <Button intent="neutral" variant="weak" aria-keyshortcuts="Meta+K Control+K">
      찾기 <Kbd aria-hidden>⌘/Ctrl+K</Kbd>
    </Button>
  );
}

/** Tooltip에 단축키 덧붙이기 — Tooltip은 버튼의 설명이 되므로 여기서도 숨겨 두 번 읽히지 않게 한다 */
export function TooltipShortcut() {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button intent="neutral" variant="ghost" aria-keyshortcuts="Delete">
          삭제
        </Button>
      </Tooltip.Trigger>
      <Tooltip.Content>
        선택한 항목 삭제 <Kbd aria-hidden>Delete</Kbd>
      </Tooltip.Content>
    </Tooltip.Root>
  );
}

/** 단축키 표 — 키가 내용이므로 숨기지 않는다 */
export function ShortcutTable() {
  return (
    <Table.Root>
      <Table.Caption>편집기 단축키</Table.Caption>
      <Table.Header>
        <Table.Row>
          <Table.Head>동작</Table.Head>
          <Table.Head>키</Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        <Table.Row>
          <Table.Cell>창 닫기</Table.Cell>
          <Table.Cell>
            <Kbd>Esc</Kbd>
          </Table.Cell>
        </Table.Row>
        <Table.Row>
          <Table.Cell>다시 실행</Table.Cell>
          <Table.Cell>
            <Kbd role="img" aria-label="Command Shift Z">
              ⌘⇧Z
            </Kbd>
          </Table.Cell>
        </Table.Row>
      </Table.Body>
    </Table.Root>
  );
}
