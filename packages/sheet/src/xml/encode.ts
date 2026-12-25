// 고칠 글자: 마크업, 글자 그대로의 `_xHHHH_`, XML에 못 쓰는 글자(제어 문자, 짝 없는 서러게이트, U+FFFE·U+FFFF).
// CR은 쓸 수는 있지만 읽을 때 LF로 바뀌므로 함께 막는다.
const UNSAFE = /[&<>]|_(?=x[0-9A-Fa-f]{4}_)|[\x00-\x08\x0B-\x1F\uFFFE\uFFFF\p{Cs}]/gu;

const ENTITY: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

const replaceUnsafe = (c: string) =>
  ENTITY[c] ?? `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}_`;

/** 요소 안에 넣을 글자 */
export function escapeText(text: string): string {
  return text.replace(UNSAFE, replaceUnsafe);
}

/** 큰따옴표 속성에 넣을 글자. 줄바꿈과 탭은 그대로 적으면 빈칸으로 읽힌다. */
export function escapeAttr(text: string): string {
  return escapeText(text).replace(/["\t\n]/g, (c) => (c === '"' ? "&quot;" : `&#${c.charCodeAt(0)};`));
}

/** `<t>` 요소. 앞뒤 빈칸은 `xml:space`가 있어야 지워지지 않는다. */
export function textElement(text: string): string {
  return `<t${/^\s|\s$/.test(text) ? ' xml:space="preserve"' : ""}>${escapeText(text)}</t>`;
}
