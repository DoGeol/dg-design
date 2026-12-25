import type { Parts } from "../zip-fixture";

export const XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
export const MAIN = `xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"`;
export const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
export const PKG = "http://schemas.openxmlformats.org/package/2006";
export const SML = "application/vnd.openxmlformats-officedocument.spreadsheetml";

export const worksheet = (inner: string) => `${XML}<worksheet ${MAIN}>${inner}</worksheet>`;

/** `[대상, 내용 종류]`의 목록. 확장자 기본값은 rels와 xml뿐이다. */
export const contentTypes = (parts: [part: string, type: string][], defaults = "") =>
  `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${defaults}${parts
    .map(([part, type]) => `<Override PartName="/${part}" ContentType="${type}"/>`)
    .join("")}</Types>`;

/** `[종류, 대상]`의 목록. Id는 rId1부터 차례로 붙는다. */
export const relationships = (items: [kind: string, target: string, external?: "external"][]) =>
  `${XML}<Relationships xmlns="${PKG}/relationships">${items
    .map(
      ([kind, target, external], i) =>
        `<Relationship Id="rId${i + 1}" Type="${kind.includes("/") ? kind : `${REL}/${kind}`}" Target="${target}"${external ? ` TargetMode="External"` : ""}/>`,
    )
    .join("")}</Relationships>`;

export const PLAIN_STYLES = `${XML}<styleSheet ${MAIN}><fonts count="1"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

interface Book {
  sheets: [name: string, xml: string][];
  styles?: string;
  strings?: string;
  theme?: string;
  /** `<sheets>` 앞에 넣을 XML. */
  before?: string;
}

/** 견본마다 똑같은 껍데기. 견본이 보려는 부분은 견본 파일이 손으로 적는다. */
export function book({ sheets, styles = PLAIN_STYLES, strings, theme, before = "" }: Book): Parts {
  const paths = sheets.map((_, i) => `worksheets/sheet${i + 1}.xml`);
  const extra: [kind: string, path: string, type: string, xml: string][] = [["styles", "styles.xml", `${SML}.styles+xml`, styles]];
  if (strings) extra.push(["sharedStrings", "sharedStrings.xml", `${SML}.sharedStrings+xml`, strings]);
  if (theme) extra.push(["theme", "theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml", theme]);
  return {
    "[Content_Types].xml": contentTypes([
      ["xl/workbook.xml", `${SML}.sheet.main+xml`],
      ...paths.map((path): [string, string] => [`xl/${path}`, `${SML}.worksheet+xml`]),
      ...extra.map(([, path, type]): [string, string] => [`xl/${path}`, type]),
    ]),
    "_rels/.rels": relationships([["officeDocument", "xl/workbook.xml"]]),
    "xl/workbook.xml": `${XML}<workbook ${MAIN} xmlns:r="${REL}">${before}<sheets>${sheets
      .map(([name], i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": relationships([
      ...paths.map((path): [string, string] => ["worksheet", path]),
      ...extra.map(([kind, path]): [string, string] => [kind, path]),
    ]),
    ...Object.fromEntries(sheets.map(([, xml], i) => [`xl/${paths[i]}`, xml])),
    ...Object.fromEntries(extra.map(([, path, , xml]) => [`xl/${path}`, xml])),
  };
}
