/**
 * @title Command
 * @summary ⌘K로 열어 화면을 옮기거나 명령을 실행하는 검색 창(명령 팔레트).
 *
 * ## 언제 쓰나
 *
 * - 화면과 명령이 많은 앱에서 이름을 쳐서 바로 간다.
 * - 화면 목록에 서버에서 찾은 회원·주문을 섞어 보인다.
 *
 * ## 쓰지 말 때
 *
 * - 값을 골라 폼에 넣는 칸은 `Select`·`MultiSelect`의 `search`.
 * - 버튼 하나에 붙은 몇 개의 행동은 `DropdownMenu`.
 * - 이 창이 유일한 길이면 안 된다. 메뉴나 버튼으로도 갈 수 있어야 한다.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Command.Root` | `open`·`defaultOpen`·`onOpenChange`·`filter`·`onSearchChange`·`searchProps` | `placeholder`는 `searchProps`로 준다. `filter={null}`이면 거르지 않는다. 초성으로 찾게 하려면 [Select](select.md)의 `ChoseongSearch`처럼 준다 |
 * | `Command.Trigger` | `asChild` | 단축키로만 열면 뺀다. 터치 기기에는 단축키가 없으니 되도록 둔다 |
 * | `Command.Content` | `aria-label`(필수) · `emptyText` · `statusText` | 배경막·입력·닫기·안내까지 그린다. children에는 묶음과 항목만 둔다 |
 * | `Command.Group` · `Command.Label` | — | 결과가 모두 걸러지면 제목도 숨는다 |
 * | `Command.Item` | `value`(필수, 겹치지 않게) · `textValue` · `disabled` · `onSelect` · `asChild` | `onSelect`를 부르고 닫는다. `onClick`에서 `event.preventDefault()`하면 열어 둔다 |
 * | `Command.Meta` | — | 항목 끝의 흐린 글자나 `Kbd` |
 *
 * - `textValue`에 별칭도 적는다("로그아웃 sign out"). 없으면 `Command.Meta`의 글자까지 검색된다.
 * - 화면 이동은 `asChild`로 링크를 넣는다. ⌘클릭과 가운데 클릭이 새 탭을 연다.
 * - 최근 항목은 앱이 저장해 맨 위 묶음으로 그린다. 같은 화면이 두 번 나오면 `value`를 다르게 준다(`recent:orders`).
 *
 * ## 단축키
 *
 * - 라이브러리는 ⌘K를 걸지 않는다. 아래 `useCommandKey`를 앱에 둔다. 편집기가 먼저 쓴 ⌘K는 `event.defaultPrevented`로 가려낸다.
 * - 버튼에 `aria-keyshortcuts`를 적고 `Kbd`는 `aria-hidden`으로 숨긴다.
 *
 * ## 서버 검색
 *
 * - 서버 항목에는 `textValue={답이 온 검색어}`를 준다. **지금 입력값을 주면 안 된다.** 옛 결과가 늘 맞아 Enter가 엉뚱한 것을 연다.
 * - 서버 묶음은 화면 목록 아래에 둔다. 찾는 동안이나 실패했을 때는 `statusText`로 알린다.
 *
 * ## 접근성
 *
 * - 열려 있는 동안 Tab은 입력과 닫기 버튼 사이만 돈다. Esc나 바깥 누름으로 닫힌다.
 * - 포커스는 입력에 남고 ↑↓가 고른 줄을 옮긴다. 고른 뒤 포커스는 열기 전 자리로 돌아간다. 명령이 다른 입력으로 포커스를 옮기려면 `onSelect`에서 `setTimeout`으로 미룬다.
 */
import { Button } from "@dg-design/react/button";
import { Command } from "@dg-design/react/command";
import { Kbd } from "@dg-design/react/kbd";
import * as React from "react";

/** ⌘K(Windows는 Ctrl+K)로 여닫기 — 앱에 한 번만 건다 */
export function useCommandKey(setOpen: React.Dispatch<React.SetStateAction<boolean>>) {
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey) return;
      const mac = /Mac|iPhone|iPad/.test(navigator.platform);
      if (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;
      // 한글 자판에서 글자가 낱자로 오면 자리(code)로 본다.
      const hit = /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() === "k" : event.code === "KeyK";
      if (!hit) return;
      event.preventDefault(); // 누르고 있을 때의 반복 입력도 막아야 주소창으로 가지 않는다.
      if (!event.repeat) setOpen((open) => !open);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);
}

/** 화면 이동과 명령 */
export function AppCommand({ onNewPost }: { onNewPost: () => void }) {
  const [open, setOpen] = React.useState(false);
  useCommandKey(setOpen);
  return (
    <Command.Root open={open} onOpenChange={setOpen} searchProps={{ placeholder: "화면이나 명령 찾기" }}>
      <Command.Trigger asChild>
        <Button intent="neutral" variant="weak" aria-keyshortcuts="Meta+K Control+K">
          찾기 <Kbd aria-hidden>⌘/Ctrl+K</Kbd>
        </Button>
      </Command.Trigger>
      <Command.Content aria-label="명령 찾기">
        <Command.Group>
          <Command.Label>화면</Command.Label>
          <Command.Item value="orders" textValue="주문 orders" asChild>
            <a href="/orders">주문</a>
          </Command.Item>
          <Command.Item value="members" textValue="회원 고객 members" asChild>
            <a href="/members">회원</a>
          </Command.Item>
        </Command.Group>
        <Command.Group>
          <Command.Label>명령</Command.Label>
          <Command.Item value="new" textValue="새 글 쓰기" onSelect={onNewPost}>
            새 글 쓰기
            <Command.Meta>
              <Kbd aria-hidden>N</Kbd>
            </Command.Meta>
          </Command.Item>
        </Command.Group>
      </Command.Content>
    </Command.Root>
  );
}

interface Member {
  id: string;
  name: string;
}

/** 서버에서 찾은 회원 섞기 — 답이 온 검색어를 textValue로 준다 */
export function MemberCommand({ search }: { search: (query: string, signal: AbortSignal) => Promise<Member[]> }) {
  const [query, setQuery] = React.useState("");
  const [found, setFound] = React.useState<{ query: string; members: Member[]; failed?: boolean }>({ query: "", members: [] });

  React.useEffect(() => {
    if (query.trim() === "") return;
    const request = new AbortController();
    const timer = setTimeout(() => {
      search(query, request.signal).then(
        (members) => !request.signal.aborted && setFound({ query, members }),
        () => !request.signal.aborted && setFound({ query, members: [], failed: true }),
      );
    }, 200);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [query, search]);

  const waiting = query.trim() !== "" && found.query !== query;
  const failed = found.failed && found.query === query;
  return (
    <Command.Root onSearchChange={setQuery} searchProps={{ placeholder: "화면이나 회원 찾기" }}>
      <Command.Trigger asChild>
        <Button intent="neutral" variant="weak">
          찾기
        </Button>
      </Command.Trigger>
      <Command.Content
        aria-label="화면과 회원 찾기"
        statusText={waiting ? "찾는 중…" : failed ? "회원을 불러오지 못했습니다." : undefined}
      >
        <Command.Group>
          <Command.Label>화면</Command.Label>
          <Command.Item value="members" textValue="회원 고객 members" asChild>
            <a href="/members">회원 목록</a>
          </Command.Item>
        </Command.Group>
        {query && found.members.length > 0 ? (
          <Command.Group>
            <Command.Label>회원</Command.Label>
            {found.members.map((member) => (
              <Command.Item key={member.id} value={`member:${member.id}`} textValue={found.query} asChild>
                <a href={`/members/${member.id}`}>{member.name}</a>
              </Command.Item>
            ))}
          </Command.Group>
        ) : null}
      </Command.Content>
    </Command.Root>
  );
}
