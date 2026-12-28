import "./chart.css";

import * as React from "react";

import type { ChartBaseProps, ChartCategory, ChartColor, ChartMessages, ChartPalette, ChartRange } from "./types";

const MESSAGES: ChartMessages = {
  showTable: "표로 보기",
  showChart: "차트로 보기",
  hint: "화살표 키로 값을 봅니다.",
  total: "합계",
  share: "비율",
  ofPrevious: (percent) => `앞 단계의 ${percent}`,
  less: "적음",
  more: "많음",
  empty: "보여 줄 값이 없습니다.",
  loading: (name) => `${name}, 불러오는 중입니다`,
  rangeHint: "Shift와 화살표 키로 구간을 고르고 Escape로 풉니다.",
  rangeEnd: "끝을 누르세요",
  range: (start, end) => `${start}부터 ${end}까지 골랐습니다.`,
};

const FrameContext = React.createContext<{ title: string; view: "chart" | "table"; messages: ChartMessages } | null>(null);

/** `undefined`로 넘긴 문구가 기본값을 지우지 않게 한다. */
const mergeMessages = (base: ChartMessages, given: Partial<ChartMessages> = {}): ChartMessages => ({
  ...base,
  ...Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined)),
});

export interface ChartFrameProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title: string;
  description?: React.ReactNode;
  /** 제목 옆, "표로 보기" 앞에 두는 버튼. */
  actions?: React.ReactNode;
  /** 제목의 단계. 기본 3. */
  headingLevel?: 2 | 3 | 4;
  messages?: Partial<ChartMessages>;
}

/** 제목과 "표로 보기" 버튼. 안에 차트 하나를 둔다. 테두리와 배경은 없으니 틀이 필요하면 Card에 넣는다. */
export const ChartFrame = React.forwardRef<HTMLElement, ChartFrameProps>(
  ({ title, description, actions, headingLevel = 3, messages, className, children, ...props }, ref) => {
    const [view, setView] = React.useState<"chart" | "table">("chart");
    const id = React.useId();
    const text = mergeMessages(MESSAGES, messages);
    const Heading = `h${headingLevel}` as "h3";
    return (
      <section ref={ref} aria-labelledby={id} {...props} className={join("dds-chart-frame", className)}>
        <div className="dds-chart-frame__head">
          <div className="dds-chart-frame__titles">
            <Heading id={id} className="dds-chart-frame__title">{title}</Heading>
            {description ? <p className="dds-chart-frame__description">{description}</p> : null}
          </div>
          {actions}
          <button type="button" className="dds-chart-frame__toggle" onClick={() => setView(view === "chart" ? "table" : "chart")}>
            {view === "chart" ? text.showTable : text.showChart}
          </button>
        </div>
        <FrameContext.Provider value={{ title, view, messages: text }}>{children}</FrameContext.Provider>
      </section>
    );
  },
);
ChartFrame.displayName = "ChartFrame";

export const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
export const labelOf = (category: ChartCategory) => (typeof category === "string" ? category : category.label);
export const titleOf = (category: ChartCategory) => (typeof category === "string" ? category : category.title ?? category.label);

/** 차트마다 같은 일: 이름, 보기 방식, 문구를 틀과 prop에서 모은다. */
export function useChart({ label, view, messages }: Pick<ChartBaseProps, "label" | "view" | "messages">) {
  const frame = React.useContext(FrameContext);
  const name = label ?? frame?.title;
  if (!name) warn("[Chart] An accessible name is required. Pass `label` or put the chart in `ChartFrame`.");
  return { name: name ?? "", asTable: (view ?? frame?.view) === "table", text: mergeMessages(frame?.messages ?? MESSAGES, messages) };
}

declare const process: { env: { NODE_ENV?: string } };

/** 번들러는 `process.env.NODE_ENV`만 바꿔 넣는다. 바꾸지 않는 곳에서는 던지므로 잡는다. */
export function warn(message: string) {
  try {
    if (process.env.NODE_ENV !== "production") console.warn(message);
  } catch {}
}

/** 여섯 색(단계는 넷)을 넘으면 색을 돌려 쓰지 않고 회색으로 둔다. 같은 색 둘은 서로 다른 것을 같다고 말한다. */
export function colorOf(index: number, color: ChartColor | undefined, palette: ChartPalette = "categorical"): string {
  const slot = color ?? index + 1;
  const limit = palette === "ordinal" ? 4 : 6;
  if (slot === "neutral") return "var(--dds-chart-neutral)";
  if (slot > limit) {
    warn(`[Chart] The ${palette} palette has ${limit} colors. Group the rest into one item.`);
    return "var(--dds-chart-neutral)";
  }
  return `var(--dds-chart-${palette === "ordinal" ? "step-" : ""}${slot})`;
}

export type Mark = "line" | "dash" | "rect";
export interface LegendItem {
  name: string;
  color: string;
  mark: Mark;
  /** 도넛의 비율처럼 이름 옆에 적는 값. */
  value?: string;
}

export const Key = ({ color, mark }: { color: string; mark: Mark }) => (
  <span aria-hidden="true" className="dds-chart__key" data-mark={mark} style={{ "--_color": color } as React.CSSProperties} />
);

export const Legend = ({ items }: { items: readonly LegendItem[] }) => (
  <ul className="dds-chart__legend">
    {items.map((item, index) => (
      <li key={index}>
        <Key {...item} />
        {item.name}
        {item.value ? <span className="dds-chart__legend-value">{item.value}</span> : null}
      </li>
    ))}
  </ul>
);

export function ValueTable({ name, head, rows, range }: { name: string; head: readonly string[]; rows: readonly (readonly string[])[]; range?: ChartRange | null }) {
  return (
    // 길면 스크롤하므로 키보드로도 닿아야 한다. region으로 두면 틀과 이름이 같은 랜드마크가 둘 생긴다.
    <div className="dds-chart__table" tabIndex={0} role="group" aria-label={name}>
      <table>
        <thead>
          <tr>
            <td />
            {head.map((cell, index) => <th key={index} scope="col">{cell}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([first, ...cells], index) => (
            <tr key={index} data-on={(range && index >= range.start && index <= range.end) || undefined}>
              <th scope="row">{first}</th>
              {cells.map((cell, column) => <td key={column}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
