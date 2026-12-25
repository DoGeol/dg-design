import { MAIN, XML, book, worksheet } from "./base";
import { THEME_XML } from "./theme";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const fill = (color: string) =>
  `<fill><patternFill patternType="solid"><fgColor ${color}/><bgColor indexed="64"/></patternFill></fill>`;

/** 칸 A1부터 아래로 하나씩. 서식 번호는 행 번호와 같다. */
export const FILL_COLORS = [
  ...range(12).map((i) => `theme="${i}"`),
  `theme="4" tint="0.39997558519241921"`,
  `theme="4" tint="-0.249977111117893"`,
  `theme="0" tint="-0.14999847407452621"`,
  `theme="1" tint="0.499984740745262"`,
  `indexed="10"`,
  `indexed="22"`,
  `rgb="FF00B050"`,
  // 알파가 0이어도 Excel은 불투명하게 그린다.
  `rgb="00C00000"`,
];

const styles = (extra: string) =>
  `${XML}<styleSheet ${MAIN}><fonts count="3"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font><font><sz val="11"/><color theme="5"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font><font><sz val="11"/><color auto="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font></fonts><fills count="${FILL_COLORS.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${FILL_COLORS.map(fill).join("")}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${FILL_COLORS.length + 1}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${FILL_COLORS.map((_, i) => `<xf numFmtId="0" fontId="${i % 3}" fillId="${i + 2}" borderId="0" xfId="0" applyFont="1" applyFill="1"/>`).join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>${extra}</styleSheet>`;

const sheet = worksheet(
  `<sheetData>${FILL_COLORS.map((_, i) => `<row r="${i + 1}"><c r="A${i + 1}" s="${i + 1}"><v>${i}</v></c></row>`).join("")}</sheetData>`,
);

/** 견본 7. 테마 색 열둘, tint, 색 번호, rgb. 색 번호는 기본 표다(10은 FF0000, 22는 C0C0C0). */
export const colors = book({ sheets: [["색", sheet]], theme: THEME_XML, styles: styles("") });

/** 견본 7의 둘째. 같은 칸에 색 번호 표만 바꿨다: n번 색은 `0000` + n의 두 자리 16진수(10은 00000A, 22는 000016). */
export const indexedColors = book({
  sheets: [["색", sheet]],
  theme: THEME_XML,
  styles: styles(
    `<colors><indexedColors>${range(64)
      .map((i) => `<rgbColor rgb="000000${i.toString(16).padStart(2, "0").toUpperCase()}"/>`)
      .join("")}</indexedColors></colors>`,
  ),
});
