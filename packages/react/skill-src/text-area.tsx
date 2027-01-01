/**
 * @title TextArea
 * @summary 여러 줄 텍스트 입력. 자동 높이 조절(autoResize)과 글자 수 표시(showCount)를 지원한다.
 *
 * ## 언제 쓰나
 *
 * - 메모, 설명, 댓글처럼 길어질 수 있는 입력.
 * - 글자 수 제한이 있으면 `maxLength` + `showCount`.
 * - 모바일 밀도 앱은 `variant="box"|"line"`.
 *
 * ## 쓰지 말 때
 *
 * - 한 줄 입력은 `TextField`.
 * - 서식(굵게·링크 등)이 필요한 편집은 리치 텍스트 에디터를 따로 쓴다.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `size` | `xsmall` · `small` · `medium`(기본) · `large` | 한 줄 높이가 TextField와 같다(28·32·40·48). 모바일 밀도에서 `xsmall`·`small`은 `medium` |
 * | `variant` | `outline`(기본) · `box` · `line` | `box`·`line`은 `[data-dds-density="mobile"]` 안에서만 적용된다 |
 * | `autoResize` | boolean | 입력량에 따라 높이가 늘어난다. `rows`가 최소 줄 수. 기본은 `rows` 높이 고정 + 넘치면 스크롤 |
 * | `resizable` | boolean | 세로 손잡이. 기본 꺼짐(react 0.24.0부터). autoResize와 함께 주면 autoResize가 이긴다 |
 * | `maxRows` | number | 최대 줄 수. autoResize 확장·손잡이 드래그 모두 여기서 멈추고 넘치면 스크롤 |
 * | `startActions` · `endActions` | 노드 | 상자 안 아래쪽 줄의 앞과 끝. 파일 붙이기, 보내기. 주면 `className`·`style`이 바깥 상자로 간다 |
 * | `showCount` | boolean | 글자 수 표시. `maxLength`가 있으면 "현재/최대". 켜면 wrapper가 생긴다 |
 * | `value`·`defaultValue`·`onChange`·`rows`·`maxLength`·`name`·`disabled`·`readOnly` | textarea 표준 | |
 *
 * ## 접근성
 *
 * - `Field.Root` 안에 두면 라벨·설명·오류가 자동 연결된다. 밖에서는 `aria-label`.
 * - 필수 입력은 `Field.Root required`로 표시한다. 라벨에 `*`가 붙고 textarea에 `required`가 전달된다.
 * - 오류는 `Field.ErrorMessage`를 렌더하면 켜진다.
 * - `endActions`에 버튼을 두어도 Enter는 줄을 바꾼다. Enter로 보내려면 `onKeyDown`에서 처리하고, 한글 조합 중(`event.nativeEvent.isComposing`)에는 보내지 않는다.
 * - `showCount`의 글자 수는 보조 정보다. 제한 안내는 `Field.Description`에도 적는다.
 */
import { Button } from "@dg-design/react/button";
import { Field } from "@dg-design/react/field";
import { PlusIcon } from "@dg-design/react/icon";
import { TextArea } from "@dg-design/react/text-area";
import * as React from "react";

/** 글자 수 제한 + 오류 (controlled) */
export function WithCountAndError() {
  const [note, setNote] = React.useState("");
  return (
    <Field.Root>
      <Field.Label>메모</Field.Label>
      <TextArea
        name="note"
        rows={4}
        maxLength={200}
        showCount
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <Field.Description>최대 200자까지 입력할 수 있습니다.</Field.Description>
      {note.trim() === "" ? <Field.ErrorMessage>메모를 입력해 주세요.</Field.ErrorMessage> : null}
    </Field.Root>
  );
}

/** 입력량에 따라 높이가 늘어나는 uncontrolled 입력 */
export function AutoResize() {
  return (
    <Field.Root>
      <Field.Label>댓글</Field.Label>
      <TextArea autoResize rows={2} maxRows={6} placeholder="댓글을 남겨 보세요" />
    </Field.Root>
  );
}

/** 답장 칸 — 한 줄에서 시작해 다섯 줄까지 늘어난다. 버튼은 상자 안에 있다 */
export function ReplyBox({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = React.useState("");
  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };
  return (
    <TextArea
      aria-label="답장"
      placeholder="답장을 적어 주세요"
      autoResize
      rows={1}
      maxRows={5}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
        e.preventDefault();
        send();
      }}
      startActions={
        <Button size="small" variant="ghost" intent="neutral" iconOnly aria-label="파일 붙이기">
          <PlusIcon />
        </Button>
      }
      endActions={
        <Button size="small" disabled={!text.trim()} onClick={send}>
          보내기
        </Button>
      }
    />
  );
}

/**
 * 모바일 밀도 — box·line은 mobile 스코프 안에서만 적용.
 * 여기서는 한 화면에 보이려고 div에 붙였다. 앱에서는 `<html>`에만 붙인다(오버레이는 body에 그려져 하위 밀도를 못 받는다).
 */
export function MobileVariants() {
  return (
    <div
      data-dds-density="mobile"
      style={{ display: "flex", flexDirection: "column", gap: "var(--dds-space-field-gap)" }}
    >
      <Field.Root>
        <Field.Label>상세 내용</Field.Label>
        <TextArea variant="box" rows={3} />
      </Field.Root>
      <Field.Root>
        <Field.Label>비고</Field.Label>
        <TextArea variant="line" rows={2} />
      </Field.Root>
    </div>
  );
}
