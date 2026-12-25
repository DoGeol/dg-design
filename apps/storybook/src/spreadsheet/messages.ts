import type { CommandErrorCode, DroppedItem, DroppedKind, ReadErrorCode, WriteErrorCode } from "@dg-design/sheet";

/** 패키지는 코드만 준다. 보일 문구는 앱이 정한다. */
export const READ_PROBLEMS: Record<ReadErrorCode, string> = {
  "not-xlsx": "xlsx 파일이 아닙니다. Excel에서 xlsx로 저장한 파일을 골라 주세요.",
  encrypted: "암호가 걸린 파일입니다. 암호를 풀고 다시 저장한 파일을 골라 주세요.",
  corrupt: "파일이 손상되어 열 수 없습니다.",
  "too-large": "파일이 너무 커서 열 수 없습니다. 필요한 부분만 나눠 담은 파일을 골라 주세요.",
  "unsupported-format": "지원하지 않는 형식의 xlsx입니다. Excel에서 'Excel 통합 문서'로 다시 저장해 주세요.",
  "unsupported-browser": "이 브라우저에서는 파일을 열 수 없습니다. 최신 버전으로 올려 주세요.",
};

export const WRITE_PROBLEMS: Record<WriteErrorCode, string> = {
  "invalid-document": "문서에 xlsx로 쓸 수 없는 내용이 있어 받지 못했습니다.",
  "unsupported-browser": "이 브라우저에서는 파일을 받을 수 없습니다. 최신 버전으로 올려 주세요.",
};

export const COMMAND_PROBLEMS: Record<CommandErrorCode, string> = {
  "merge-conflict": "병합된 칸에 걸쳐 있어 할 수 없습니다.",
  "last-sheet": "마지막 시트는 지울 수 없습니다.",
  "invalid-sheet-name": "쓸 수 없는 시트 이름입니다.",
  "duplicate-sheet-name": "같은 이름의 시트가 있습니다.",
  "out-of-range": "표에서 벗어난 자리이거나 쓸 수 없는 크기입니다. 행이나 열을 모두 지울 수도 없습니다.",
  "limit-exceeded": "표의 크기 한계를 넘어 할 수 없습니다.",
  "text-too-long": "한 칸에는 32,767자까지 넣을 수 있습니다.",
};

export const CLIPBOARD_PROBLEM = "브라우저가 클립보드를 막았습니다. 표에서 Ctrl(⌘)+C와 Ctrl(⌘)+V를 써 주세요.";

const DROPPED: Record<DroppedKind, string> = {
  formula: "수식(결과 값으로 바뀝니다)",
  "formula-without-value": "결과가 저장되지 않은 수식(빈칸이 됩니다)",
  chart: "차트",
  image: "그림",
  shape: "도형",
  "chart-sheet": "차트 시트",
  "conditional-format": "조건부 서식",
  "data-validation": "데이터 유효성 검사",
  hyperlink: "하이퍼링크",
  comment: "메모",
  table: "표 서식",
  pivot: "피벗 테이블",
  "defined-name": "이름 정의",
  "frozen-pane": "틀 고정",
  "auto-filter": "자동 필터",
  macro: "매크로",
  "hidden-sheet": "시트 숨김(펼친 채로 받습니다)",
  "hidden-rows": "행 숨김(펼친 채로 받습니다)",
  "hidden-columns": "열 숨김(펼친 채로 받습니다)",
  grouping: "행·열 묶음",
  protection: "시트 보호",
  theme: "테마의 그림",
  other: "그 밖의 내용",
};

export const droppedText = ({ kind, count, name }: DroppedItem) => `${DROPPED[kind]}${name ? ` ${name}` : ""} ${count}개`;
