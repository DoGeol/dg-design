import type { Meta, StoryObj } from "@storybook/react-vite";
import { Avatar, Button, Chat, PlusIcon, TextArea, type ChatBubbleProps } from "@dg-design/react";
import * as React from "react";

import { Caption, DensityColumns } from "./new-kinds-frame";

const meta = { title: "Chat", parameters: { layout: "fullscreen" } } satisfies Meta;
export default meta;

const face = <Avatar.Root size="medium"><Avatar.Fallback>박</Avatar.Fallback></Avatar.Root>;

/** 말풍선의 모양과 상태. 높이를 주지 않아 모두 펼쳐 보인다. */
export const StateMatrix: StoryObj<typeof meta> = {
  name: "State matrix",
  render: () => (
    <DensityColumns>
      {() => (
        <div style={{ border: "1px solid var(--dds-color-stroke-neutral-weak)", borderRadius: 16, background: "var(--dds-color-bg-layer-default)" }}>
          <Chat.Log aria-label="박서연 님과의 대화">
            <Chat.Marker>2026년 12월 31일</Chat.Marker>
            <Chat.Message name="박서연" avatar={face}>
              <Chat.Bubble>안녕하세요. 어제 주문한 게 아직 배송 준비 중으로 나와요.</Chat.Bubble>
              <Chat.Bubble time="오후 5:12">혹시 오늘 안에 나갈 수 있을까요?</Chat.Bubble>
            </Chat.Message>
            <Chat.Message side="end">
              <Chat.Bubble time="오후 5:14">{"안녕하세요, 확인해 보겠습니다.\n주문 번호를 알려 주시겠어요?"}</Chat.Bubble>
            </Chat.Message>
            <Chat.Marker variant="plain">담당자가 김하늘 님으로 바뀌었습니다</Chat.Marker>
            <Chat.Message side="end">
              <Chat.Bubble time="오전 9:02">오늘 오전에 출고했습니다. 길게 적은 안내입니다. 받는 곳을 바꾸려면 택배사에 바로 알려 주셔야 하고, 이미 배송을 시작했으면 바꿀 수 없습니다.</Chat.Bubble>
            </Chat.Message>
            <Chat.Marker variant="new">여기부터 새 메시지</Chat.Marker>
            <Chat.Message name="박서연" avatar={face}>
              <Chat.Bubble time="오전 9:30">https://example.com/a/very/long/address/that/does/not/break/anywhere/20261230-0148</Chat.Bubble>
            </Chat.Message>
            <Chat.Message side="end">
              <Chat.Bubble status="sending">네, 바꿀 주소를 남겨 주세요.</Chat.Bubble>
              <Chat.Bubble status="failed" onRetry={() => {}} onDelete={() => {}}>네, 바꿀 주소를 남겨 주세요.</Chat.Bubble>
              <Chat.Bubble status="failed" onRetry={() => {}}>다시 보낼 수만 있는 글입니다.</Chat.Bubble>
              <Chat.Bubble status="failed">다시 보낼 수 없는 글입니다.</Chat.Bubble>
            </Chat.Message>
            <Chat.Message avatar={face}><Chat.Bubble status="writing" /></Chat.Message>
          </Chat.Log>
        </div>
      )}
    </DensityColumns>
  ),
};

interface Item extends Pick<ChatBubbleProps, "status"> {
  id: number;
  mine?: boolean;
  text: string;
}
const seed = (from: number, count: number): Item[] =>
  Array.from({ length: count }, (_, index) => ({ id: from + index, mine: (from + index) % 3 === 0, text: `글 ${from + index}. ${(from + index) % 4 === 0 ? "조금 긴 글이라 좁은 화면에서는 두 줄로 나뉘어 보입니다." : "짧은 글입니다."}` }));

/** 새 글 따라가기, 읽던 자리 지키기, 지난 글 더하기를 눌러 본다. */
function ConversationView() {
  const [items, setItems] = React.useState(() => seed(100, 30));
  const [text, setText] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const nextId = React.useRef(1000);
  const add = (item: Omit<Item, "id">) => {
    const id = nextId.current++;
    setItems((list) => [...list, { id, ...item }]);
    return id;
  };
  const change = (id: number, next: Partial<Item>) => setItems((list) => list.map((item) => (item.id === id ? { ...item, ...next } : item)));
  const write = () => {
    const id = add({ text: "", status: "writing" });
    // 느린 CI에서도 시험이 자리를 재는 동안 계속 늘어날 만큼 길다.
    const answer = "알겠습니다. 주소는 서울시 중구 세종대로 110이고, 1층 안내대에 맡겨 주시면 됩니다. ".repeat(20);
    let length = 0;
    const timer = setInterval(() => {
      length += 12;
      change(id, { text: answer.slice(0, length), status: length < answer.length ? "writing" : undefined });
      if (length >= answer.length) clearInterval(timer);
    }, 30);
  };
  const send = () => {
    if (!text.trim()) return;
    add({ mine: true, text: text.trim() });
    setText("");
  };
  const loadOlder = () => {
    setIsLoading(true);
    setTimeout(() => {
      setItems((list) => [...seed(list[0]!.id - 20, 20), ...list]);
      setIsLoading(false);
    }, 300);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "min(560px, 100vh)", maxWidth: 480, background: "var(--dds-color-bg-layer-default)" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: 8 }}>
        <Button size="xsmall" variant="weak" intent="neutral" onClick={() => add({ text: "새로 온 글입니다." })}>글 받기</Button>
        <Button size="xsmall" variant="weak" intent="neutral" onClick={write}>받아 적기</Button>
        <Button size="xsmall" variant="weak" intent="neutral" onClick={() => setItems((list) => [...seed(list[0]!.id - 5, 5), ...list])}>지난 글 더하기</Button>
        <Button size="xsmall" variant="weak" intent="neutral" onClick={() => setItems(seed(Math.round(Math.random() * 1000) * 100, 25))}>다른 대화</Button>
      </div>
      <Chat.Log aria-label="박서연 님과의 대화" onReachStart={isLoading || items[0]!.id <= 40 ? undefined : loadOlder}>
        {items.map(({ id, mine, text: body, status }) => (
          <Chat.Message key={id} side={mine ? "end" : "start"} avatar={mine ? undefined : face}>
            <Chat.Bubble data-id={id} status={status} time="오전 9:30">{body}</Chat.Bubble>
          </Chat.Message>
        ))}
      </Chat.Log>
      <div style={{ padding: 12, borderTop: "1px solid var(--dds-color-stroke-neutral-weak)" }}>
        <TextArea
          aria-label="메시지"
          placeholder="메시지 보내기"
          autoResize
          rows={1}
          maxRows={5}
          value={text}
          onChange={(event) => setText(event.target.value)}
          startActions={<Button size="small" variant="ghost" intent="neutral" iconOnly aria-label="파일 붙이기"><PlusIcon /></Button>}
          endActions={<Button size="small" disabled={!text.trim()} onClick={send}>보내기</Button>}
        />
      </div>
    </div>
  );
}
export const Conversation: StoryObj<typeof meta> = { render: () => <ConversationView /> };

/** 짧은 대화와 안내만 있는 대화. */
export const Short: StoryObj<typeof meta> = {
  render: () => (
    <div style={{ height: 320, maxWidth: 420 }}>
      <Caption>글 하나</Caption>
      <Chat.Log aria-label="짧은 대화" style={{ height: 240 }}>
        <Chat.Marker>오늘</Chat.Marker>
        <Chat.Message name="박서연" avatar={face}><Chat.Bubble time="오전 9:30">안녕하세요</Chat.Bubble></Chat.Message>
      </Chat.Log>
    </div>
  ),
};
