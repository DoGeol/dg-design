import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Command, Dialog, Kbd } from "@dg-design/react";
import { PencilIcon, SettingsIcon } from "@dg-design/react/icon";
import * as React from "react";

// component를 지정하지 않는다 — Root의 컴포넌트 타입을 선언 파일에서 이름 붙일 수 없다(Dialog 스토리와 같은 이유).
const meta = { title: "Command", parameters: { layout: "fullscreen" } } satisfies Meta;

export default meta;

function useCommandKey(setOpen: React.Dispatch<React.SetStateAction<boolean>>) {
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (!event.repeat) setOpen((open) => !open);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);
}

/** Playwright가 이 스토리로 키보드·포커스·자리를 본다. */
export const FunctionalDemo: StoryObj<typeof meta> = {
  name: "Functional demo",
  render: function Demo() {
    const [open, setOpen] = React.useState(false);
    const [asking, setAsking] = React.useState(false);
    const [last, setLast] = React.useState("없음");
    useCommandKey(setOpen);
    return (
      <div style={{ padding: 24, minHeight: "150vh" }}>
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
                <a href="#orders">주문</a>
              </Command.Item>
              <Command.Item value="closed" textValue="정산 billing" disabled asChild>
                <a href="#billing">정산(준비 중)</a>
              </Command.Item>
              <Command.Item value="settings" textValue="설정 settings" asChild>
                <a href="#settings">
                  <SettingsIcon size={16} />
                  설정
                </a>
              </Command.Item>
            </Command.Group>
            <Command.Group>
              <Command.Label>명령</Command.Label>
              <Command.Item value="new" textValue="새 글 쓰기" onSelect={() => setLast("새 글 쓰기")}>
                <PencilIcon size={16} />새 글 쓰기
                <Command.Meta>
                  <Kbd aria-hidden>N</Kbd>
                </Command.Meta>
              </Command.Item>
              <Command.Item value="clear" textValue="모두 지우기" onSelect={() => setAsking(true)}>
                모두 지우기
              </Command.Item>
            </Command.Group>
            <Command.Group>
              <Command.Label>회원</Command.Label>
              {Array.from({ length: 20 }, (_, i) => (
                <Command.Item key={i} value={`member:${i}`} textValue={`회원 ${i + 1}`} onSelect={() => setLast(`회원 ${i + 1}`)}>
                  회원 {i + 1}
                  <Command.Meta>일반</Command.Meta>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.Content>
        </Command.Root>
        <p data-testid="last">{last}</p>
        <Dialog.Root open={asking} onOpenChange={setAsking}>
          <Dialog.Overlay />
          <Dialog.Content role="alertdialog">
            <Dialog.Title>모두 지울까요?</Dialog.Title>
            <Dialog.Description>지운 것은 되돌릴 수 없습니다.</Dialog.Description>
            <Dialog.Actions>
              <Dialog.Close asChild>
                <Button intent="neutral" variant="weak" autoFocus>
                  취소
                </Button>
              </Dialog.Close>
              <Button intent="critical" onClick={() => setAsking(false)}>
                지우기
              </Button>
            </Dialog.Actions>
          </Dialog.Content>
        </Dialog.Root>
      </div>
    );
  },
};

/** 활성·비활성·아이콘·보조 글·단축키와 안내 문구를 한 창에 모은다. */
export const StateMatrix: StoryObj<typeof meta> = {
  render: () => (
    <Command.Root defaultOpen searchProps={{ placeholder: "화면이나 명령 찾기" }}>
      <Command.Trigger asChild>
        <Button intent="neutral" variant="weak">
          찾기
        </Button>
      </Command.Trigger>
      <Command.Content aria-label="명령 찾기" statusText="주문을 불러오지 못했습니다.">
        <Command.Group>
          <Command.Label>화면</Command.Label>
          <Command.Item value="orders" asChild>
            <a href="#orders">주문</a>
          </Command.Item>
          <Command.Item value="billing" disabled asChild>
            <a href="#billing">
              정산<Command.Meta>준비 중</Command.Meta>
            </a>
          </Command.Item>
        </Command.Group>
        <Command.Group>
          <Command.Label>명령</Command.Label>
          <Command.Item value="new">
            <PencilIcon size={16} />새 글 쓰기
            <Command.Meta>
              <Kbd aria-hidden>N</Kbd>
            </Command.Meta>
          </Command.Item>
        </Command.Group>
      </Command.Content>
    </Command.Root>
  ),
};
