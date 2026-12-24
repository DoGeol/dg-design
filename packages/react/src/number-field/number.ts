export interface NumberOptions {
  min?: number;
  max?: number;
  step: number;
  grouping: boolean;
}

// shortcut: 1e-7보다 작은 step은 지수 표기라 자릿수를 못 읽는다. 그런 칸이 생기면 step과 자릿수를 나눠 받는다.
const digitsOf = (step: number) => String(step).split(".")[1]?.length ?? 0;

/** 언어를 고정해 서버와 브라우저의 첫 화면이 같다. */
export function formatNumber(
  value: number | null,
  { step, grouping }: Pick<NumberOptions, "step" | "grouping">,
): string {
  if (value === null) return "";
  const text = value.toLocaleString("en-US", {
    maximumFractionDigits: digitsOf(step),
    useGrouping: grouping,
  });
  // -0.04를 한 자리로 줄이면 "-0"이 된다.
  return text === "-0" ? "0" : text;
}

/** 빈 칸은 null, 숫자로 읽을 수 없으면 undefined. 전각 숫자(１２)·쉼표·공백·유니코드 빼기표는 받는다. */
export function parseNumber(text: string): number | null | undefined {
  // NFKC는 "10²"를 102로 바꾼다. 전각 글자만 반각으로 옮긴다.
  const half = text.replace(/[\uFF01-\uFF5E]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));
  const plain = half.replace(/[\s,]/g, "").replace(/^\u2212/, "-");
  if (plain === "") return null;
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : undefined;
}

/** `step`의 소수 자릿수로 반올림하고 `min`·`max` 안의 가장 가까운 값으로 고친다. */
export function fitNumber(value: number, { min = -Infinity, max = Infinity, step }: NumberOptions): number {
  const digits = digitsOf(step);
  // 이보다 크면 이웃한 수를 구별하지 못해 친 수와 다른 수가 된다(소수는 유효 숫자 15자리까지).
  const limit = digits ? 10 ** (15 - digits) : Number.MAX_SAFE_INTEGER;
  const high = Math.min(max, limit);
  const low = Math.min(high, Math.max(min, -limit));
  // 화면에 쓸 글자를 되읽어 반올림한다. 값과 화면이 늘 같고 toFixed처럼 1.005를 1로 내리지 않는다.
  const round = (n: number) => Number(formatNumber(n, { step, grouping: false }));

  let fitted = round(Math.min(high, Math.max(low, value)));
  // step보다 잘게 준 한계(step 1에 max 10.7)는 반올림하면 넘어간다. 한 칸 안쪽으로 들인다.
  if (fitted < low) fitted = round(fitted + 10 ** -digits);
  if (fitted > high) fitted = round(fitted - 10 ** -digits);
  return fitted;
}
