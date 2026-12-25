import type { Parts } from "../zip-fixture";
import { cfbFixture } from "./cfb";
import { MAIN, PKG, PLAIN_STYLES, REL, SML, XML, contentTypes, relationships } from "./base";

const DRAWING = `xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"`;
const OFFICE_DRAWING = "application/vnd.openxmlformats-officedocument.drawing";
const CHART_TYPE = "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";
const png = new Uint8Array(
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
);

const anchor = (row: number, body: string) =>
  `<xdr:twoCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>8</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row + 5}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>${body}<xdr:clientData/></xdr:twoCellAnchor>`;
const frame = (id: number, rel: string) =>
  `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${id}" name="차트 ${id}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${rel}"/></a:graphicData></a:graphic></xdr:graphicFrame>`;
const box = `<a:xfrm><a:off x="0" y="0"/><a:ext cx="100" cy="100"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
const picture = `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="4" name="그림 1"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr>${box}</xdr:spPr></xdr:pic>`;
const shape = `<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="5" name="도형 1"/><xdr:cNvSpPr/></xdr:nvSpPr><xdr:spPr>${box}</xdr:spPr></xdr:sp>`;
const chart = `${XML}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><c:chart><c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:ser><c:idx val="0"/><c:order val="0"/><c:val><c:numRef><c:f>'데이터'!$B$2:$B$3</c:f></c:numRef></c:val></c:ser><c:axId val="1"/><c:axId val="2"/></c:barChart><c:catAx><c:axId val="1"/><c:scaling/><c:delete val="0"/><c:axPos val="b"/><c:crossAx val="2"/></c:catAx><c:valAx><c:axId val="2"/><c:scaling/><c:delete val="0"/><c:axPos val="l"/><c:crossAx val="1"/></c:valAx></c:plotArea></c:chart></c:chartSpace>`;

const sheet1 = `${XML}<worksheet ${MAIN} xmlns:r="${REL}"><sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>이름</t></is></c><c r="B1" t="inlineStr"><is><t>값</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>가</t></is></c><c r="B2"><v>1</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>나</t></is></c><c r="B3"><v>2</v></c></row></sheetData><sheetProtection sheet="1" objects="1" scenarios="1"/><autoFilter ref="A1:B3"/><conditionalFormatting sqref="B2:B3"><cfRule type="cellIs" priority="1" operator="greaterThan"><formula>1</formula></cfRule></conditionalFormatting><dataValidations count="1"><dataValidation type="whole" allowBlank="1" sqref="B2:B3"><formula1>0</formula1><formula2>10</formula2></dataValidation></dataValidations><hyperlinks><hyperlink ref="A2" r:id="rId4"/><hyperlink ref="A3" location="'데이터'!A1"/></hyperlinks><drawing r:id="rId1"/><legacyDrawing r:id="rId2"/></worksheet>`;
const sheet2 = `${XML}<worksheet ${MAIN} xmlns:r="${REL}"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>품목</t></is></c><c r="B1" t="inlineStr"><is><t>수량</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>숨은 시트의 값</t></is></c><c r="B2"><v>7</v></c></row></sheetData><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>`;

/**
 * 견본 8. 빠지는 것 한 벌(.xlsm). `데이터`(보임) · `숨김`(숨긴 시트, 표가 있다) · `차트 시트`.
 * 차트 시트 안의 차트는 `DROPPED_COUNTS.chart`에 넣지 않았다.
 */
export const dropped: Parts = {
  "[Content_Types].xml": contentTypes(
    [
      ["xl/workbook.xml", "application/vnd.ms-excel.sheet.macroEnabled.main+xml"],
      ["xl/worksheets/sheet1.xml", `${SML}.worksheet+xml`],
      ["xl/worksheets/sheet2.xml", `${SML}.worksheet+xml`],
      ["xl/chartsheets/sheet1.xml", `${SML}.chartsheet+xml`],
      ["xl/styles.xml", `${SML}.styles+xml`],
      ["xl/drawings/drawing1.xml", `${OFFICE_DRAWING}+xml`],
      ["xl/drawings/drawing2.xml", `${OFFICE_DRAWING}+xml`],
      ["xl/charts/chart1.xml", CHART_TYPE],
      ["xl/charts/chart2.xml", CHART_TYPE],
      ["xl/charts/chart3.xml", CHART_TYPE],
      ["xl/comments1.xml", `${SML}.comments+xml`],
      ["xl/tables/table1.xml", `${SML}.table+xml`],
    ],
    `<Default Extension="png" ContentType="image/png"/><Default Extension="bin" ContentType="application/vnd.ms-office.vbaProject"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>`,
  ),
  "_rels/.rels": relationships([["officeDocument", "xl/workbook.xml"]]),
  "xl/workbook.xml": `${XML}<workbook ${MAIN} xmlns:r="${REL}"><sheets><sheet name="데이터" sheetId="1" r:id="rId1"/><sheet name="숨김" sheetId="2" state="hidden" r:id="rId2"/><sheet name="차트 시트" sheetId="3" r:id="rId3"/></sheets><definedNames><definedName name="세율">'데이터'!$B$2</definedName></definedNames></workbook>`,
  "xl/_rels/workbook.xml.rels": relationships([
    ["worksheet", "worksheets/sheet1.xml"],
    ["worksheet", "worksheets/sheet2.xml"],
    ["chartsheet", "chartsheets/sheet1.xml"],
    ["styles", "styles.xml"],
    ["http://schemas.microsoft.com/office/2006/relationships/vbaProject", "vbaProject.bin"],
  ]),
  "xl/styles.xml": PLAIN_STYLES,
  "xl/vbaProject.bin": cfbFixture(["PROJECT"]),
  "xl/worksheets/sheet1.xml": sheet1,
  "xl/worksheets/_rels/sheet1.xml.rels": relationships([
    ["drawing", "../drawings/drawing1.xml"],
    ["vmlDrawing", "../drawings/vmlDrawing1.vml"],
    ["comments", "../comments1.xml"],
    ["hyperlink", "https://example.com/", "external"],
  ]),
  "xl/worksheets/sheet2.xml": sheet2,
  "xl/worksheets/_rels/sheet2.xml.rels": relationships([["table", "../tables/table1.xml"]]),
  "xl/chartsheets/sheet1.xml": `${XML}<chartsheet ${MAIN} xmlns:r="${REL}"><sheetViews><sheetView workbookViewId="0"/></sheetViews><drawing r:id="rId1"/></chartsheet>`,
  "xl/chartsheets/_rels/sheet1.xml.rels": relationships([["drawing", "../drawings/drawing2.xml"]]),
  "xl/drawings/drawing1.xml": `${XML}<xdr:wsDr ${DRAWING}>${anchor(0, frame(2, "rId1"))}${anchor(6, frame(3, "rId2"))}${anchor(12, picture)}${anchor(18, shape)}</xdr:wsDr>`,
  "xl/drawings/_rels/drawing1.xml.rels": relationships([
    ["chart", "../charts/chart1.xml"],
    ["chart", "../charts/chart2.xml"],
    ["image", "../media/image1.png"],
  ]),
  "xl/drawings/drawing2.xml": `${XML}<xdr:wsDr ${DRAWING}><xdr:absoluteAnchor><xdr:pos x="0" y="0"/><xdr:ext cx="9000000" cy="6000000"/>${frame(2, "rId1")}<xdr:clientData/></xdr:absoluteAnchor></xdr:wsDr>`,
  "xl/drawings/_rels/drawing2.xml.rels": relationships([["chart", "../charts/chart3.xml"]]),
  "xl/drawings/vmlDrawing1.vml": `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"/>${[1, 2].map((row) => `<v:shape id="_x0000_s102${row}" type="#_x0000_t202" style="visibility:hidden"><x:ClientData ObjectType="Note"><x:Row>${row}</x:Row><x:Column>1</x:Column></x:ClientData></v:shape>`).join("")}</xml>`,
  "xl/charts/chart1.xml": chart,
  "xl/charts/chart2.xml": chart,
  "xl/charts/chart3.xml": chart,
  "xl/media/image1.png": png,
  "xl/comments1.xml": `${XML}<comments ${MAIN}><authors><author>sample</author></authors><commentList><comment ref="B2" authorId="0"><text><t>메모 하나</t></text></comment><comment ref="B3" authorId="0"><text><t>메모 둘</t></text></comment></commentList></comments>`,
  "xl/tables/table1.xml": `${XML}<table ${MAIN} id="1" name="표1" displayName="표1" ref="A1:B2"><autoFilter ref="A1:B2"/><tableColumns count="2"><tableColumn id="1" name="품목"/><tableColumn id="2" name="수량"/></tableColumns></table>`,
};

/** `dropped`에서 빠지는 것의 수. 키는 `DroppedKind`다. */
export const DROPPED_COUNTS = {
  chart: 2,
  image: 1,
  shape: 1,
  "chart-sheet": 1,
  "conditional-format": 1,
  "data-validation": 1,
  hyperlink: 2,
  comment: 2,
  table: 1,
  "defined-name": 1,
  "frozen-pane": 1,
  "auto-filter": 1,
  macro: 1,
  "hidden-sheet": 1,
  protection: 1,
};

/** 견본 8의 다른 한 장. 세지 않는 것만 들었다. 빠지는 것의 목록이 비어야 한다. */
export const harmless: Parts = {
  "[Content_Types].xml": contentTypes(
    [
      ["xl/workbook.xml", `${SML}.sheet.main+xml`],
      ["xl/worksheets/sheet1.xml", `${SML}.worksheet+xml`],
      ["xl/styles.xml", `${SML}.styles+xml`],
      ["docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml"],
    ],
    `<Default Extension="bin" ContentType="${SML}.printerSettings"/>`,
  ),
  "_rels/.rels": relationships([
    ["officeDocument", "xl/workbook.xml"],
    [`${PKG}/relationships/metadata/core-properties`, "docProps/core.xml"],
  ]),
  "docProps/core.xml": `${XML}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>sample</dc:creator></cp:coreProperties>`,
  "xl/workbook.xml": `${XML}<workbook ${MAIN} xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="인쇄" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">인쇄!$A$1:$B$2</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">인쇄!$1:$1</definedName></definedNames><calcPr calcId="191029"/></workbook>`,
  "xl/_rels/workbook.xml.rels": relationships([
    ["worksheet", "worksheets/sheet1.xml"],
    ["styles", "styles.xml"],
  ]),
  "xl/styles.xml": PLAIN_STYLES,
  "xl/worksheets/sheet1.xml": `${XML}<worksheet ${MAIN} xmlns:r="${REL}"><sheetPr><tabColor rgb="FFFF0000"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:B2"/><sheetViews><sheetView showGridLines="0" tabSelected="1" zoomScale="85" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><sheetData><row r="1"><c r="A1"><v>1</v></c></row><row r="2"><c r="B2"><v>2</v></c></row></sheetData><sheetCalcPr fullCalcOnLoad="1"/><phoneticPr fontId="0" type="noConversion"/><printOptions horizontalCentered="1"/><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" r:id="rId1"/><headerFooter><oddFooter>&amp;C&amp;P</oddFooter></headerFooter><rowBreaks count="1" manualBreakCount="1"><brk id="1" max="16383" man="1"/></rowBreaks><colBreaks count="1" manualBreakCount="1"><brk id="1" max="1048575" man="1"/></colBreaks></worksheet>`,
  "xl/worksheets/_rels/sheet1.xml.rels": relationships([["printerSettings", "../printerSettings/printerSettings1.bin"]]),
  "xl/printerSettings/printerSettings1.bin": new Uint8Array(64),
};
