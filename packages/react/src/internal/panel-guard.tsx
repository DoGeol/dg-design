import type * as React from "react";
import { flushSync } from "react-dom";

import { FOCUS_GUARD, GUARD_STYLE } from "./focus-guards";
import { getTabbables } from "./overlay-tab";

/**
 * 뒤를 막지 않는 패널(Popover)의 앞뒤에 두는 보이지 않는 초점 칸. Tab은 `leavePanelOnTab`이 먼저 받지만,
 * Safari의 기본 설정은 Tab에서 버튼과 링크를 건너뛰어 그 뒤에 버튼이 남아 있으면 마지막 자리인 줄 모른다.
 * 그때 초점이 여기로 온다. 모달의 칸은 안에서 돌리고(focus-guards) 이 칸은 닫고 트리거로 내보낸다.
 */
export function PanelGuard({ side, content, trigger, close }: {
  side: "start" | "end";
  content: HTMLElement | null;
  trigger: HTMLElement | null;
  /** 없으면 열어 둔 채 초점만 내보낸다. */
  close?: () => void;
}): React.ReactElement {
  return (
    <span
      {...{ [FOCUS_GUARD]: "" }}
      // aria-hidden을 붙이면 "가려진 초점 요소"로 접근성 검사에 걸린다. 모달의 칸은 모달이 열려 있어 예외다. 비어 있어 읽을 것도 없다.
      tabIndex={0}
      style={GUARD_STYLE}
      onFocus={(event) => {
        // 안에서 초점이 옮겨 갔다고 앱의 바깥 onFocus에 알리지 않는다.
        event.stopPropagation();
        if (content?.contains(event.relatedTarget)) {
          if (close) flushSync(close);
          trigger?.focus();
          return;
        }
        // 페이지나 주소창에서 들어왔다. 가까운 끝에서 시작한다.
        (getTabbables(content ?? document.body).at(side === "start" ? 0 : -1) ?? content)?.focus();
      }}
    />
  );
}
