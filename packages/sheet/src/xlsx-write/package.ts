import { escapeAttr } from "../xml/encode";

export const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
export const MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_NS = "http://schemas.openxmlformats.org/package/2006";
const OFFICE_TYPE = "application/vnd.openxmlformats-officedocument";

const TYPES = {
  worksheet: "spreadsheetml.worksheet",
  styles: "spreadsheetml.styles",
  theme: "theme",
  sharedStrings: "spreadsheetml.sharedStrings",
};

/** workbook.xml이 가리키는 부분. 경로는 `xl/` 아래다. 시트를 맨 앞에 차례대로 두어 시트 번호와 관계 번호가 같다. */
export type WorkbookPart = [kind: keyof typeof TYPES, path: string];

export function contentTypesXml(parts: WorkbookPart[]): string {
  const override = (path: string, type: string) => `<Override PartName="/xl/${path}" ContentType="${OFFICE_TYPE}.${type}+xml"/>`;
  return `${XML_HEAD}<Types xmlns="${PACKAGE_NS}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${override("workbook.xml", "spreadsheetml.sheet.main")}${parts.map(([kind, path]) => override(path, TYPES[kind])).join("")}</Types>`;
}

function relationshipsXml(targets: [kind: string, path: string][]): string {
  const items = targets.map(([kind, path], i) => `<Relationship Id="rId${i + 1}" Type="${REL_NS}/${kind}" Target="${path}"/>`);
  return `${XML_HEAD}<Relationships xmlns="${PACKAGE_NS}/relationships">${items.join("")}</Relationships>`;
}

export const rootRelsXml = (): string => relationshipsXml([["officeDocument", "xl/workbook.xml"]]);
export const workbookRelsXml = (parts: WorkbookPart[]): string => relationshipsXml(parts);

export function workbookXml(sheetNames: string[], date1904: boolean): string {
  const sheets = sheetNames.map((name, i) => `<sheet name="${escapeAttr(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`);
  // date1904를 빠뜨리면 모든 날짜가 4년 밀린다.
  return `${XML_HEAD}<workbook xmlns="${MAIN_NS}" xmlns:r="${REL_NS}">${date1904 ? '<workbookPr date1904="1"/>' : ""}<bookViews><workbookView/></bookViews><sheets>${sheets.join("")}</sheets></workbook>`;
}
