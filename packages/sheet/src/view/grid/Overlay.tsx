import type { RefObject } from "react";
import type { Range, Selection } from "../../model/types";
import { spanPx } from "../layout/axis";
import type { Axis } from "../layout/types";
import type { Box } from "./types";

export const boxOf = (rows: Axis, cols: Axis, { r1, c1, r2, c2 }: Range): Box => ({
  left: cols.offsets[c1]!,
  top: rows.offsets[r1]!,
  width: spanPx(cols, c1, c2),
  height: spanPx(rows, r1, r2),
});

interface OverlayProps {
  range: Box;
  whole: Selection["whole"];
  active: Box;
  guide: RefObject<HTMLDivElement | null>;
  isEditing: boolean;
}

/** 칸 위에 겹친 선택 표시. 칸을 다시 칠하지 않아 열 전체를 골라도 요소 하나다. */
export function Overlay({ range, whole, active, guide, isEditing }: OverlayProps) {
  const { left, top, width, height } = range;
  // 줄 전체는 끝이 화면 밖에 있다. 손잡이가 그 줄을 따라 미끄러져 보이는 곳에 머물게 길을 깐다.
  const track = { left, top, width: whole === "rows" ? width : 0, height: whole === "columns" ? height : 0 };
  const endTrack = { ...track, left: left + width - track.width, top: top + height - track.height };
  return (
    <div className="sheet-overlay" aria-hidden>
      <div className="sheet-range" style={{ ...range }} />
      <div className="sheet-active" style={{ ...active }} />
      {/* 고치는 동안에는 입력 칸을 가린다. 마우스를 쓸 때는 CSS가 숨긴다. 떼어 내면 그 위를 누른 이벤트를 React가 놓친다. */}
      {!isEditing &&
        whole !== "all" &&
        [track, endTrack].map((style, i) => (
          <div key={i} className="sheet-handle-track" style={style}>
            <div className="sheet-handle" />
          </div>
        ))}
      <div ref={guide} className="sheet-guide" hidden />
    </div>
  );
}
