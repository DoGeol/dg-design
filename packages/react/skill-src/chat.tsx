/**
 * @title Chat
 * @summary 대화 화면 — 말풍선, 보낸 사람과 시각, 새 글을 따라가는 스크롤.
 *
 * ## 언제 쓰나
 *
 * - 사람이나 AI와 글을 주고받는 화면. 문의 답장, 상담, 도우미.
 *
 * ## 쓰지 말 때
 *
 * - 댓글이나 처리 기록처럼 대화가 아닌 목록 — `List`나 `Card`.
 * - 잠깐 알리는 말 — `Toast`.
 *
 * ## 핵심 API
 *
 * | 부품 | 주요 prop | 메모 |
 * | --- | --- | --- |
 * | `Chat.Log` | `aria-label`(필수) · `onReachStart` · `messages` | 스크롤 상자. 높이는 놓인 곳이 정한다. `className`·`style`은 바깥 상자, `ref`는 스크롤되는 요소로 간다 |
 * | `Chat.Message` | `side`(`start` 기본 · `end`) · `avatar` · `name` | 한 사람이 이어 보낸 묶음. 내 글은 `side="end"` |
 * | `Chat.Bubble` | `time` · `status`(`writing` · `sending` · `failed`) · `onRetry` · `onDelete` | 말풍선 하나. `time`은 묶음의 마지막 말풍선에만 준다 |
 * | `Chat.Marker` | `variant`(`line` 기본 · `plain` · `new`) | 날짜, 안내, "여기부터 새 메시지" |
 *
 * - **높이를 정해 준다.** 세로 flex 안에 `Chat.Log`와 입력 칸을 두고, 바깥에 높이를 준다. 높이가 없으면 스크롤되지 않고 모두 펼쳐진다.
 * - **글마다 바뀌지 않는 `key`를 준다.** 순번을 쓰면 지난 글을 앞에 더할 때 읽던 자리를 지키지 못한다.
 * - 맨 아래를 보고 있으면 새 글과 자라는 답을 따라간다. 조금이라도 올리면 놓아주고 "맨 아래로" 버튼을 띄운다. 새 글이 오면 버튼이 "새 메시지 3"으로 바뀐다. 앱이 세지 않는다.
 * - 내 글이 끝에 더해지면 늘 맨 아래로 간다.
 * - 지난 글은 `onReachStart`에서 받아 앞에 더한다. 받아 오는 중이거나 더 없으면 `undefined`를 준다. 글이 적어 상자를 못 채우면 처음부터 불린다.
 * - AI의 답은 `status="writing"`으로 시작해 `children`을 늘려 가고, 끝나면 `status`를 뺀다. 같은 `key`를 지킨다.
 * - 보내지 못한 글은 `status="failed"`다. 말풍선이 옅어지고 아래에 "재전송"(`onRetry`)과 "삭제"(`onDelete`)가 작게 선다.
 * - 도는 표시와 시각은 한 자리를 나눠 써서 말풍선이 밀리지 않는다. `time`은 "오후 12:59"처럼 짧게 쓴다.
 * - 입력 칸은 `TextArea`의 `startActions`·`endActions`로 만든다.
 * - `messages`: `{ toEnd, newMessages, me, writing, sending, failed, retry, delete }`. 준 것만 바뀐다.
 *
 * ## 접근성
 *
 * - `role="log"`라 새 글이 차례로 읽힌다. 쓰는 중인 답은 `aria-busy`로 끝난 뒤에 읽힌다.
 * - 대화는 Tab으로 들어가 방향키로 스크롤한다.
 * - 내 글 앞에는 "나"가 읽힌다. 상대는 `name`을 준다.
 */
import { Avatar } from "@dg-design/react/avatar";
import { Button } from "@dg-design/react/button";
import { Chat } from "@dg-design/react/chat";
import { TextArea } from "@dg-design/react/text-area";
import * as React from "react";

interface Talk {
  id: string;
  mine: boolean;
  text: string;
  time: string;
  status?: "writing" | "sending" | "failed";
}

const TALKS: Talk[] = [
  { id: "1", mine: false, text: "받는 곳을 회사로 바꿀 수 있나요?", time: "오전 9:30" },
  { id: "2", mine: true, text: "네, 바꿀 주소를 남겨 주세요.", time: "오전 9:31", status: "failed" },
];

/** 문의 대화 — 위는 대화, 아래는 입력. 보낸 글은 바로 보이고 실패하면 그 자리에서 다시 보낸다 */
export function Conversation({ talks = TALKS, send, remove, loadOlder }: { talks?: Talk[]; send?: (text: string, id?: string) => void; remove?: (id: string) => void; loadOlder?: () => void }) {
  const [text, setText] = React.useState("");
  const submit = () => {
    if (!text.trim()) return;
    send?.(text.trim());
    setText("");
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "min(40rem, 80dvh)" }}>
      <Chat.Log aria-label="박서연 님과의 대화" onReachStart={loadOlder}>
        <Chat.Marker>2027년 1월 1일</Chat.Marker>
        {talks.map(({ id, mine, text: body, time, status }) => (
          <Chat.Message
            key={id}
            side={mine ? "end" : "start"}
            name={mine ? undefined : "박서연"}
            avatar={mine ? undefined : <Avatar.Root><Avatar.Fallback>박</Avatar.Fallback></Avatar.Root>}
          >
            <Chat.Bubble time={time} status={status} onRetry={() => send?.(body, id)} onDelete={() => remove?.(id)}>{body}</Chat.Bubble>
          </Chat.Message>
        ))}
      </Chat.Log>
      <div style={{ padding: "var(--dds-dimension-x3)" }}>
        <TextArea
          aria-label="메시지"
          placeholder="메시지 보내기"
          autoResize
          rows={1}
          maxRows={5}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            submit();
          }}
          endActions={<Button size="small" disabled={!text.trim()} onClick={submit}>보내기</Button>}
        />
      </div>
    </div>
  );
}
