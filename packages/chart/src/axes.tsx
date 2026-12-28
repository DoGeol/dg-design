import { textWidth } from "./math";

/** 가로 눈금선과 왼쪽 숫자. */
export const YAxis = ({ ticks, y, x0, x1, format }: { ticks: readonly number[]; y: (value: number) => number; x0: number; x1: number; format: (value: number) => string }) => (
  <g>
    {ticks.map((tick) => (
      <g key={tick}>
        <line className="dds-chart__grid" data-zero={(tick === 0 && ticks[0]! < 0) || undefined} x1={x0} x2={x1} y1={y(tick)} y2={y(tick)} />
        <text className="dds-chart__axis" x={x0 - 8} y={y(tick)} dy="0.32em" textAnchor="end">{format(tick)}</text>
      </g>
    ))}
  </g>
);

/** 겹치지 않게 건너뛰며 적는다. 가장 최근 값이 끝에 오므로 끝에서부터 센다. */
export function XLabels({ labels, x, y, edges }: { labels: readonly string[]; x: (index: number) => number; y: number; edges?: boolean }) {
  const last = labels.length - 1;
  const band = last > 0 ? x(1) - x(0) : Infinity;
  const widest = Math.max(...labels.map(textWidth));
  // 끝 라벨은 안쪽으로 밀려 있어 앞 라벨과 반 칸 더 가깝다.
  const step = Math.max(1, Math.ceil((widest * (edges ? 1.5 : 1) + 12) / band));
  return (
    <g>
      {labels.map((label, index) => {
        if ((last - index) % step) return null;
        // 선 차트는 첫 점과 끝 점이 그림의 가장자리라 가운데로 맞추면 글자가 밖으로 나간다.
        const anchor = !edges || last === 0 ? "middle" : index === 0 ? "start" : index === last ? "end" : "middle";
        return <text key={index} className="dds-chart__axis" x={x(index)} y={y} textAnchor={anchor}>{label}</text>;
      })}
    </g>
  );
}

export const axisWidth = (ticks: readonly number[], format: (value: number) => string) => Math.max(...ticks.map((tick) => textWidth(format(tick)))) + 12;
