import type { Parts } from "../zip-fixture";
import { PKG, PLAIN_STYLES, REL, SML, XML, contentTypes } from "./base";

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

/**
 * 견본 9. 다른 도구가 쓰는 꼴. 값은 두 시트가 같다: A1 "이름", B1 1.5, A2 참, B2 -2000, D3 "끝", A4 2026-12-24, B4 같은 날 18:00:30.
 * 4행은 날짜 서식이 없는 `t="d"` 칸이다.
 * - `접두사`: `<x:worksheet>`, 작은따옴표 속성, `true`/`false`.
 * - `자리 없음`: 앞에 BOM, 들여쓰기, 행과 칸에 `r`이 없다. 빈 `<c/>`가 자리를 하나씩 차지한다.
 * 관계 대상은 `/`로 시작하고, 부분 하나는 압축하지 않았고, 하나는 크기를 데이터 뒤에 적었다.
 */
export const otherTool: Parts = {
  "xl/worksheets/first.xml": {
    descriptor: true,
    data: `<?xml version='1.0' encoding='utf-8'?>
<x:worksheet xmlns:x='${NS}'>
  <x:sheetFormatPr defaultRowHeight='15'/>
  <x:cols>
    <x:col min='1' max='1' width='20' customWidth='true'/>
  </x:cols>
  <x:sheetData>
    <x:row r='1' ht='24' customHeight='true' hidden='false'>
      <x:c r='A1' t='inlineStr'><x:is><x:t>이름</x:t></x:is></x:c>
      <x:c r='B1' t='n'>
        <x:v>1.5</x:v>
      </x:c>
    </x:row>
    <x:row r='2'>
      <x:c r='A2' t='b'><x:v>1</x:v></x:c>
      <x:c r='B2'><x:v>-2E3</x:v></x:c>
    </x:row>
    <x:row r='3'>
      <x:c r='D3' t='str'><x:v>끝</x:v></x:c>
    </x:row>
    <x:row r='4'>
      <x:c r='A4' t='d'><x:v>2026-12-24</x:v></x:c>
      <x:c r='B4' t='d'><x:v>2026-12-24T18:00:30Z</x:v></x:c>
    </x:row>
  </x:sheetData>
  <x:mergeCells>
    <x:mergeCell ref='A3:B3'/>
  </x:mergeCells>
</x:worksheet>`,
  },
  "xl/worksheets/second.xml": {
    stored: true,
    data: `\ufeff<?xml version="1.0" encoding="utf-8"?>
<worksheet xmlns="${NS}">
  <!-- 이 주석은 읽지 않는다: <c r="Z9"><v>9</v></c> -->
  <sheetData>
    <row>
      <c t="inlineStr"><is><t>이름</t></is></c>
      <c><v>1.5</v></c>
    </row>
    <row>
      <c t="b"><v>1</v></c>
      <c><v>-2000</v></c>
    </row>
    <row>
      <c/>
      <c/>
      <c/>
      <c t="inlineStr"><is><t><![CDATA[끝]]></t></is></c>
    </row>
    <row>
      <c t="d"><v>2026-12-24T00:00:00</v></c>
      <c t="d"><v>2026-12-24T18:00:30.000</v></c>
    </row>
  </sheetData>
</worksheet>`,
  },
  "xl/workbook.xml": `${XML}<x:workbook xmlns:x="${NS}" xmlns:rel="${REL}">
  <x:workbookPr date1904="false"/>
  <x:sheets>
    <x:sheet name="접두사" sheetId="10" rel:id="first"/>
    <x:sheet name="자리 없음" sheetId="7" rel:id="second"/>
  </x:sheets>
</x:workbook>`,
  "xl/styles.xml": PLAIN_STYLES,
  "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PKG}/relationships">
  <Relationship Target="/xl/styles.xml" Id="styles" Type="${REL}/styles"/>
  <Relationship Target="/xl/worksheets/second.xml" Id="second" Type="${REL}/worksheet"/>
  <Relationship Target="/xl/worksheets/first.xml" Id="first" Type="${REL}/worksheet"/>
</Relationships>`,
  "_rels/.rels": `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Target="/xl/workbook.xml" Id="R1" Type="${REL}/officeDocument"/></Relationships>`,
  "[Content_Types].xml": contentTypes([
    ["xl/workbook.xml", `${SML}.sheet.main+xml`],
    ["xl/worksheets/first.xml", `${SML}.worksheet+xml`],
    ["xl/worksheets/second.xml", `${SML}.worksheet+xml`],
    ["xl/styles.xml", `${SML}.styles+xml`],
  ]),
};
