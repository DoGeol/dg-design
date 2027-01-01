import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Checkbox,
  ContextMenu,
  DatePicker,
  Dialog,
  DropdownMenu,
  Field,
  HoverCard,
  MultiSelect,
  Popover,
  Select,
  Sheet,
  TextField,
  Tooltip,
} from "@dg-design/react";
import * as React from "react";

import { StatusBadge, WorkAside, WorkBody, WorkFooter } from "./work-panel-demo";

// component를 지정하지 않는다 — Dialog.Root의 컴포넌트 타입은 barrel에 노출돼 있지 않아
// (barrel엔 Dialog 객체 하나만) 선언 파일에서 이름을 붙일 수 없다. 모든 스토리가 render를 쓴다.
const meta = {
  title: "Dialog",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`dialog--functional-demo`)를 쓴다 —
 * 트리거·오버레이·닫기 버튼 구성을 바꾸지 않는다.
 */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button>다이얼로그 열기</Button>
        </Dialog.Trigger>
        <Dialog.Overlay data-testid="overlay" />
        <Dialog.Content>
          <Dialog.Title>구독을 해지할까요?</Dialog.Title>
          <Dialog.Description>
            해지하면 다음 결제일부터 요금이 청구되지 않습니다.
          </Dialog.Description>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button variant="weak" intent="neutral">
                취소
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button>해지하기</Button>
            </Dialog.Close>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/** 모바일 밀도에서는 아래 창이 된다. 기능 테스트(app-gaps.spec.ts)가 이 스토리와 문구를 쓴다. */
export const PresentationDemo: StoryObj<typeof meta> = {
  name: "Presentation demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Dialog.Root presentation="auto">
        <Dialog.Trigger asChild>
          <Button>연락처 바꾸기</Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>연락처 바꾸기</Dialog.Title>
          <Field.Root>
            <Field.Label>휴대폰 번호</Field.Label>
            <TextField type="tel" />
          </Field.Root>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button variant="weak" intent="neutral">
                취소
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button>저장</Button>
            </Dialog.Close>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/** 중첩 2단. 기능 테스트가 `dialog--nested-demo`로 ESC 최상단 라우팅을 검증한다. */
export const NestedDemo: StoryObj<typeof meta> = {
  name: "Nested demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button>바깥 다이얼로그</Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>바깥</Dialog.Title>
          <Dialog.Description>여기서 두 번째 다이얼로그를 연다.</Dialog.Description>
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <Button variant="weak">안쪽 다이얼로그</Button>
            </Dialog.Trigger>
            <Dialog.Overlay />
            <Dialog.Content>
              <Dialog.Title>안쪽</Dialog.Title>
              <Dialog.Description>ESC는 이 다이얼로그만 닫는다.</Dialog.Description>
              <Dialog.Close asChild>
                <Button variant="weak" intent="neutral">
                  닫기
                </Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Root>
          <Dialog.Close asChild>
            <Button variant="weak" intent="neutral">
              닫기
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/**
 * Popover 안에서 연 Dialog 속 Select. 기능 테스트가 `dialog--overlay-stack-demo`로 Select를 열 때 조상이
 * 살아 있는지, 배경을 눌렀을 때 맨 위 하나만 닫히는지 본다.
 */
export const OverlayStackDemo: StoryObj<typeof meta> = {
  name: "Overlay stack demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Popover.Root>
        <Popover.Trigger asChild>
          <Button>빠른 작업</Button>
        </Popover.Trigger>
        <Popover.Content aria-label="빠른 작업">
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <Button variant="weak">담당자 바꾸기</Button>
            </Dialog.Trigger>
            <Dialog.Overlay />
            <Dialog.Content>
              <Dialog.Title>담당자 바꾸기</Dialog.Title>
              <TextField aria-label="메모" />
              <Select.Root>
                <Select.Trigger aria-label="담당자" placeholder="고르세요" />
                <Select.Content>
                  <Select.Option value="kim">김하나</Select.Option>
                  <Select.Option value="lee">이두리</Select.Option>
                </Select.Content>
              </Select.Root>
            </Dialog.Content>
          </Dialog.Root>
        </Popover.Content>
      </Popover.Root>
    </div>
  ),
};

/** 폼 데모 — initialFocusRef로 첫 입력에 포커스를 준다. */
function FormDialog() {
  const [open, setOpen] = React.useState(false);
  const nameRef = React.useRef<HTMLInputElement>(null);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen} initialFocusRef={nameRef}>
      <Dialog.Trigger asChild>
        <Button>프로필 편집</Button>
      </Dialog.Trigger>
      <Dialog.Overlay />
      <Dialog.Content>
        <Dialog.Title>프로필 편집</Dialog.Title>
        <Dialog.Description>변경사항은 저장을 눌러야 반영됩니다.</Dialog.Description>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <Field.Root>
            <Field.Label>이름</Field.Label>
            <TextField ref={nameRef} defaultValue="편도걸" />
          </Field.Root>
          <Field.Root>
            <Field.Label>이메일</Field.Label>
            <TextField type="email" defaultValue="dg@example.com" />
            <Field.Description>회사 이메일만 허용됩니다.</Field.Description>
          </Field.Root>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button type="button" variant="weak" intent="neutral">
                취소
              </Button>
            </Dialog.Close>
            <Button type="submit">저장</Button>
          </Dialog.Actions>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export const FormDemo: StoryObj<typeof meta> = {
  name: "Form demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <FormDialog />
    </div>
  ),
};

/**
 * VR용 열림 고정 스토리. 시각 회귀는 `#storybook-root` 요소 스크린샷을 찍는데
 * 다이얼로그는 body 직속 portal이라, 래퍼를 뷰포트 높이로 채워 캡처 영역 안에 들어오게 한다.
 */
export const StateMatrixStory: StoryObj<typeof meta> = {
  name: "Open state (VR)",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box" }}>
      <Dialog.Root open>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>구독을 해지할까요?</Dialog.Title>
          <Dialog.Description>
            해지하면 다음 결제일부터 요금이 청구되지 않습니다.
          </Dialog.Description>
          <Dialog.Actions>
            <Button variant="weak" intent="neutral">
              취소
            </Button>
            <Button>해지하기</Button>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/** 같은 Dialog를 아래 창으로 띄운 모양. */
export const SheetStateMatrix: StoryObj<typeof meta> = {
  name: "Sheet state matrix",
  render: () => (
    <div style={{ minHeight: "100vh" }}>
      <Dialog.Root open presentation="sheet">
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>구독을 해지할까요?</Dialog.Title>
          <Dialog.Description>해지하면 다음 결제일부터 요금이 청구되지 않습니다.</Dialog.Description>
          <Dialog.Actions>
            <Button variant="weak" intent="neutral">
              취소
            </Button>
            <Button>해지하기</Button>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/**
 * 작업형(size="large") — Toolbar·Body·Aside·Footer. Body만 스크롤되고 Toolbar·Footer가 고정되는지,
 * Footer가 Aside 밑으로 이어지지 않는지 VR이 본다.
 */
export const WorkStateMatrix: StoryObj<typeof meta> = {
  name: "Work state matrix",
  render: () => (
    <div style={{ minHeight: "100vh" }}>
      <Dialog.Root open>
        <Dialog.Overlay />
        <Dialog.Content size="large" style={{ height: 560 }}>
          <Dialog.Toolbar>
            <Dialog.Title>공개 범위 바꾸기</Dialog.Title>
            <StatusBadge />
            <Dialog.Close />
          </Dialog.Toolbar>
          <Dialog.Body>
            <WorkBody />
          </Dialog.Body>
          <Dialog.Aside aria-label="활동">
            <WorkAside />
          </Dialog.Aside>
          <WorkFooter Footer={Dialog.Footer} />
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/** Toolbar 없이 Content에 바로 둔 닫기 단추. 제목 첫 줄의 끝에 서고 긴 제목을 덮지 않아야 한다. */
export const CloseDemo: StoryObj<typeof meta> = {
  name: "Close demo",
  render: () => (
    <div style={{ display: "flex", gap: 8, padding: 24 }}>
      {(["dialog", "sheet"] as const).map((presentation) => (
        <Dialog.Root key={presentation} presentation={presentation}>
          <Dialog.Trigger asChild>
            <Button>{presentation === "dialog" ? "가운데 창" : "아래 창"}</Button>
          </Dialog.Trigger>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>구독 요금제가 다음 달부터 이렇게 바뀝니다. 지금 요금제를 그대로 두면 내년부터 새 값으로 냅니다</Dialog.Title>
            <Dialog.Close />
            <Dialog.Description>바꾸지 않으려면 이 창을 닫으십시오.</Dialog.Description>
          </Dialog.Content>
        </Dialog.Root>
      ))}
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button>제목만 있는 작업형</Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content size="large">
          <Dialog.Title>공개 범위 바꾸기</Dialog.Title>
          <Dialog.Close />
          <Dialog.Body>
            <WorkBody />
          </Dialog.Body>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/** Body에 체크 항목이 길게 이어지는 작업형. 끝까지 내려 항목을 눌러도 제목 줄이 밀려나지 않아야 한다. */
export const LongChecklistDemo: StoryObj<typeof meta> = {
  name: "Long checklist demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button>권한 고르기</Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Toolbar>
            <Dialog.Title>권한 고르기</Dialog.Title>
            <Dialog.Close />
          </Dialog.Toolbar>
          <Dialog.Body>
            {Array.from({ length: 40 }, (_, i) => (
              <Checkbox key={i}>권한 {i + 1}</Checkbox>
            ))}
          </Dialog.Body>
          <WorkFooter Footer={Dialog.Footer} />
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/**
 * Toolbar 없이 제목·설명을 Content에 바로 둔 폼. 폼은 Body 안에 두고 Footer의 저장 버튼은 `form`으로 잇는다 —
 * Content 직속이 아닌 부품에는 작업형 배치가 걸리지 않는다.
 */
export const TitledFormDemo: StoryObj<typeof meta> = {
  name: "Titled form demo",
  render: () => {
    function Demo({ size, label }: { size: "large" | "full"; label: string }) {
      const [open, setOpen] = React.useState(false);
      const formId = React.useId();
      return (
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <Button>{label}</Button>
          </Dialog.Trigger>
          <Dialog.Overlay />
          <Dialog.Content size={size}>
            <Dialog.Title>멤버 초대</Dialog.Title>
            <Dialog.Description>초대 메일은 저장하면 바로 나갑니다.</Dialog.Description>
            <Dialog.Body>
              <form
                id={formId}
                onSubmit={(event) => {
                  event.preventDefault();
                  setOpen(false);
                }}
                style={{ display: "grid", gap: 16 }}
              >
                {Array.from({ length: 14 }, (_, i) => (
                  <Field.Root key={i}>
                    <Field.Label>항목 {i + 1}</Field.Label>
                    <TextField />
                  </Field.Root>
                ))}
              </form>
            </Dialog.Body>
            <Dialog.Footer>
              <Button type="submit" form={formId}>
                저장
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Root>
      );
    }
    return (
      <div style={{ display: "flex", gap: 8, padding: 24 }}>
        <Demo size="large" label="폼 열기" />
        <Demo size="full" label="전체 화면 폼 열기" />
      </div>
    );
  },
};

/** 앱이 상태로 연다. Trigger가 없어도 닫으면 누른 버튼으로 돌아간다. */
export const OpenedByAppDemo: StoryObj<typeof meta> = {
  name: "Opened by app demo",
  render: function Demo() {
    const [open, setOpen] = React.useState(false);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
        style={{ display: "flex", gap: 8, padding: 24 }}
      >
        <Button type="button" intent="neutral" variant="weak" onClick={() => setOpen(true)}>
          미리 보기
        </Button>
        <Button type="submit">저장</Button>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>확인해 주세요</Dialog.Title>
          </Dialog.Content>
        </Dialog.Root>
      </form>
    );
  },
};

/**
 * 삭제 확인. `role="alertdialog"`만으로 바깥을 눌러도 닫히지 않는다. 기능 테스트가
 * `dialog--confirm-demo`로 바깥을 누른 뒤의 포커스와, 위에 열린 Select만 닫히는지 본다.
 */
export const ConfirmDemo: StoryObj<typeof meta> = {
  name: "Confirm demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button intent="critical" variant="weak">
            프로젝트 삭제
          </Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content role="alertdialog">
          <Dialog.Title>프로젝트를 삭제할까요?</Dialog.Title>
          <Dialog.Description>삭제하면 되돌릴 수 없습니다.</Dialog.Description>
          <Select.Root>
            <Select.Trigger aria-label="삭제 이유" placeholder="이유를 고르세요" />
            <Select.Content>
              <Select.Option value="done">끝난 프로젝트</Select.Option>
              <Select.Option value="mistake">잘못 만듦</Select.Option>
            </Select.Content>
          </Select.Root>
          <Dialog.Actions>
            <Dialog.Close asChild>
              <Button autoFocus variant="weak" intent="neutral">
                취소
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button intent="critical">삭제</Button>
            </Dialog.Close>
          </Dialog.Actions>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  ),
};

/** 모든 오버레이를 하나씩. 어디서 열어도 그 자리에서 보이고 눌려야 한다. */
function OverlaySet() {
  return (
    <div
      data-testid="overlays"
      data-dds-theme="dark"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 8,
        padding: 16,
        background: "var(--dds-color-bg-layer-default)",
        color: "var(--dds-color-fg-neutral)",
      }}
    >
      <Select.Root>
        <Select.Trigger aria-label="상태" placeholder="Select" />
        <Select.Content>
          <Select.Option value="draft">초안</Select.Option>
          <Select.Option value="done">완료</Select.Option>
        </Select.Content>
      </Select.Root>
      <MultiSelect.Root>
        <MultiSelect.Trigger aria-label="태그" placeholder="MultiSelect" />
        <MultiSelect.Content>
          <MultiSelect.Option value="design">디자인</MultiSelect.Option>
          <MultiSelect.Option value="dev">개발</MultiSelect.Option>
        </MultiSelect.Content>
      </MultiSelect.Root>
      <DatePicker kind="date" locale="ko-KR" label="마감일" />
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="weak">DropdownMenu</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>복제</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <Button variant="weak">ContextMenu</Button>
        </ContextMenu.Trigger>
        <ContextMenu.Content>
          <ContextMenu.Item>이름 바꾸기</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
      <Tooltip.Root openDelay={0}>
        <Tooltip.Trigger asChild>
          <Button variant="weak">Tooltip</Button>
        </Tooltip.Trigger>
        <Tooltip.Content>도움말</Tooltip.Content>
      </Tooltip.Root>
      <HoverCard.Root openDelay={0}>
        <HoverCard.Trigger href="#card">HoverCard</HoverCard.Trigger>
        <HoverCard.Content>미리보기</HoverCard.Content>
      </HoverCard.Root>
      <Popover.Root>
        <Popover.Trigger asChild>
          <Button variant="weak">Popover</Button>
        </Popover.Trigger>
        <Popover.Content aria-label="빠른 작업">
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <Button variant="weak">Popover 안 Dialog</Button>
            </Dialog.Trigger>
            <Dialog.Overlay />
            <Dialog.Content>
              <Dialog.Title>겹친 창</Dialog.Title>
              <Select.Root>
                <Select.Trigger aria-label="담당자" placeholder="고르세요" />
                <Select.Content>
                  <Select.Option value="kim">김하나</Select.Option>
                </Select.Content>
              </Select.Root>
            </Dialog.Content>
          </Dialog.Root>
        </Popover.Content>
      </Popover.Root>
      <Sheet.Root>
        <Sheet.Trigger asChild>
          <Button variant="weak">Sheet</Button>
        </Sheet.Trigger>
        <Sheet.Overlay />
        <Sheet.Content>
          <Sheet.Title>옆 패널</Sheet.Title>
          <Sheet.Close asChild>
            <Button variant="weak">닫기</Button>
          </Sheet.Close>
        </Sheet.Content>
      </Sheet.Root>
    </div>
  );
}

function ContainerDemoContent() {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const nativeRef = React.useRef<HTMLDialogElement>(null);
  const toggle = () =>
    void (document.fullscreenElement ? document.exitFullscreen() : editorRef.current?.requestFullscreen());

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        ref={editorRef}
        data-testid="editor"
        // 목록을 연 채로 켜고 끄려면 단축키가 필요하다 — 버튼을 누르면 목록이 먼저 닫힌다.
        onKeyDown={(event) => {
          if (event.key === "F2") toggle();
        }}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 16,
          padding: 24,
          background: "var(--dds-color-bg-layer-default)",
          border: "1px solid var(--dds-color-stroke-neutral-weak)",
        }}
      >
        <Button onClick={toggle}>전체 화면 (F2)</Button>
        <OverlaySet />
      </div>
      <Button variant="weak" onClick={() => nativeRef.current?.showModal()}>
        네이티브 dialog 열기
      </Button>
      <dialog
        ref={nativeRef}
        aria-label="네이티브 창"
        style={{ width: 560, padding: 24 }}
      >
        <OverlaySet />
      </dialog>
    </div>
  );
}

/**
 * 전체 화면 요소와 네이티브 `<dialog>` 안에서 연 오버레이. 기능 테스트(`overlay-container.spec.ts`)가
 * `dialog--container-demo`로 패널이 그 안에 붙어 보이고 눌리는지 본다.
 */
export const ContainerDemo: StoryObj<typeof meta> = {
  name: "Container demo",
  render: () => <ContainerDemoContent />,
};
