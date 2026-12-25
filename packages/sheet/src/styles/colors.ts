import { type XmlElement, parseXml } from "../xml/decode";

/** 색 번호 0~63의 고정 표. 64·65는 시스템 글자색·배경색이라 표에 없다. */
const INDEXED = (
  "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF " +
  "800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF " +
  "000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 " +
  "3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333"
).split(" ");

/** 번호 순서. 파일 안의 순서(dk1 lt1 dk2 lt2)와 앞 넷이 엇갈린다. */
const THEME_ORDER = "lt1 dk1 lt2 dk2 accent1 accent2 accent3 accent4 accent5 accent6 hlink folHlink".split(" ");

/** `AARRGGBB` → `#RRGGBB`. 알파는 Excel처럼 무시한다. 화면의 인라인 스타일로 가므로 색이 아닌 글자는 null이다. */
function toHex(rgb: string | undefined): string | null {
  const hex = /^(?:[0-9a-f]{2})?([0-9a-f]{6})$/i.exec(rgb ?? "")?.[1];
  return hex ? `#${hex.toUpperCase()}` : null;
}

/** theme1.xml → 번호 순서의 색 열둘. 못 읽는 색은 빈 글자다. */
export function readThemeColors(themeXml: string): string[] {
  // `extraClrSchemeLst`에도 `clrScheme`이 있어 길을 따라 찾는다.
  const scheme = parseXml(themeXml)
    .children.find((item) => item.name === "themeElements")
    ?.children.find((item) => item.name === "clrScheme");
  return THEME_ORDER.map((name) => {
    const color = scheme?.children.find((item) => item.name === name)?.children[0];
    const value = color?.attrs.get("val");
    if (color?.name !== "sysClr") return toHex(value) ?? "";
    return toHex(color.attrs.get("lastClr")) ?? (value === "window" ? "#FFFFFF" : "#000000");
  });
}

/** `<colors><indexedColors>`의 재정의를 고정 표에 덮는다. */
export function readIndexedColors(colors: XmlElement | undefined): string[] {
  const own = colors?.children.find((item) => item.name === "indexedColors")?.children ?? [];
  return INDEXED.map((hex, i) => toHex(own[i]?.attrs.get("rgb")) ?? `#${hex}`);
}

/** HSL의 L만 옮긴다. */
function applyTint(color: string, tint: number): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const from = (max + min) / 2;
  const to = tint < 0 ? from * (1 + tint) : from * (1 - tint) + tint;
  // 색상과 채도를 그대로 두면 채널은 가운데(L)에서 벌어진 만큼이 같은 비율로 줄거나 는다.
  const room = (l: number) => 1 - Math.abs(2 * l - 1);
  const scale = max === min ? 0 : room(to) / room(from);
  return `#${[r, g, b]
    .map((channel) => Math.round((to + (channel - from) * scale) * 255).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** 색 요소(`<color>`, `<fgColor>` 따위) → `#RRGGBB`. 자동이거나 없거나 못 읽으면 null. */
export function resolveColor(color: XmlElement | undefined, theme: readonly string[], indexed: readonly string[]): string | null {
  const attrs = color?.attrs;
  if (!attrs || attrs.get("auto") === "1" || attrs.get("auto") === "true") return null;
  const base = attrs.has("rgb")
    ? toHex(attrs.get("rgb"))
    : attrs.has("theme")
      ? theme[Number(attrs.get("theme"))]
      : indexed[Number(attrs.get("indexed") ?? NaN)];
  if (!base) return null;
  const tint = Number(attrs.get("tint") ?? 0);
  return tint >= -1 && tint <= 1 && tint !== 0 ? applyTint(base, tint) : base;
}
