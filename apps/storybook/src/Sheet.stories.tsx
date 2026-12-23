import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar, Button, Field, List, Select, Sheet, TextField } from "@dg-design/react";

import { CloseButton, StatusBadge, WorkAside, WorkBody, WorkFooter } from "./work-panel-demo";

// Dialog와 같은 이유로 component를 지정하지 않는다 — barrel엔 Sheet 객체 하나뿐이라
// 개별 compound의 컴포넌트 타입에 이름을 붙일 수 없다(TS4023). 모든 스토리가 render를 쓴다.
const meta = {
  title: "Sheet",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

const SIDES = ["left", "right", "top", "bottom"] as const;

const AVATAR_SRC =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='36'%3E%3Crect width='36' height='36' fill='gray'/%3E%3C/svg%3E";

/**
 * VR용 4방향 동시 열림 — 스크린샷 한 장에서 side 4종의 진입 정지 상태를 전부 잡는다.
 * 실사용 조합이 아니라 진단용 배치라 모서리 겹침은 허용한다.
 * Overlay는 렌더하지 않는다 — Sheet마다 자기 portal 컨테이너를 만들고(dialog-stack의
 * inert 판정이 body 자식 단위라 컨테이너를 공유하면 자기 자신까지 inert 대상이 되기 때문)
 * body 자식 순서대로 쌓이므로, 전체화면 반투명 오버레이 4장을 같이 그리면 나중에 마운트된
 * Sheet의 오버레이가 앞서 열린 패널들을 전부 덮어버린다.
 */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <div style={{ minHeight: "100vh", boxSizing: "border-box" }}>
      {SIDES.map((side) => (
        <Sheet.Root key={side} side={side} open>
          <Sheet.Content>
            <Sheet.Title>{side} 시트</Sheet.Title>
            <Sheet.Description>{`side="${side}"에서 슬라이드해 들어온다.`}</Sheet.Description>
          </Sheet.Content>
        </Sheet.Root>
      ))}
    </div>
  ),
};

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`sheet--functional-demo`)를 쓴다 —
 * 기본 side(right), 트리거·오버레이·닫기 버튼 구성은 Dialog FunctionalDemo와 대칭.
 * 닫힌 채로 시작한다 — 기능 테스트가 트리거 클릭부터 검증하는데 열려 있으면 오버레이가
 * 트리거를 덮는다. 열린 모습의 VR은 StateMatrix가 맡는다.
 */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Sheet.Root>
        <Sheet.Trigger asChild>
          <Button>시트 열기</Button>
        </Sheet.Trigger>
        <Sheet.Overlay />
        <Sheet.Content>
          <Sheet.Title>배송지 변경</Sheet.Title>
          <Sheet.Description>
            저장하면 다음 주문부터 적용됩니다.
          </Sheet.Description>
          <Sheet.Close asChild>
            <Button variant="weak" intent="neutral">
              닫기
            </Button>
          </Sheet.Close>
        </Sheet.Content>
      </Sheet.Root>
    </div>
  ),
};

/**
 * 손잡이를 끌어 닫는 하단 Sheet. 닫힌 채로 시작한다 — 기능 테스트가 트리거 클릭부터 검증한다.
 * 끌기는 포인터 조작이라 VR 스크린샷이 아니라 기능 테스트가 본다.
 */
export const DragDemo: StoryObj<typeof meta> = {
  name: "Drag demo",
  render: () => (
    <div style={{ padding: 24, minHeight: "100vh" }}>
      <Sheet.Root side="bottom">
        <Sheet.Trigger asChild>
          <Button>하단 시트 열기</Button>
        </Sheet.Trigger>
        <Sheet.Overlay />
        <Sheet.Content size="fit">
          <Sheet.Handle data-testid="sheet-handle" />
          <Sheet.Title>배송지 변경</Sheet.Title>
          <Sheet.Description>손잡이를 아래로 끌면 닫힙니다.</Sheet.Description>
          <Sheet.Close asChild>
            <Button variant="weak" intent="neutral">
              닫기
            </Button>
          </Sheet.Close>
        </Sheet.Content>
      </Sheet.Root>
    </div>
  ),
};

/** 하단 Sheet `size="fit"` 작업형 — 내용 높이(최대 90dvh), Body만 스크롤, Footer 아래 safe area. */
export const WorkBottomStateMatrix: StoryObj<typeof meta> = {
  name: "Work bottom state matrix",
  render: () => (
    <div style={{ minHeight: "100vh" }}>
      <Sheet.Root side="bottom" open>
        <Sheet.Overlay />
        <Sheet.Content size="fit">
          <Sheet.Toolbar>
            <Sheet.Title>상태 바꾸기</Sheet.Title>
            <CloseButton kind="sheet" />
          </Sheet.Toolbar>
          <Sheet.Body>
            <WorkBody />
          </Sheet.Body>
          <WorkFooter Footer={Sheet.Footer} />
        </Sheet.Content>
      </Sheet.Root>
    </div>
  ),
};

/** 오른쪽 Sheet 작업형 — 좁아서 한 열로 쌓이고 Aside가 Body 뒤로 온다. Toolbar·Footer는 sticky. */
export const WorkSideStateMatrix: StoryObj<typeof meta> = {
  name: "Work side state matrix",
  render: () => (
    <div style={{ minHeight: "100vh" }}>
      <Sheet.Root side="right" open>
        <Sheet.Overlay />
        <Sheet.Content>
          <Sheet.Toolbar>
            <Sheet.Title>공개 범위 바꾸기</Sheet.Title>
            <StatusBadge />
            <CloseButton kind="sheet" />
          </Sheet.Toolbar>
          <Sheet.Body>
            <WorkBody />
          </Sheet.Body>
          <Sheet.Aside aria-label="활동">
            <WorkAside />
          </Sheet.Aside>
          <WorkFooter Footer={Sheet.Footer} />
        </Sheet.Content>
      </Sheet.Root>
    </div>
  ),
};

/** 손잡이와 작업형 부품을 함께 쓰는 상하 Sheet. 손잡이는 화면 안쪽 변(아래 시트는 위, 위 시트는 아래)에 온다. */
export const HandleWorkDemo: StoryObj<typeof meta> = {
  name: "Handle work demo",
  render: () => (
    <div style={{ display: "flex", gap: 8, padding: 24 }}>
      {SIDES.map((side) => (
        <Sheet.Root key={side} side={side}>
          <Sheet.Trigger asChild>
            <Button>{side} 시트 열기</Button>
          </Sheet.Trigger>
          <Sheet.Overlay />
          <Sheet.Content size="fit">
            <Sheet.Handle data-testid="sheet-handle" />
            <Sheet.Toolbar>
              <Sheet.Title>상태 바꾸기</Sheet.Title>
              <CloseButton kind="sheet" />
            </Sheet.Toolbar>
            <Sheet.Body>바꿀 상태를 고르고 저장하세요.</Sheet.Body>
            <WorkFooter Footer={Sheet.Footer} />
          </Sheet.Content>
        </Sheet.Root>
      ))}
    </div>
  ),
};

/** Avatar와 Trailing 버튼이 있는 긴 목록. 스크롤하면 고정된 Toolbar 뒤로 지나가야 한다. */
export const MemberListDemo: StoryObj<typeof meta> = {
  name: "Member list demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Sheet.Root>
        <Sheet.Trigger asChild>
          <Button>멤버 보기</Button>
        </Sheet.Trigger>
        <Sheet.Overlay />
        <Sheet.Content>
          <Sheet.Toolbar>
            <Sheet.Title>멤버</Sheet.Title>
            <CloseButton kind="sheet" />
          </Sheet.Toolbar>
          <Sheet.Body>
            <List.Root>
              {Array.from({ length: 30 }, (_, i) => (
                <List.Item key={i}>
                  <List.Leading>
                    <Avatar.Root>
                      <Avatar.Image src={AVATAR_SRC} alt="" />
                      <Avatar.Fallback>멤</Avatar.Fallback>
                    </Avatar.Root>
                  </List.Leading>
                  <List.Title>멤버 {i + 1}</List.Title>
                  <List.Trailing>
                    <Button size="small" variant="weak">
                      초대
                    </Button>
                  </List.Trailing>
                </List.Item>
              ))}
            </List.Root>
          </Sheet.Body>
        </Sheet.Content>
      </Sheet.Root>
    </div>
  ),
};

/** 입력이 화면보다 긴 폼. 한 열에서 Tab으로 옮겨도 고정된 Toolbar·Footer 뒤에 입력이 숨지 않아야 한다. */
export const LongFormDemo: StoryObj<typeof meta> = {
  name: "Long form demo",
  render: () => (
    <div style={{ display: "flex", gap: 8, padding: 24 }}>
      {SIDES.map((side) => (
        <Sheet.Root key={side} side={side}>
          <Sheet.Trigger asChild>
            <Button>{side} 폼 열기</Button>
          </Sheet.Trigger>
          <Sheet.Overlay />
          <Sheet.Content size="tall">
            <Sheet.Toolbar>
              <Sheet.Title>배송지 입력</Sheet.Title>
              <CloseButton kind="sheet" />
            </Sheet.Toolbar>
            <Sheet.Body>
              {Array.from({ length: 14 }, (_, i) => (
                <Field.Root key={i}>
                  <Field.Label>항목 {i + 1}</Field.Label>
                  <TextField />
                </Field.Root>
              ))}
              <Field.Root>
                <Field.Label>배송 방법</Field.Label>
                <Select.Root>
                  <Select.Trigger placeholder="고르기" />
                  <Select.Content>
                    <Select.Option value="parcel">택배</Select.Option>
                    <Select.Option value="pickup">방문 수령</Select.Option>
                  </Select.Content>
                </Select.Root>
              </Field.Root>
            </Sheet.Body>
            <WorkFooter Footer={Sheet.Footer} />
          </Sheet.Content>
        </Sheet.Root>
      ))}
    </div>
  ),
};
