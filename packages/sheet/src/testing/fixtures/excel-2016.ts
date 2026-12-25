import type { Parts } from "../zip-fixture";
import { MAIN, PKG, REL, SML, XML, contentTypes, relationships } from "./base";
import { THEME_XML } from "./theme";

const MC = `xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"`;
const X14AC = `xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac"`;
const XR = `xmlns:xr="http://schemas.microsoft.com/office/spreadsheetml/2014/revision" xmlns:xr2="http://schemas.microsoft.com/office/spreadsheetml/2015/revision2" xmlns:xr3="http://schemas.microsoft.com/office/spreadsheetml/2016/revision3"`;

/** 서식 번호: 0 기본 · 1 yyyy-mm-dd · 2 0.00% · 3 굵은 흰 글자 + 파란 바탕, 가운데, 줄바꿈 · 4 #,##0 · 5 해석하지 않는 형식. */
const styles = `${XML}<styleSheet ${MAIN} ${MC} mc:Ignorable="x14ac x16r2 xr" ${X14AC} xmlns:x16r2="http://schemas.microsoft.com/office/spreadsheetml/2015/02/main" xmlns:xr="http://schemas.microsoft.com/office/spreadsheetml/2014/revision"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="[&gt;=1000]#\\ ?/?;[Red]&quot;작음&quot;"/></numFmts><fonts count="2" x14ac:knownFonts="1"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font><font><b/><i/><strike/><u/><sz val="14"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1550A9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color indexed="64"/></left><right style="medium"><color rgb="FFFF0000"/></right><top style="double"><color auto="1"/></top><bottom style="dashed"><color theme="4"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/><extLst><ext uri="{EB79DEF2-80B8-43e5-95BD-54CBDDF9020C}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"><x14:slicerStyles defaultSlicerStyle="SlicerStyleLight1"/></ext></extLst></styleSheet>`;

const sheet = `${XML}<worksheet ${MAIN} xmlns:r="${REL}" ${MC} mc:Ignorable="x14ac xr xr2 xr3" ${X14AC} ${XR} xr:uid="{00000000-0001-0000-0000-000000000000}"><dimension ref="A1:H3"/><sheetViews><sheetView tabSelected="1" workbookViewId="0"><selection activeCell="B2" sqref="B2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15" x14ac:dyDescent="0.25"/><cols><col min="1" max="1" width="15.7109375" customWidth="1"/><col min="3" max="4" width="10.42578125" bestFit="1" customWidth="1"/></cols><sheetData><row r="1" spans="1:8" ht="30" customHeight="1" x14ac:dyDescent="0.25"><c r="A1" s="3" t="s"><v>0</v></c><c r="B1" s="3" t="s"><v>1</v></c><c r="H1" s="3"/></row><row r="2" spans="1:8" x14ac:dyDescent="0.25"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>1234.5</v></c><c r="C2" s="1"><v>46380</v></c><c r="D2" s="2"><v>0.125</v></c><c r="E2" t="b"><v>1</v></c><c r="F2" t="e"><v>#N/A</v></c><c r="G2" s="4"><v>-9876543</v></c><c r="H2" s="5"><v>0.1</v></c></row><row r="3" spans="1:8" x14ac:dyDescent="0.25"><c r="A3" t="s"><v>0</v></c><c r="B3"><v>1.0000000000000001E-7</v></c><c r="C3" s="1"><v>46380.75</v></c><c r="E3" t="b"><v>0</v></c></row></sheetData><phoneticPr fontId="1" type="noConversion"/><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;

/** 견본 1. Excel 2016이 쓰는 꼴의 머리. 46380은 2026-12-24다. 빠지는 것은 없다. */
export const excel2016: Parts = {
  "[Content_Types].xml": contentTypes([
    ["xl/workbook.xml", `${SML}.sheet.main+xml`],
    ["xl/worksheets/sheet1.xml", `${SML}.worksheet+xml`],
    ["xl/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml"],
    ["xl/styles.xml", `${SML}.styles+xml`],
    ["xl/sharedStrings.xml", `${SML}.sharedStrings+xml`],
    ["docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml"],
    ["docProps/app.xml", "application/vnd.openxmlformats-officedocument.extended-properties+xml"],
  ]),
  "_rels/.rels": relationships([
    ["officeDocument", "xl/workbook.xml"],
    [`${PKG}/relationships/metadata/core-properties`, "docProps/core.xml"],
    ["extended-properties", "docProps/app.xml"],
  ]),
  "xl/workbook.xml": `${XML}<workbook ${MAIN} xmlns:r="${REL}" ${MC} mc:Ignorable="x15 xr xr6 xr10 xr2" xmlns:x15="http://schemas.microsoft.com/office/spreadsheetml/2010/11/main" xmlns:xr="http://schemas.microsoft.com/office/spreadsheetml/2014/revision" xmlns:xr6="http://schemas.microsoft.com/office/spreadsheetml/2016/revision6" xmlns:xr10="http://schemas.microsoft.com/office/spreadsheetml/2016/revision10" xmlns:xr2="http://schemas.microsoft.com/office/spreadsheetml/2015/revision2"><fileVersion appName="xl" lastEdited="7" lowestEdited="7" rupBuild="22228"/><workbookPr defaultThemeVersion="166925"/><mc:AlternateContent><mc:Choice Requires="x15"><x15ac:absPath url="C:\\sample\\" xmlns:x15ac="http://schemas.microsoft.com/office/spreadsheetml/2010/11/ac"/></mc:Choice></mc:AlternateContent><xr:revisionPtr revIDLastSave="0" documentId="8_{00000000-0000-0000-0000-000000000000}" xr6:coauthVersionLast="47" xr6:coauthVersionMax="47" xr10:uidLastSave="{00000000-0000-0000-0000-000000000000}"/><bookViews><workbookView xWindow="-120" yWindow="-120" windowWidth="29040" windowHeight="15840" xr2:uid="{00000000-000D-0000-FFFF-FFFF00000000}"/></bookViews><sheets><sheet name="매출 &amp; 비용" sheetId="3" r:id="rId1"/></sheets><calcPr calcId="191029"/></workbook>`,
  "xl/_rels/workbook.xml.rels": relationships([
    ["worksheet", "worksheets/sheet1.xml"],
    ["theme", "theme/theme1.xml"],
    ["styles", "styles.xml"],
    ["sharedStrings", "sharedStrings.xml"],
  ]),
  "xl/worksheets/sheet1.xml": sheet,
  "xl/theme/theme1.xml": THEME_XML,
  "xl/styles.xml": styles,
  "xl/sharedStrings.xml": `${XML}<sst ${MAIN} count="4" uniqueCount="3"><si><t>이름</t><phoneticPr fontId="1" type="noConversion"/></si><si><t>금액</t></si><si><t>사과</t></si></sst>`,
  "docProps/core.xml": `${XML}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>sample</dc:creator></cp:coreProperties>`,
  "docProps/app.xml": `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>`,
};
