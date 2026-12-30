import * as React from "react";

import { Collapsible } from "../../collapsible/Collapsible";

type ExpandedRowProps = { id: string; open: boolean; span: number; list: boolean; children: React.ReactNode };

/** 펼친 내용. 닫힌 행의 내용은 그리지 않고, 접히는 동안만 남긴다. 처음부터 펼친 행은 움직이지 않는다. */
export function ExpandedRow({ id, open, span, list, children }: ExpandedRowProps): React.ReactElement | null {
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [present, setPresent] = React.useState(open);
  const [shown, setShown] = React.useState(open);
  if (open && !present) setPresent(true);

  React.useEffect(() => {
    if (!open) {
      setShown(false);
      return;
    }
    // Collapsible은 붙은 첫 프레임에 height를 auto로 돌려 높이를 다시 잰다. 그 뒤에 펼쳐야 움직임이 끊기지 않는다.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setShown(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  React.useEffect(() => {
    if (open || shown || !present) return;
    let stale = false;
    // 높이와 투명도가 끝나는 때가 다르다. 둘 다 끝난 뒤에 지운다.
    const running = contentRef.current?.getAnimations?.() ?? [];
    void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
      if (!stale) setPresent(false);
    });
    return () => {
      stale = true;
    };
  }, [open, shown, present]);

  if (!present) return null;
  return (
    <tr id={id} role={list ? "row" : undefined} className="dds-data-table__expanded">
      <td role={list ? "cell" : undefined} colSpan={span}>
        <Collapsible.Root open={shown} className="dds-data-table__expanded-root">
          <Collapsible.Content ref={contentRef} className="dds-data-table__expanded-view">
            <div className="dds-data-table__expanded-content">{children}</div>
          </Collapsible.Content>
        </Collapsible.Root>
      </td>
    </tr>
  );
}
