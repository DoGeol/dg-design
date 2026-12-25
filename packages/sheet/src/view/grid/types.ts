import type { RefObject } from "react";
import type { CellRef, CommandErrorCode, Editor, Fail, Selection, Sheet } from "../../model/types";
import type { Axis } from "../layout/types";

/** px. 머리글을 뺀 표의 왼쪽 위가 0이다. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 표가 세 훅(입력, 포인터, 터치)에 주는 것. 그릴 때마다 지금 값으로 새로 만든다. */
export interface GridContext {
  editor: Editor;
  /** 고른 시트. */
  sheet: Sheet;
  selection: Selection;
  /** 활성 셀의 자리. 병합이면 병합 전체다. */
  activeBox: Box;
  rows: Axis;
  cols: Axis;
  /** 스크롤 영역(`.sheet`). */
  root: RefObject<HTMLDivElement | null>;
  input: RefObject<HTMLTextAreaElement | null>;
  /** 크기를 바꾸는 동안의 안내선(`.sheet-guide`). `hidden`으로 숨어 있다. */
  guide: RefObject<HTMLDivElement | null>;
  /** 머리글의 크기(px). CSS가 정하므로 그린 뒤에 잰 값이다. */
  head: RefObject<{ width: number; height: number }>;
  /** 칸이 보이는 데까지만 스크롤한다. 화면 키보드에 가린 곳은 보이지 않는 곳으로 친다. */
  reveal(cell: CellRef): void;
  onReject?: (failure: Fail<CommandErrorCode>) => void;
}
