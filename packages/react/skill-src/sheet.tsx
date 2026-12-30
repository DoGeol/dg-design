/**
 * @title Sheet
 * @summary 화면 가장자리에서 슬라이드해 들어오는 모달 패널 — 옆 상세 패널(side view)과 모바일 하단 시트.
 *
 * ## 언제 쓰나
 *
 * - 목록에서 항목을 눌러 여는 상세·편집 패널 — `side="right"`(기본). "옆으로 여는 Dialog" 대신 Sheet를 쓴다. 포커스와 불러오기는 [목록에서 상세 열기](guides/open-detail.md)를 따른다.
 * - 모바일 하단 시트 — `side="bottom"`. `size`로 `fit`(내용 높이) → `tall` → `full` 단계 전환.
 * - Dialog와 같은 작업형 부품(`Toolbar`·`Body`·`Aside`·`Footer`)을 쓴다. Body만 스크롤된다.
 *
 * ## 쓰지 말 때
 *
 * - 가운데 뜨는 짧은 확인은 `Dialog`.
 * - 트리거 옆 작은 인터랙티브 영역은 `Popover`.
 * - 항상 보이는 사이드바는 레이아웃으로 만든다(모달이 아니다).
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Sheet.Root` | `side`: `right`(기본) · `left` · `top` · `bottom` | 이 외 `open`·`defaultOpen`·`onOpenChange`·`initialFocusRef`·`closeOnEscape`·`closeOnOverlayClick`은 Dialog와 같다 |
 * | `Sheet.Content` | `size`: `default` · `fit` · `tall` · `full` | 상하 Sheet의 높이만 바꾼다(좌우는 무시). size를 바꿔도 상태가 남는다 |
 * | `Sheet.Trigger` | `asChild` | |
 * | `Sheet.Close` | `asChild` | 내용 없이 `<Sheet.Close />`로 두면 X 단추(이름 "닫기")다. `Toolbar` 끝이나 제목 옆에 둔다. 이름은 `aria-label`로 바꾼다. 내용이나 `asChild`를 주면 닫는 동작만 얹는다 |
 * | `Sheet.Title` · `Sheet.Description` | — | aria 자동 연결 |
 * | `Sheet.Overlay` | — | 뒤 배경. Content와 형제로 Root 안에 둔다 |
 * | `Sheet.Handle` | — | 끌어서 닫는 손잡이. Content 맨 앞(상단 Sheet는 맨 뒤)에 둔다. 작업형 부품과 함께 쓰면 스크롤해도 제자리에 남는다. 장식이라 `aria-hidden` |
 * | `Sheet.Toolbar` · `Body` · `Aside` · `Footer` | — | Content 직속. 폼은 `<form id>`를 Body 안에 두고 Footer 버튼에 `form`을 준다(Dialog 예제) |
 *
 * 화면 끝에 닿는 변은 노치와 홈 표시줄 자리(`safe-area-inset`)를 스스로 비운다. 앱이 `viewport-fit=cover`일 때만 값이 생긴다.
 *
 * ## 접근성
 *
 * - Dialog와 같다 — `Sheet.Title` 필수, 모달이라 배경 inert, Esc로 닫고 포커스는 트리거로 복귀.
 * - `Sheet.Content role="alertdialog"`는 Dialog처럼 바깥을 눌러도 닫히지 않는다. 확인 창에는 `Sheet.Handle`을
 *   넣지 않는다 — 끌면 닫힌다.
 * - 고정 portal 노드에 띄우는 외부 목록은 Dialog와 같이 그 노드에 `data-dds-inert-exempt`를 단다.
 * - `Sheet.Handle`은 포인터 전용이다. 손잡이를 두더라도 Esc와 닫기 버튼은 그대로 있어야 한다.
 * - 서버 컴포넌트 파일에서는 named export(`SheetContent`)를 쓴다.
 */
import { Button } from "@dg-design/react/button";
import {
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHandle,
  SheetOverlay,
  SheetRoot,
  SheetTitle,
  SheetToolbar,
  SheetTrigger,
} from "@dg-design/react/sheet";
import * as React from "react";

/** 오른쪽 상세 패널 — 목록 옆 side view */
export function DetailPanel() {
  return (
    <SheetRoot side="right">
      <SheetTrigger asChild>
        <Button intent="neutral" variant="weak">
          상세 보기
        </Button>
      </SheetTrigger>
      <SheetOverlay />
      <SheetContent>
        <SheetToolbar>
          <SheetTitle>프로젝트 상세</SheetTitle>
          <SheetClose />
        </SheetToolbar>
        <SheetBody>
          <p>이름, 담당자, 최근 활동 같은 상세 내용.</p>
        </SheetBody>
        <SheetFooter>
          <Button>수정</Button>
        </SheetFooter>
      </SheetContent>
    </SheetRoot>
  );
}

/** 모바일 하단 시트 — 내용 높이로 열리고 필요하면 size를 키운다 */
export function BottomSheet() {
  const [size, setSize] = React.useState<"fit" | "tall">("fit");
  return (
    <SheetRoot side="bottom">
      <SheetTrigger asChild>
        <Button intent="neutral" variant="weak">
          필터
        </Button>
      </SheetTrigger>
      <SheetOverlay />
      <SheetContent size={size}>
        <SheetTitle>필터</SheetTitle>
        <SheetDescription>조건을 고르세요.</SheetDescription>
        <Button
          intent="neutral"
          variant="ghost"
          size="small"
          onClick={() => setSize(size === "fit" ? "tall" : "fit")}
        >
          {size === "fit" ? "더 보기" : "접기"}
        </Button>
      </SheetContent>
    </SheetRoot>
  );
}

/** 왼쪽 탐색 패널 */
export function NavigationPanel() {
  return (
    <SheetRoot side="left">
      <SheetTrigger asChild>
        <Button intent="neutral" variant="ghost" iconOnly aria-label="메뉴 열기">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Button>
      </SheetTrigger>
      <SheetOverlay />
      <SheetContent>
        <SheetTitle>메뉴</SheetTitle>
        <nav style={{ display: "grid", gap: "var(--dds-dimension-x2)" }}>
          <a href="/projects">프로젝트</a>
          <a href="/settings">설정</a>
        </nav>
      </SheetContent>
    </SheetRoot>
  );
}

/** 끌어서 닫는 하단 시트 — 손잡이를 Content 맨 앞에 둔다 */
export function DraggableBottomSheet() {
  return (
    <SheetRoot side="bottom">
      <SheetTrigger asChild>
        <Button>상태 바꾸기</Button>
      </SheetTrigger>
      <SheetOverlay />
      <SheetContent size="fit">
        <SheetHandle />
        <SheetTitle>상태 바꾸기</SheetTitle>
        <SheetDescription>손잡이를 아래로 끌어 닫을 수 있습니다.</SheetDescription>
        <SheetClose asChild>
          <Button variant="weak" intent="neutral">
            닫기
          </Button>
        </SheetClose>
      </SheetContent>
    </SheetRoot>
  );
}
