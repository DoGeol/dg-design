/**
 * @title Tabs
 * @summary 같은 화면 안에서 관련 패널을 전환하는 탭. 포커스가 닿으면 곧바로 활성화된다.
 *
 * ## 언제 쓰나
 *
 * - 한 객체의 여러 측면(기본 정보 / 연락처 / 권한)을 한 자리에서 전환할 때.
 * - 패널 안의 폼 상태가 탭을 오가도 살아야 할 때 — 비활성 패널은 언마운트되지 않고 `hidden`이다.
 * - 넓은 화면에서는 모든 패널을 펼치고 좁은 화면에서만 탭으로 바꾸려면 `responsive`(px).
 *
 * ## 쓰지 말 때
 *
 * - 설정 값을 고르는 세그먼트 선택(2~4개)은 `RadioGroup` — 탭은 패널을 전환하는 용도다.
 * - 다른 페이지로 이동하는 메뉴는 링크 내비게이션.
 * - 본문을 접고 펴는 목록은 `Accordion`·`Collapsible`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Tabs.Root` | `value` · `defaultValue` · `onValueChange` · `responsive` · `motion` · `size`(`small` · `medium` 기본) | `size="small"`은 데스크톱 32, 모바일 밀도에서는 `medium`. `responsive`: 이 px 이상에서 List 숨김 + 모든 Content 표시. 마우스나 손가락으로 고르면 밑줄이 옮겨 가고 새 내용이 옅게 나타난다. 키보드로는 바로 바뀐다. `motion="none"`이면 둘 다 끈다 |
 * | | `lazy` · `countVariant`(`badge` 기본 · `text`) | `lazy`는 탭을 처음 열 때 그 내용을 그린다. 열기 전에는 서버 요청도 없다. 한 번 연 탭은 남아 입력하던 것을 지킨다 |
 * | `Tabs.List` | `aria-label` | `role="tablist"`. 이름을 준다 |
 * | `Tabs.Trigger` | `value`(필수) · `count` · `disabled` | 같은 `value`의 Content와 짝. `count`는 이름 뒤의 건수다. 100부터는 `99+`다. 0이면 숨기고 자리만 남긴다 |
 * | `Tabs.Content` | `value`(필수) | `role="tabpanel"`. 비활성은 `hidden` |
 *
 * `onValueChange`는 선택이 바뀔 때 한 번 불린다. 이미 선택된 탭을 다시 누르면 불리지 않는다.
 *
 * 건수는 `count`로 준다. 0부터 `99+`까지 폭이 같아 숫자가 생기고 늘고 사라져도 옆 탭이 밀리지 않는다. 아직 모르는 동안에도 `0`을 준다. 알림처럼 봐야 할 건수는 `badge`, 목록의 크기처럼 참고할 건수는 `text`를 쓴다.
 * 패널마다 서버에서 받아 오면 `lazy`를 준다. 탭 값을 보고 직접 골라 그리면 돌아왔을 때 입력과 스크롤이 사라진다.
 *
 * 다른 탭에 고칠 칸이 있으면 탭 이름 뒤에 `AlertCircleIcon`을 `label`과 critical 색으로 보인다. `CriticalIcon`은 X 모양이라 탭 닫기로 보인다.
 * 없을 때도 `visibility: hidden`으로 자리를 둔다. 빼면 나타날 때 다음 탭이 밀린다.
 *
 * 탭이 많아 넘치면 목록만 가로로 스크롤되고 선택한 탭이 보이게 따라간다. 앱에서 스크롤 래퍼를 따로 만들지 않는다.
 *
 * ## 접근성
 *
 * - 자동 활성화: 방향키(좌우)·Home·End로 포커스를 옮기면 그 탭이 바로 선택된다. 선택 후 별도 Enter가 필요 없다.
 * - 좌우 키는 보이는 방향으로 움직인다. `dir="rtl"` 안에서는 왼쪽 키가 다음 탭이다.
 * - 탭 목록에는 `aria-label`을 준다. Trigger와 Content는 `value`로 `aria-controls`/`aria-labelledby`가 자동 연결된다.
 * - 선택된 탭 하나만 Tab 정지점이다. 선택 값이 없거나 선택된 탭이 비활성이면 첫 활성 탭이 맡는다.
 * - `responsive`로 넓은 화면에서 List가 숨겨지면 패널 role과 이름이 함께 빠진다. 패널마다 제목을 안에 직접 넣는다.
 */
import { Field } from "@dg-design/react/field";
import { AlertCircleIcon } from "@dg-design/react/icon";
import { Tabs } from "@dg-design/react/tabs";
import { TextField } from "@dg-design/react/text-field";
import * as React from "react";

/** 비제어 기본 탭 */
export function BasicTabs() {
  return (
    <Tabs.Root defaultValue="basic">
      <Tabs.List aria-label="사용자 설정">
        <Tabs.Trigger value="basic">기본 정보</Tabs.Trigger>
        <Tabs.Trigger value="contact">연락처</Tabs.Trigger>
        <Tabs.Trigger value="permission" disabled>
          권한
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="basic">이름과 소개를 관리합니다.</Tabs.Content>
      <Tabs.Content value="contact">이메일과 전화번호를 관리합니다.</Tabs.Content>
      <Tabs.Content value="permission">권한을 관리합니다.</Tabs.Content>
    </Tabs.Root>
  );
}

/** 건수와 `lazy` — 탭을 처음 열 때 목록을 받아 온다 */
function Messages({ filter }: { filter: string }) {
  // 여기서 서버에 묻는다. lazy라 탭을 열기 전에는 불리지 않는다.
  return <p>{filter === "all" ? "모든 알림" : "읽지 않은 알림"}</p>;
}

export function InboxTabs({ unread = 3 }: { unread?: number }) {
  return (
    <Tabs.Root defaultValue="all" lazy>
      <Tabs.List aria-label="알림">
        <Tabs.Trigger value="all">전체</Tabs.Trigger>
        <Tabs.Trigger value="unread" count={unread}>
          읽지 않음
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="all">
        <Messages filter="all" />
      </Tabs.Content>
      <Tabs.Content value="unread">
        <Messages filter="unread" />
      </Tabs.Content>
    </Tabs.Root>
  );
}

/** 제어 탭 — 선택 값을 부모가 갖는다(예: URL 쿼리와 동기화) */
export function ControlledTabs() {
  const [tab, setTab] = React.useState("summary");
  return (
    <Tabs.Root value={tab} onValueChange={setTab}>
      <Tabs.List aria-label="프로젝트">
        <Tabs.Trigger value="summary">요약</Tabs.Trigger>
        <Tabs.Trigger value="activity">활동</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="summary">현재 탭: {tab}</Tabs.Content>
      <Tabs.Content value="activity">최근 활동 목록</Tabs.Content>
    </Tabs.Root>
  );
}

/** 고칠 칸이 있는 탭 표시 — 자리를 늘 비워 두어 다음 탭이 밀리지 않는다 */
export function TabWithProblem() {
  const [name, setName] = React.useState("");
  const invalid = !name.trim();
  return (
    <Tabs.Root defaultValue="alarm">
      <Tabs.List aria-label="팀 설정">
        <Tabs.Trigger value="basic">
          기본 정보
          <AlertCircleIcon
            size={16}
            label="고칠 칸 있음"
            style={{ color: "var(--dds-color-fg-critical)", visibility: invalid ? "visible" : "hidden" }}
          />
        </Tabs.Trigger>
        <Tabs.Trigger value="alarm">알림</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="basic">
        <Field.Root required>
          <Field.Label>팀 이름</Field.Label>
          <TextField value={name} onChange={(event) => setName(event.target.value)} />
          {invalid && <Field.ErrorMessage>팀 이름을 입력하세요.</Field.ErrorMessage>}
        </Field.Root>
      </Tabs.Content>
      <Tabs.Content value="alarm">알림을 관리합니다.</Tabs.Content>
    </Tabs.Root>
  );
}

/** 넓은 화면(768px 이상)에서는 모든 패널을 펼치고, 좁으면 탭으로. 펼치면 탭 이름이 사라지므로 패널마다 제목을 둔다 */
export function ResponsiveTabs() {
  return (
    <Tabs.Root defaultValue="a" responsive={768} motion="none">
      <Tabs.List aria-label="요약 보기">
        <Tabs.Trigger value="a">개요</Tabs.Trigger>
        <Tabs.Trigger value="b">세부</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="a">
        <h3>개요</h3>
        <p>개요 내용</p>
      </Tabs.Content>
      <Tabs.Content value="b">
        <h3>세부</h3>
        <p>세부 내용</p>
      </Tabs.Content>
    </Tabs.Root>
  );
}
