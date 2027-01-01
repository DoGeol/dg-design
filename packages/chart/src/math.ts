/** 눈금, 글자 폭 어림, 숫자 표기. React를 쓰지 않는다. */

/** 0을 늘 담고 min~max를 덮는 깔끔한 눈금(1·2·2.5·5 × 10ⁿ 간격). 값이 모두 0이면 [0, 1]. */
export function niceTicks(min: number, max: number): number[] {
  const [low, high] = [Math.min(0, min), Math.max(0, max)];
  if (high === low) return [0, 1];
  const raw = (high - low) / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5].find((unit) => unit * power >= raw) ?? 10) * power;
  const [first, last] = [Math.floor(low / step + 1e-9), Math.ceil(high / step - 1e-9)];
  // 0.1 × 3 같은 소수의 꼬리를 지운다.
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toPrecision(12)));
}

/**
 * 12px 글자의 어림 폭. 한글·한자는 넓고 나머지는 좁다.
 * shortcut: 실제로 재지 않는다. 글꼴이 유난히 넓어 축 글자가 잘린다는 말이 나오면 canvas로 잰다.
 */
export const textWidth = (text: string) => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 0x2e80 ? 12 : 7), 0);

/** 폭을 넘는 글을 줄인다. 온 글은 값 풍선과 표에 있다. */
export function fit(text: string, width: number): string {
  if (textWidth(text) <= width) return text;
  let kept = "";
  for (const char of text) {
    if (textWidth(kept + char) > width - 12) break;
    kept += char;
  }
  return `${kept.trimEnd()}…`;
}

const plain = new Intl.NumberFormat("ko-KR");
const compact = new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 2 });

export const formatNumber = (value: number) => plain.format(value);
/** 축의 눈금. 1만부터 줄여 쓴다(2.5만, 1.25억). 간격이 2.5 × 10ⁿ일 수 있어 두 자리까지 적는다. */
export const formatShort = (value: number) => (Math.abs(value) < 10_000 ? plain : compact).format(value);

/** 1%가 안 되는 값은 0%로 보이지 않게 한 자리를 더 쓴다. */
export function formatPercent(part: number, whole: number): string {
  const ratio = whole > 0 ? part / whole : 0;
  return `${plain.format(Number((ratio * 100).toFixed(ratio > 0 && ratio < 0.01 ? 1 : 0)))}%`;
}

/** 0 이하는 -1, 나머지는 최댓값에 견준 네 단계(0~3). */
export const heatLevel = (value: number, max: number) => (value > 0 && max > 0 ? Math.min(3, Math.ceil((value / max) * 4) - 1) : -1);
