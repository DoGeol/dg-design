/** 빈 칸은 null, 읽을 수 없으면 undefined. 공백·대문자·`#` 생략·3자리를 받아 `#rrggbb`로 편다. */
export function parseHex(text: string): string | null | undefined {
  const plain = text.trim().toLowerCase();
  if (plain === "") return null;
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(plain)?.[1];
  if (!digits) return undefined;
  return `#${digits.length === 3 ? digits.replace(/./g, "$&$&") : digits}`;
}
