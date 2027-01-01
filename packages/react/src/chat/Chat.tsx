import "../internal/sr-only.css";
import "../internal/scroll-fade.css";

import clsx from "clsx";
import * as React from "react";

import { Button } from "../button/Button";
import { ChevronDownIcon } from "../icon/chevron-down-icon";
import { CloseIcon } from "../icon/close-icon";
import { RefreshIcon } from "../icon/refresh-icon";
import { mergeMessages } from "../internal/merge-messages";
import { mergeRefs } from "../internal/merge-refs";
import { Spinner } from "../spinner/Spinner";
import { BUBBLE, MARKER, useChatScroll } from "./use-chat-scroll";

import "./chat.css";

export interface ChatMessages {
  /** 맨 아래로 가는 버튼. */
  toEnd: string;
  /** 위를 읽는 동안 새 글이 왔을 때의 같은 버튼. 100부터 `"99+"`를 받는다. */
  newMessages: (count: number | string) => string;
  /** 내 글 앞에 읽어 주는 이름. */
  me: string;
  writing: string;
  sending: string;
  /** 보내지 못했을 때. 아래에 버튼이 있으면 읽어 주기만 하고, 없으면 그 자리에 보인다. */
  failed: string;
  retry: string;
  delete: string;
}
const DEFAULT_MESSAGES: ChatMessages = {
  toEnd: "맨 아래로",
  newMessages: (count) => `새 메시지 ${count}`,
  me: "나",
  writing: "답장 쓰는 중",
  sending: "보내는 중",
  failed: "보내지 못했습니다",
  retry: "재전송",
  delete: "삭제",
};
const ChatContext = React.createContext(DEFAULT_MESSAGES);

export interface ChatLogProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "aria-label"> {
  /** 누구와의 대화인지. 예: "박서연 님과의 대화". */
  "aria-label": string;
  /**
   * 맨 위 가까이 가면 불린다. 지난 글을 앞에 더하면 읽던 자리가 그대로다. 내용이 상자보다 짧으면 처음부터 불린다.
   * 받아 오는 중이거나 더 없으면 주지 않는다.
   */
  onReachStart?: () => void;
  /** 문구를 바꾼다. 준 항목만 바뀐다. */
  messages?: Partial<ChatMessages>;
}

/**
 * 대화가 쌓이는 스크롤 상자. 맨 아래를 보고 있으면 새 글을 따라가고, 위를 읽는 중이면 그대로 두고 버튼을 띄운다.
 * 높이는 놓인 곳이 정한다. `ref`는 스크롤되는 요소, `className`과 `style`은 바깥 상자로 간다.
 */
export const ChatLog = React.forwardRef<HTMLDivElement, ChatLogProps>(
  ({ onReachStart, messages: custom, className, style, children, onScroll, onWheel, ...props }, ref) => {
    // 매번 새 객체면 글자가 이어질 때마다 모든 말풍선이 다시 그려진다.
    const messages = React.useMemo(() => mergeMessages(DEFAULT_MESSAGES, custom), [custom]);
    const scroll = useChatScroll(onReachStart);
    const setRef = React.useMemo(() => mergeRefs(ref, scroll.logRef), [ref, scroll.logRef]);

    return (
      <ChatContext.Provider value={messages}>
        <div className={clsx("dds-chat", className)} style={style}>
          <div
            role="log"
            tabIndex={0}
            {...props}
            ref={setRef}
            className="dds-chat__log"
            onScroll={(event) => {
              scroll.onScroll();
              onScroll?.(event);
            }}
            onWheel={(event) => {
              scroll.onWheel(event);
              onWheel?.(event);
            }}
          >
            <div ref={scroll.contentRef} className="dds-chat__content">{children}</div>
          </div>
          <div className="dds-chat__jump" data-state={scroll.isAway ? "open" : "closed"}>
            <Button
              size="small"
              variant="outline"
              intent="neutral"
              // 글을 적다가 눌러도 입력의 포커스와 화면 키보드가 그대로다.
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                // 버튼은 곧 사라진다. 키보드로 눌렀으면 포커스를 대화로 옮긴다.
                if (document.activeElement === event.currentTarget) scroll.logRef.current?.focus({ preventScroll: true });
                scroll.scrollToEnd();
              }}
            >
              {scroll.unseen > 0 ? messages.newMessages(scroll.unseen > 99 ? "99+" : scroll.unseen) : messages.toEnd}
              <ChevronDownIcon />
            </Button>
          </div>
        </div>
      </ChatContext.Provider>
    );
  },
);
ChatLog.displayName = "Chat.Log";

export interface ChatMessageProps extends React.HTMLAttributes<HTMLDivElement> {
  /** `start`(기본)는 상대, `end`는 나. */
  side?: "start" | "end";
  /** 상대의 얼굴. `Avatar`를 준다. */
  avatar?: React.ReactNode;
  /** 보낸 사람. 말풍선 위에 보인다. */
  name?: React.ReactNode;
}

/** 한 사람이 이어 보낸 말풍선의 묶음. */
export const ChatMessage = React.forwardRef<HTMLDivElement, ChatMessageProps>(
  ({ side = "start", avatar, name, className, children, ...props }, ref) => {
    const messages = React.useContext(ChatContext);
    return (
      <div ref={ref} {...props} data-side={side} className={clsx("dds-chat__message", className)}>
        {avatar ? <div className="dds-chat__avatar">{avatar}</div> : null}
        <div className="dds-chat__bubbles">
          {name ? <span className="dds-chat__name">{name}</span> : side === "end" ? <span className="dds-sr-only">{messages.me}</span> : null}
          {children}
        </div>
      </div>
    );
  },
);
ChatMessage.displayName = "Chat.Message";

export interface ChatBubbleProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 보낸 시각. 이어 보낸 글이면 마지막 말풍선에만 준다. */
  time?: React.ReactNode;
  /**
   * - `writing`: 답을 쓰는 중. 내용이 아직 없으면 "답장 쓰는 중"을 보인다. 화면 낭독기는 끝난 뒤에 읽는다.
   * - `sending`: 시각의 자리에 도는 표시를 둔다.
   * - `failed`: 말풍선을 옅게 하고 아래에 "재전송"과 "삭제"를 작게 둔다.
   */
  status?: "writing" | "sending" | "failed";
  /** 보내지 못한 글의 "재전송"을 누르면 불린다. 주지 않으면 버튼이 없다. */
  onRetry?: () => void;
  /** 보내지 못한 글의 "삭제"를 누르면 불린다. 주지 않으면 버튼이 없다. */
  onDelete?: () => void;
}

/** 누르면 버튼이 사라진다. 키보드로 누른 사람이 자리를 잃지 않게 대화로 포커스를 옮긴 뒤 부른다. */
const leaveThen = (run: () => void) => (event: React.MouseEvent<HTMLElement>) => {
  event.currentTarget.closest<HTMLElement>('[role="log"]')?.focus({ preventScroll: true });
  run();
};

export const ChatBubble = React.forwardRef<HTMLDivElement, ChatBubbleProps>(
  ({ time, status, onRetry, onDelete, className, children, ...props }, ref) => {
    const messages = React.useContext(ChatContext);
    return (
      <>
        <div className="dds-chat__row" data-status={status}>
          <div ref={ref} aria-busy={status === "writing" || undefined} {...props} className={clsx(BUBBLE, className)}>
            {status === "writing" && !children ? <span className="dds-chat__writing">{messages.writing}</span> : children}
          </div>
          {/* 도는 표시와 시각이 한 자리를 나눠 쓴다. 다 보내도 말풍선이 밀리지 않는다. */}
          {status === "sending" ? (
            <span className="dds-chat__time">
              <Spinner size="xsmall" />
              <span className="dds-sr-only">{messages.sending}</span>
            </span>
          ) : time && !status ? (
            <span className="dds-chat__time">{time}</span>
          ) : null}
        </div>
        {status === "failed" ? (
          <div className="dds-chat__failed">
            <span className={onRetry || onDelete ? "dds-sr-only" : undefined}>{messages.failed}</span>
            {onRetry ? (
              <button type="button" className="dds-chat__action" onClick={leaveThen(onRetry)}>
                <RefreshIcon />
                {messages.retry}
              </button>
            ) : null}
            {onDelete ? (
              <button type="button" className="dds-chat__action dds-chat__action--delete" onClick={leaveThen(onDelete)}>
                <CloseIcon />
                {messages.delete}
              </button>
            ) : null}
          </div>
        ) : null}
      </>
    );
  },
);
ChatBubble.displayName = "Chat.Bubble";

export interface ChatMarkerProps extends React.HTMLAttributes<HTMLDivElement> {
  /** `line`(기본)은 날짜, `plain`은 "담당자가 바뀌었습니다" 같은 안내, `new`는 "여기부터 새 메시지". */
  variant?: "line" | "plain" | "new";
}

/** 말풍선 사이의 한 줄. */
export const ChatMarker = React.forwardRef<HTMLDivElement, ChatMarkerProps>(({ variant = "line", className, ...props }, ref) => (
  <div ref={ref} {...props} className={clsx(MARKER, `dds-chat__marker--variant_${variant}`, className)} />
));
ChatMarker.displayName = "Chat.Marker";

export const Chat = {
  Log: ChatLog,
  Message: ChatMessage,
  Bubble: ChatBubble,
  Marker: ChatMarker,
};
