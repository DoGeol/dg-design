/** 수를 한글로 읽는다. 단위 이름(원, 명)은 붙이지 않는다. */

const DIGITS = "영일이삼사오육칠팔구";
/** 만(10⁴)부터 극(10⁴⁸)까지 네 자리마다 하나. */
const UNITS = "만억조경해자양구간정재극";

const ONES = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉"];
const TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"];
const DAYS = ["", "하루", "이틀", "사흘", "나흘", "닷새", "엿새", "이레", "여드레", "아흐레"];

/** 부호와 네 자리씩 끊은 정수(만 단위 이름을 붙인 큰 쪽부터), 소수 자리. */
function parse(n: number | bigint) {
  if (typeof n === "number" && Math.abs(n) > Number.MAX_SAFE_INTEGER) throw new RangeError(`안전한 정수를 넘는 수는 bigint로 넘긴다: ${n}`);
  let text = String(n < 0 ? -n : n);
  // 아주 작은 소수는 "1e-7"로 나온다
  const [mantissa = "", exponent] = text.split("e-");
  if (exponent) text = `0.${"0".repeat(Number(exponent) - 1)}${mantissa.replace(".", "")}`;
  if (!/^\d+(\.\d+)?$/.test(text)) throw new RangeError(`읽을 수 없는 수: ${n}`);

  const [whole = "", decimals = ""] = text.split(".");
  if (whole.length > 4 * (UNITS.length + 1)) throw new RangeError(`읽을 단위가 없는 큰 수: ${n}`);
  const groups = whole
    .replace(/\B(?=(\d{4})+$)/g, " ")
    .split(" ")
    .map((digits, index, all) => ({ value: Number(digits), unit: UNITS[all.length - index - 2] ?? "" }));
  return { minus: n < 0, groups, decimals };
}

/** `formal`이면 금액 서류처럼 일을 모두 적고 붙여 쓴다. */
function spell(n: number | bigint, formal = false): string {
  const { minus, groups, decimals } = parse(n);
  const whole = groups
    .filter(({ value }) => value)
    .map(({ value, unit }, index) => {
      // 맨 앞의 만만 일을 뺀다. 일억, 일조는 그대로고 "일억 일만"도 그대로다
      if (value === 1 && unit === "만" && index === 0 && !formal) return unit;
      const digits = [...String(value).padStart(4, "0")].map((digit, place) => {
        if (digit === "0") return "";
        const name = digit === "1" && place < 3 && !formal ? "" : DIGITS[Number(digit)];
        return name + ["천", "백", "십", ""][place]!;
      });
      return digits.join("") + unit;
    })
    .join(formal ? "" : " ");
  const fraction = decimals && ` 점 ${[...decimals].map((digit) => DIGITS[Number(digit)]).join("")}`;
  return `${minus ? "마이너스 " : ""}${whole || "영"}${fraction}`;
}

/** 수를 한글로 읽고 만 단위로 띄어 쓴다. `readNumber(12345)` → `만 이천삼백사십오` */
export const readNumber = (n: number | bigint): string => spell(n);

/** 금액 서류에 적는 꼴. 고쳐 쓰지 못하게 일을 모두 적고 붙여 쓴다. `readAmount(1765000)` → `일백칠십육만오천` */
export const readAmount = (n: number | bigint): string => spell(n, true);

/** 숫자에 만, 억만 한글로 섞는다. `mixNumber(12345678)` → `1234만 5678` */
export function mixNumber(n: number | bigint): string {
  const { minus, groups, decimals } = parse(n);
  const last = groups.length - 1;
  const parts = groups.flatMap(({ value, unit }, index) => {
    const fraction = index === last && decimals ? `.${decimals}` : "";
    return value || fraction ? [value + fraction + unit] : [];
  });
  return `${minus ? "-" : ""}${parts.join(" ") || "0"}`;
}

/** 순우리말로 센 수를 백 단위 윗부분, 열 자리, 낱자리로 나눈다. 백부터는 우리말이 없어 한자어로 읽는다. */
function count(n: number, least: number) {
  if (!Number.isSafeInteger(n) || n < least) throw new RangeError(`${least} 이상의 정수가 아니다: ${n}`);
  const hundreds = n - (n % 100);
  const head = hundreds ? spell(hundreds) + (hundreds % 10000 || n === hundreds ? "" : " ") : "";
  return { head, ten: Math.floor((n % 100) / 10), one: n % 10 };
}

/**
 * 개수를 읽는다. 단위를 주면 그 앞에 오는 꼴로 바꿔 띄어 쓴다.
 * `readCount(3)` → `셋`, `readCount(3, "개")` → `세 개`, `readCount(3, "")` → `세`
 */
export function readCount(n: number, unit?: string): string {
  const { head, ten, one } = count(n, 0);
  if (n === 0) return `영 ${unit ?? ""}`.trim();
  if (unit === undefined) return head + TENS[ten] + ONES[one];
  if (n === 1 && unit === "번째") return "첫 번째";
  const tens = ten === 2 && !one ? "스무" : TENS[ten]!;
  return `${head}${tens}${["", "한", "두", "세", "네"][one] ?? ONES[one]} ${unit}`.trim();
}

/** 차례를 읽는다. `readOrder(1)` → `첫째`, `readOrder(12)` → `열두째` */
export function readOrder(n: number): string {
  const { head, ten, one } = count(n, 1);
  if (n === 1) return "첫째";
  // 표준어 규정 제6항: 열이 넘는 차례는 "둘째"가 아니라 "두째"다
  const ones = one === 1 ? "한" : one === 2 && n > 2 ? "두" : ONES[one];
  return `${head}${ten === 2 && !one ? "스무" : TENS[ten]}${ones}째`;
}

/** 날수를 읽는다. 우리말 이름은 스무아흐레까지고 30일부터는 `삼십 일`처럼 읽는다. */
export function readDays(n: number): string {
  const { ten, one } = count(n, 0);
  if (n === 0 || n > 29) return `${spell(n)} 일`;
  if (!one) return ten === 1 ? "열흘" : "스무날";
  return ["", "열", "스무"][ten]! + DAYS[one];
}
