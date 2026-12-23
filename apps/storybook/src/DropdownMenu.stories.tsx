import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Dialog, DropdownMenu } from "@dg-design/react";
import { CopyIcon, MoreIcon, PencilIcon, TrashIcon } from "@dg-design/react/icon";

// Dialog와 같은 이유로 component를 지정하지 않는다 — barrel엔 DropdownMenu 객체 하나뿐이라
// 개별 compound의 컴포넌트 타입에 이름을 붙일 수 없다(TS4023). 모든 스토리가 render를 쓴다.
const meta = {
  title: "DropdownMenu",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

function DemoMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button>메뉴 열기</Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Label>파일</DropdownMenu.Label>
        <DropdownMenu.Item onSelect={() => console.log("새 문서")}>새 문서</DropdownMenu.Item>
        <DropdownMenu.Item onSelect={() => console.log("복제")}>복제</DropdownMenu.Item>
        <DropdownMenu.Item disabled>내보내기</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item onSelect={() => console.log("삭제")}>삭제</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

/**
 * 기본 데모. 기능 테스트(Playwright)가 이 스토리 id(`dropdownmenu--functional-demo`)를 쓴다 —
 * 트리거·항목 4개·disabled 1개·Separator·Label 구성을 바꾸지 않는다.
 */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <DemoMenu />
    </div>
  ),
};

/** 항목 앞 아이콘(ItemIcon). 아이콘 size와 무관하게 16 자리에 맞고, critical 색을 그대로 물려받는다. 닫힌 상태로 시작. */
export const ItemIconDemo: StoryObj<typeof meta> = {
  name: "Item icon demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button intent="neutral" variant="ghost" iconOnly aria-label="더 보기">
            <MoreIcon size={16} />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>
            <DropdownMenu.ItemIcon>
              <PencilIcon />
            </DropdownMenu.ItemIcon>
            이름 바꾸기
          </DropdownMenu.Item>
          <DropdownMenu.Item>
            <DropdownMenu.ItemIcon>
              <CopyIcon />
            </DropdownMenu.ItemIcon>
            복제
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Item intent="critical">
            <DropdownMenu.ItemIcon>
              <TrashIcon />
            </DropdownMenu.ItemIcon>
            삭제
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  ),
};

/**
 * Dialog 안 메뉴. 기능 테스트가 `dropdownmenu--in-dialog-demo`로 ESC 1회에 메뉴만 닫히는지
 * (= 비모달 스택 등록) 검증한다.
 */
export const InDialogDemo: StoryObj<typeof meta> = {
  name: "In dialog demo",
  render: () => (
    <div style={{ padding: 24 }}>
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button>다이얼로그 열기</Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>문서 설정</Dialog.Title>
          <Dialog.Description>ESC 한 번은 메뉴만 닫는다.</Dialog.Description>
          <DemoMenu />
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
 * 트리거가 화면 중간에 있는 긴 메뉴. 기능 테스트가 `dropdownmenu--long-list-demo`로 메뉴가 남은 공간
 * 안으로 줄어들고 구분선이 눌리지 않는지 본다. 닫힌 상태로 시작.
 */
export const LongListDemo: StoryObj<typeof meta> = {
  name: "Long list demo",
  render: () => (
    <div style={{ padding: "45vh 24px 24px" }}>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button>긴 메뉴 열기</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>전체 선택</DropdownMenu.Item>
          <DropdownMenu.Separator />
          {Array.from({ length: 30 }, (_, index) => (
            <DropdownMenu.Item key={index}>항목 {index + 1}</DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  ),
};

/**
 * 링크 항목(asChild)과 긴 이름. 기능 테스트가 `dropdownmenu--link-item-demo`로 새 탭 열기·Tab 이동·
 * 메뉴 폭 상한을 본다. 닫힌 상태로 시작.
 */
export const LinkItemDemo: StoryObj<typeof meta> = {
  name: "Link item demo",
  render: () => (
    <div style={{ padding: 24, display: "flex", gap: 8 }}>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button>문서 메뉴</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item asChild>
            <a href="#detail">상세로 이동</a>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild disabled>
            <a href="#locked">권한 설정</a>
          </DropdownMenu.Item>
          <DropdownMenu.Item>
            2026년 상반기 전사 마케팅 캠페인 성과 분석과 하반기 예산 재배분 제안서 최종 검토본 복제
            <DropdownMenu.Shortcut>⌘D</DropdownMenu.Shortcut>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      <Button intent="neutral" variant="weak">
        다음 버튼
      </Button>
    </div>
  ),
};

function SubMenuDemoMenu({ label, onMove }: { label: string; onMove: (name: string) => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button>{label}</Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>이름 바꾸기</DropdownMenu.Item>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger>이동</DropdownMenu.SubTrigger>
          <DropdownMenu.SubContent>
            {Array.from({ length: 5 }, (_, index) => (
              <DropdownMenu.Item key={index} onSelect={() => onMove(`폴더 ${index + 1}`)}>
                폴더 {index + 1}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.SubContent>
        </DropdownMenu.Sub>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger>시리즈에 추가</DropdownMenu.SubTrigger>
          <DropdownMenu.SubContent>
            {Array.from({ length: 30 }, (_, index) => (
              <DropdownMenu.Item key={index} onSelect={() => onMove(`시리즈 ${index + 1}`)}>
                시리즈 {index + 1}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.SubContent>
        </DropdownMenu.Sub>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger disabled>공유</DropdownMenu.SubTrigger>
          <DropdownMenu.SubContent>
            <DropdownMenu.Item>링크 복사</DropdownMenu.Item>
          </DropdownMenu.SubContent>
        </DropdownMenu.Sub>
        <DropdownMenu.Separator />
        <DropdownMenu.Item>복제</DropdownMenu.Item>
        <DropdownMenu.Item intent="critical">삭제</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

function SubMenuDemoView() {
  const [moves, setMoves] = React.useState<string[]>([]);
  const onMove = (name: string) => setMoves((prev) => [...prev, name]);
  return (
    <div style={{ padding: 24, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      <SubMenuDemoMenu label="문서 메뉴" onMove={onMove} />
      <Dialog.Root>
        <Dialog.Trigger asChild>
          <Button intent="neutral" variant="weak">
            다이얼로그 열기
          </Button>
        </Dialog.Trigger>
        <Dialog.Overlay />
        <Dialog.Content>
          <Dialog.Title>문서 설정</Dialog.Title>
          <Dialog.Description>ESC는 하위 메뉴, 메뉴, 다이얼로그 순서로 닫는다.</Dialog.Description>
          <SubMenuDemoMenu label="다이얼로그 안 메뉴" onMove={onMove} />
        </Dialog.Content>
      </Dialog.Root>
      <output aria-label="고른 항목">{moves.join(", ")}</output>
    </div>
  );
}

/**
 * 하위 메뉴(Sub). 짧은 목록·긴 목록·비활성과 다이얼로그 안 메뉴를 함께 둔다. 기능 테스트가
 * `dropdownmenu--sub-menu-demo`로 대각선 이동·좁은 화면·터치·RTL을 본다. 닫힌 상태로 시작.
 */
export const SubMenuDemo: StoryObj<typeof meta> = {
  name: "Sub menu demo",
  render: () => <SubMenuDemoView />,
};

/**
 * VR용 열림 고정 스토리. 메뉴는 body 직속 portal이라 `#storybook-root` 스크린샷 안에 들어오도록
 * 래퍼를 뷰포트 높이로 채운다(Dialog StateMatrixStory와 같은 이유).
 */
export const StateMatrixStory: StoryObj<typeof meta> = {
  name: "Open state (VR)",
  render: () => (
    <div style={{ minHeight: "100vh", padding: 24, boxSizing: "border-box" }}>
      <DropdownMenu.Root open>
        <DropdownMenu.Trigger asChild>
          <Button>메뉴 열기</Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Label>파일</DropdownMenu.Label>
          <DropdownMenu.Item>
            새 문서<DropdownMenu.Shortcut>⌘N</DropdownMenu.Shortcut>
          </DropdownMenu.Item>
          <DropdownMenu.Item>복제</DropdownMenu.Item>
          <DropdownMenu.Item disabled>
            내보내기<DropdownMenu.Shortcut>⌘E</DropdownMenu.Shortcut>
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Item intent="critical">
            삭제<DropdownMenu.Shortcut>⌘⌫</DropdownMenu.Shortcut>
          </DropdownMenu.Item>
          <DropdownMenu.Item intent="critical" disabled>
            영구 삭제
          </DropdownMenu.Item>
          <DropdownMenu.Separator />
          <DropdownMenu.Label>보기</DropdownMenu.Label>
          <DropdownMenu.CheckboxItem checked>격자</DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem checked={false}>미리보기</DropdownMenu.CheckboxItem>
          <DropdownMenu.CheckboxItem checked disabled>
            잠금
          </DropdownMenu.CheckboxItem>
          <DropdownMenu.Separator />
          <DropdownMenu.RadioGroup aria-label="정렬" value="recent">
            <DropdownMenu.RadioItem value="recent">최근 순</DropdownMenu.RadioItem>
            <DropdownMenu.RadioItem value="name">이름 순</DropdownMenu.RadioItem>
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  ),
};
