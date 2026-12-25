# `@dg-design/sheet` 쓰기·호환·검증 조사

- 스펙: `docs/specs/2026-12-24-web-sheet.md`
- 작업 폴더: `/tmp/claude-501/dds-review/sheet/write/` (레포는 건드리지 않았다. 끝난 뒤 `git status`가 시작 때와 같다)
- 날짜: 2026-12-25. 기계: Apple M4, 10코어, 16GB, macOS 27.0.1
- 표기: **[측정]** 은 이 컴퓨터에서 직접 돌리거나 잰 것, **[추정]** 은 표준 문서 해석·기억·널리 알려진 관행에 기댄 것이다. Excel이 없어서 "Excel이 복구 창 없이 연다"는 문장은 전부 [추정]이다.

## 0. 결론

1. **쓰기는 "허용 목록으로 꾸러미를 새로 짓기"가 맞다.** 원본에서 가져오는 것은 `xl/styles.xml`(끝에 덧붙이기)과 `xl/theme/theme1.xml` 둘뿐이고, `[Content_Types].xml`·관계 파일·`workbook.xml`·시트·공유 문자열은 모델에서 새로 만든다. 차트·그림·메모·표·피벗·매크로를 "골라서 빼고 관계를 고치는" 일이 아예 없어진다. 실제 Excel 파일 포함 32개로 왕복해 28개가 그대로 통과했고, 나머지 4개는 원인이 갈린다(§7.3).
2. **Excel 없이도 세 겹으로 검사할 수 있다.** `unzip -t` + 직접 짠 검사기(XSD·참조 무결성·관계·내용 종류) + openpyxl(독립 파서). 검사기는 일부러 망가뜨린 19가지를 모두 잡았다. 다만 이 셋이 통과해도 Excel이 여는지는 보장하지 못한다. 사용자가 열어 볼 파일 18개를 `excel-check/`에 만들어 두었다.
3. **10만 × 20 쓰기는 목표(30초)보다 훨씬 빠르다.** Node 2.1초, Chromium 1.7초, WebKit 1.6초. 2,000행씩 끊어 압축기로 흘리면 브라우저에서 한 번에 멈추는 시간이 23~37ms이고, 쓰기가 더 쓰는 메모리는 JS 힙 150MB 안팎이다.
4. **WebKit(Playwright 27.2)에 `CompressionStream("deflate-raw")`가 있다.** [측정]

## 1. 환경과 받은 자료

| 항목 | 결과 |
| --- | --- |
| Node | v24.22.1. `CompressionStream`·`DecompressionStream`·`Response` 있음 [측정] |
| xmllint | `/usr/bin/xmllint`, libxml 2.9.13. XSD 검사 가능 [측정] |
| python3 | 3.9.6. openpyxl은 없었고, `venv/`에 설치를 한 번 시도해 성공(openpyxl 3.1.5, et-xmlfile 2.0.0) [측정] |
| unzip | `/usr/bin/unzip`, `-t`로 무결성 검사 [측정] |
| Excel·LibreOffice | 없음. `Numbers.app`은 있음(열어 보지 않았다) |
| Quick Look | `qlmanage -t`를 샌드박스에서 한 번 시도 → `sandbox initialization failed`로 막힘. 우회하지 않았다 [측정] |
| 브라우저 | Playwright Chromium 159.0.8154.6(headless), WebKit 27.2 [측정] |
| vitest | 4.1.12. `jsdom`·`node` 환경 모두에서 시험 코드의 zip 쓰기·읽기가 돈다 [측정] |

내려받은 것(전부 샌드박스 안에서 한 번에 성공, 요청에 사용자·프로젝트 정보 없음, 각자 새 폴더에 두고 스크립트는 그 폴더에서 돌리지 않음):

| 폴더 | 내용 | 출처 | 사용 조건 |
| --- | --- | --- | --- |
| `dl-xsd/` | ECMA-376 5판 Part 4의 Transitional XSD 27개(`sml.xsd` 등) | `ecma-international.org/wp-content/uploads/ECMA-376-4_5th_edition_december_2016.zip` | Ecma 표준은 무료로 공개돼 있다. 재배포 조건은 확인하지 못했다 [추정]. **레포에 넣지 않기를 권한다** |
| `dl-opc/` | ECMA-376 Part 2(OPC)의 XSD 4개(내용 종류·관계) | `…/ECMA-376-2_5th_edition_december_2021.zip` | 위와 같음 |
| `dl-samples/` | Apache POI `test-data/spreadsheet`의 xlsx 18개 | `raw.githubusercontent.com/apache/poi/trunk/test-data/spreadsheet/` | Apache License 2.0(`legal/LICENSE` 머리말 확인 [측정]). 파일 하나하나의 출처(버그 신고 첨부 등)는 따로 확인하지 못했다 |
| `dl-samples2/` | 같은 곳의 14개(Strict 2, 암호 1, 숨긴 시트, 차트 시트, 피벗, 데이터 유효성, xlsm, 그룹, 시트 보호 등) | 같음 | 같음 |

견본 32개 가운데 `docProps/app.xml`에 `Microsoft Excel`(또는 `Microsoft Macintosh Excel`)이 적힌 것이 28개다(버전 12.0, 14.03, 15.03, 16.03). 적히지 않은 것은 `InlineStrings.xlsx`·`picture.xlsx`·`styles.xlsx`(다른 도구가 만든 것으로 보인다)와 암호 파일 1개다 [측정].

## 2. 파일 구성과 요소 순서

### 2.1 최소 구성

시험 코드가 쓰는 꾸러미는 아래 6~8개 부분이다. XSD·openpyxl·`unzip -t`를 통과한다 [측정]. Excel이 이 구성을 복구 없이 여는지는 [추정](`docProps`·테마 없이 쓰는 공개 라이브러리가 여럿 있다는 기억에 기댄다).

| 부분 | 꼭 필요한가 | 비고 |
| --- | --- | --- |
| `[Content_Types].xml` | 예 | `Default` rels·xml, 나머지는 `Override`. zip의 첫 항목으로 둔다(Excel 표기가 있는 견본 28개 중 27개가 그렇다 [측정]) |
| `_rels/.rels` | 예 | `officeDocument` → `xl/workbook.xml` 하나 |
| `xl/workbook.xml` | 예 | `workbookPr`(1904일 때만) → `bookViews` → `sheets` |
| `xl/_rels/workbook.xml.rels` | 예 | 시트·styles·theme·sharedStrings |
| `xl/worksheets/sheetN.xml` | 예 | 시트마다 하나. 시트의 관계 파일은 만들지 않는다 |
| `xl/styles.xml` | 사실상 예 | 원본 것 + 덧붙임. 새 문서는 기본값 |
| `xl/sharedStrings.xml` | 글자 셀이 있으면 | |
| `xl/theme/theme1.xml` | 원본에 있으면 | styles가 `theme="N"` 색을 쓰므로 원본 것을 그대로 싣는다. 새 문서는 `rgb`만 써서 테마가 필요 없게 한다 |
| `docProps/*` | 아니오(쓰지 않는다) | 만든 사람·고친 사람 이름이 들어 있다. 쓰지 않으면 받은 파일에 남지 않는다 [측정, §7.4] |

ZIP 머리글: Excel 표기가 있는 견본 28개 중 27개가 flags `0x6`, method 8(묻힌 그림만 0), 필요한 버전 20, 날짜 `0x21`(1980-01-01), 첫 항목 `[Content_Types].xml`이다. 나머지 하나(`1_NoIden.xlsx`)는 첫 항목이 `_rels/.rels`이고 flags `0x808`(data descriptor + UTF-8 이름)이라 다른 도구로 다시 묶인 것으로 보인다. 시험 코드는 flags 0, method 8, 버전 20, 유효한 날짜를 쓴다 [측정: `node zipinfo.mjs`]. zip64·data descriptor·암호·디렉터리 항목은 쓰지 않는다. 읽는 쪽은 data descriptor가 있는 zip과 디렉터리 항목(`InlineStrings.xlsx`)을 받아야 하므로 크기를 중앙 디렉터리에서 읽는다(시험 리더가 그렇게 해서 두 파일 모두 왕복했다 [측정]).

### 2.2 worksheet 자식 순서 [측정: `sml.xsd`의 `CT_Worksheet`]

```
sheetPr → dimension → sheetViews → sheetFormatPr → cols → sheetData → sheetCalcPr → sheetProtection
→ protectedRanges → scenarios → autoFilter → sortState → dataConsolidate → customSheetViews → mergeCells
→ phoneticPr → conditionalFormatting → dataValidations → hyperlinks → printOptions → pageMargins → pageSetup
→ headerFooter → rowBreaks → colBreaks → customProperties → cellWatches → ignoredErrors → smartTags → drawing
→ legacyDrawing → legacyDrawingHF → drawingHF → picture → oleObjects → controls → webPublishItems → tableParts → extLst
```

우리가 쓰는 것은 `dimension → sheetViews → sheetFormatPr → cols → sheetData → mergeCells` 여섯뿐이다. `sheetData`만 필수다. `mergeCells`는 `sheetData` **뒤**다(앞에 두면 XSD가 잡는다 [측정: 변이 시험]).

- `sheetFormatPr`를 쓰면 `defaultRowHeight`가 필수다.
- `col`은 `min`·`max` 필수, `width`는 선택. `row`의 `r`, `c`의 `r`은 스키마상 선택이지만 항상 쓴다.
- `c`의 자식 순서는 `f → v → is`. `t`는 `b n e s str inlineStr` 여섯 가지다(Transitional XSD에는 `d`가 없다 [측정]. Strict 파일에서는 올 수 있으니 읽을 때는 받아 숫자로 바꾸고, 쓸 때는 쓰지 않는다 [추정]).
- workbook 자식 순서: `fileVersion → fileSharing → workbookPr → workbookProtection → bookViews → sheets → … → definedNames → calcPr → …`

### 2.3 styles.xml 구조 [측정: `CT_Stylesheet`]

```
numFmts → fonts → fills → borders → cellStyleXfs → cellXfs → cellStyles → dxfs → tableStyles → colors → extLst
```

- 셀의 `s`는 `cellXfs`의 번호다. `xf`는 `numFmtId`·`fontId`·`fillId`·`borderId`·`xfId`(→ `cellStyleXfs`)와 `apply*` 플래그, 자식 `alignment`·`protection`을 갖는다.
- `numFmtId` 0~163은 내장 형식이고 `numFmts`에 적지 않는다. 사용자 형식은 164부터다.
- `font`의 자식은 스키마상 순서가 자유(`xsd:choice`)다. Excel이 쓴 견본은 `b → i → (strike) → u → sz → color → name → family → charset → scheme` 순서다 [측정]. 덧붙일 때 이 순서를 따른다.
- `fill`은 `patternFill`(자식 `fgColor → bgColor`) 또는 `gradientFill`. **`solid` 채움의 배경색은 `fgColor`다.**
- `fills[0]`은 `none`, `fills[1]`은 `gray125`로 Excel이 예약한다. `cellXfs[0]`은 `s`가 없는 셀의 기본이다 [추정: 널리 알려진 규칙. 견본 styles 전부가 이 꼴이다].
- 색 `CT_Color` 속성: `auto`·`indexed`·`rgb`(AARRGGBB)·`theme`·`tint`.

## 3. 서식 유지 전략: 원본 styles.xml 끝에 덧붙이기 [측정]

시험: 견본 17개(깨진 `picture.xlsx` 제외)의 실제 `styles.xml`에 `numFmt` 2개, `font` 1개(원래 글꼴에 `<b/>`를 앞에 넣은 것), `fill` 1개(노랑), `xf` 3개를 끝에 덧붙이고 `count`를 고친 뒤, 새 시트에 그 번호를 쓰는 셀을 넣어 저장했다(`node tests.mjs`, 143개 단언 통과).

| 확인한 것 | 결과 |
| --- | --- |
| 기존 `font`·`fill`·`xf` 항목이 글자 단위로 그대로인가 | 17/17 그대로 |
| 검사기(XSD 포함) | 17/17 오류 0 |
| openpyxl로 읽은 원래 시트의 셀 서식(형식·글꼴·채움·정렬·테두리)이 원본과 같은가 | 17/17 같음 |
| 파생한 `xf`(마지막 `xf`의 `fontId`만 바꿈)가 원래 것과 굵게만 다른가 | 17/17 |
| 새 형식 코드(`yyyy"년" m"월" d"일"`, `#,##0.000`)·노랑 채움·가운데 정렬·줄바꿈이 읽히는가 | 17/17 |
| `numFmts`가 없는 styles → `fonts` 앞에 새로 생기는가 | 통과 |
| `<numFmts count="0"/>` 같은 자기 닫힘 꼴, `count` 속성이 없는 꼴 | 통과 |

정한 규칙:

1. 새 번호는 `count` 속성이 아니라 **실제 자식 수**로 정한다(견본 `picture.xlsx`는 `numFmts count="3"`인데 실제 2개였다 [측정]).
2. 새 `numFmtId`는 `max(163, 기존 최댓값) + 1`.
3. 덧붙이기 전에 같은 XML 글자가 이미 있으면 그 번호를 다시 쓴다(시험 코드에는 넣지 않았다. 굵게를 껐다 켤 때마다 항목이 늘지 않게 하려면 필요하다 [추정]).
4. `xf`를 파생할 때는 원래 `xf` 글자를 복제해 번호 하나만 바꾸고 해당 `apply*="1"`을 붙인다. 테두리·보호·`xfId`·`alignment`의 다른 속성은 건드리지 않으니 저절로 남는다.
5. `cellXfs[0]`과 `fills[0..1]`은 고치지 않는다.

이 전략이 깨지는 경우(계획에 넣어야 한다):

- **Strict로 저장한 파일.** styles·theme의 네임스페이스가 `http://purl.oclc.org/ooxml/…`이라, 우리가 Transitional로 새로 쓴 시트와 섞이면 XSD가 떨어진다. 세 네임스페이스를 Transitional 것으로 바꿔 실으면 견본 2개 모두 검사 오류 0, openpyxl 읽기 성공 [측정: `node strict.mjs`]. 또는 "지원하지 않는 형식"으로 거절한다.
- **원본 styles가 이미 깨진 파일.** `picture.xlsx`는 `<fills>` 안에 글자가 있고 `xf`에 모르는 속성이 있다. 그대로 실으면 그대로 깨진 채 나간다(openpyxl은 원본도 못 읽는다) [측정]. 원본이 Excel에서 열렸다면 결과도 같은 styles라 열릴 것이다 [추정].
- **접두사가 붙은 styles**(`<x:styleSheet>`). 시험 코드는 정규식이라 못 읽는다. 제품 코드는 이름의 접두사를 떼고 보는 작은 토크나이저가 필요하다. 견본에 그런 파일은 없었다 [추정].
- 셀 서식 수 상한 65,490(Excel 한계) [추정: 기억].

## 4. 화면에 색 보이기

| 색 표기 | 푸는 법 | 근거 |
| --- | --- | --- |
| `rgb="AARRGGBB"` | 뒤 6자리. 알파는 무시 | [추정] |
| `theme="N"` | `theme1.xml`의 `a:clrScheme`에서 뽑되 **번호 순서는 0 lt1, 1 dk1, 2 lt2, 3 dk2, 4~9 accent1~6, 10 hlink, 11 folHlink**(파일 안 순서 dk1·lt1·dk2·lt2와 앞 넷이 엇갈린다). `a:sysClr`이면 `lastClr`, `a:srgbClr`이면 `val` | [측정] Excel이 쓴 `Themes.xlsx`는 셀 글자가 색 이름이고 글꼴 색이 theme 번호다. 12쌍이 위 순서와 같다 |
| `tint` | RGB → HSL, 음수면 `L × (1 + tint)`, 양수면 `L × (1 − tint) + tint`, 다시 RGB | 기억하는 Excel 색 값 15개와 대조: 14개 ±1, 1개 ±2 [추정에 가까운 측정: 기대값이 기억이다] |
| `indexed="N"` | 0~63은 고정 표 64색(8~15는 0~7과 같다), styles의 `colors/indexedColors`가 있으면 그것이 우선, 64·65는 시스템 글자색·배경색 → 자동 | [측정] 표 64색이 openpyxl의 `COLOR_INDEX`와 같다 |
| `auto="1"`·색 없음 | 글자는 기본 글자색(CSS 변수), 채움은 없음 | [추정] |

- 채움은 `patternType="solid"`일 때 `fgColor`가 배경색이다. `none`은 없음. 그 밖의 무늬(`gray125` 등)와 `gradientFill`은 1차에서 색 하나로 근사하거나 없음으로 둔다 [추정].
- 구현은 `rules.mjs`의 `themeColors`·`applyTint`·`resolveColor`(60줄)로 충분했다.

## 5. 값 쓰기 규칙

시험: 모든 값 종류를 담은 문서를 1900 기준·1904 기준·inlineStr 세 가지로 쓰고, 검사기 → 시험 리더로 되읽기 → openpyxl로 읽기를 했다 [측정: `node tests.mjs`].

### 5.1 글자

| 경우 | 쓰는 꼴 | 확인 |
| --- | --- | --- |
| 보통 글자 | `<c t="s"><v>번호</v></c>` + `sharedStrings.xml`의 `<si><t>…</t></si>` | 왕복 같음 |
| 앞뒤 공백 | `<t xml:space="preserve">` | 왕복·openpyxl 같음 |
| 줄바꿈·탭 | 글자 그대로(앞뒤에 있을 때만 preserve) | 같음 |
| CR(`\r`) | `_x000D_`(그냥 쓰면 XML 파서가 LF로 바꾼다) | 왕복 같음 |
| XML 1.0에 못 쓰는 제어 문자(0x00~0x08, 0x0B, 0x0C, 0x0E~0x1F, U+FFFE, U+FFFF) | `_xHHHH_` | 왕복 같음. 그냥 쓰면 `xmllint`가 "PCDATA invalid Char"로 떨어진다(변이 시험) |
| 글자 그대로의 `_x0041_` | 앞 밑줄을 `_x005F_`로 | 왕복 같음 |
| `& < >` | `&amp; &lt; &gt;`. 속성에서는 `"`·탭·줄바꿈도 | 시트 이름 `값 & <1> "따옴표"` 왕복 같음 |
| 짝 없는 서러게이트 | `TextEncoder`가 U+FFFD로 바꾼다 | [추정: 따로 재지 않음] |
| 32,767자 | 그대로 쓰고 읽힌다. 넘으면 Excel 한계 밖 | 32,767자 왕복 같음. 넘는 경우의 Excel 동작은 [추정] |
| 빈 글자 `""` | `<si><t></t></si>`로 써진다. 빈 셀로 쓰는 편이 낫다 | 왕복 같음 |

- **공유 문자열 표는 쓸 때 새로 만든다.** 쓰이는 문자열만 들어가야 한다. 견본 3개에서 한 줄을 지우고 받은 파일 전체를 뒤져, 지운 글자가 남지 않음을 확인했다(`WithVariousData.xlsx`의 "Foo"는 다른 셀 "Foo Foo"의 일부라 남은 것처럼 보일 뿐이다) [측정: `node leak.mjs`].
- **리치 텍스트(`<si><r><rPr>…</rPr><t>…</t></r></si>`)**: 화면에는 `r/t`를 이어 붙인 글자를 보이고, `<si>` 안쪽 XML을 셀에 함께 들고 있다가 고치지 않은 셀은 그대로 다시 쓴다. 같은 XML은 한 번만 들어간다. 왕복 같음 [측정]. 셀을 고치면 평문이 된다.
- **발음(`rPh`)**: 화면 글자에서는 **빼야 한다**(넣으면 후리가나가 본문에 섞인다). 리치 텍스트와 함께 있으면 원문째 남고, 평문 + 발음이면 발음만 빠진다.
- **inlineStr**: 읽기는 꼭 지원한다(견본 `InlineStrings.xlsx`). 쓰기는 공유 문자열을 권한다. 10만 행에서 inlineStr은 시간이 같고 파일 크기도 같다(14.79MB 대 14.76MB) [측정]. Excel 자신이 공유 문자열을 쓰므로 그쪽이 안전하다 [추정].

### 5.2 숫자·참거짓·오류

- 숫자는 `String(n)`의 가장 짧은 꼴로 쓴다. `0.1 + 0.2`, `1e21`, `Number.MAX_VALUE`, `5e-324`, `-0`까지 비트 단위로 왕복한다 [측정]. 지수 꼴은 `1E+21`처럼 대문자로 바꾼다(Excel이 그렇게 쓴다 [추정]).
- `NaN`·`Infinity`는 숫자로 쓸 수 없다. 시험 코드는 `#NUM!` 오류 값으로 바꿨다. 무엇으로 바꿀지는 계획에서 정한다.
- Excel이 다루는 범위는 대략 ±9.99999999999999E+307, 가장 작은 양수 2.2251E-308이다 [추정: 기억]. 그 밖의 값을 쓰면 어떻게 되는지 모른다 → `excel-check/4-숫자-Excel-한계-밖.xlsx`.
- 참·거짓: `<c t="b"><v>1</v></c>`. 오류: `<c t="e"><v>#DIV/0!</v></c>`.
- 스타일만 있는 빈 셀: `<c r="B2" s="3"/>`. 병합에 덮인 칸의 테두리가 여기에 있으니 버리면 안 된다.

### 5.3 날짜

- 날짜는 숫자(일련번호) + 날짜 표시 형식이다. 고치지 않은 셀은 숫자와 `s`를 그대로 쓰면 끝이다.
- 1900 기준: 1 = 1900-01-01, **60 = 달력에 없는 1900-02-29**, 61 = 1900-03-01. 변환은 60보다 작으면 1899-12-31 기준, 크면 1899-12-30 기준이다. 1904 기준: 0 = 1904-01-01. 두 기준의 차는 1,462일 [측정: 단언 통과, openpyxl의 해석과도 같다].
- **`workbookPr date1904`는 원본 값을 그대로 써야 한다.** 견본 `DateFormatTests.xlsx`·`NumberFormatTests.xlsx`가 실제로 `date1904="1"`이다(Mac Excel 16). 왕복 뒤 openpyxl이 읽은 날짜가 원본과 같다 [측정]. 빠뜨리면 모든 날짜가 4년 밀린다.
- 날짜 형식인지 판별: 내장 번호 14~22, 27~36, 45~47, 50~58은 날짜. 사용자 형식은 따옴표 글자·`\글자`·`[…]` 구역·`_x`·`*x`를 지우고 `y m d h s`가 남으면 날짜(`[h]`·`[m]`·`[s]`는 경과 시간). 14개 예로 단언 [측정]. 27~36·50~58이 한국어 Excel에서 무엇으로 보이는지는 [추정].
- 내장 14는 형식 코드가 파일에 없고 Excel이 로캘의 짧은 날짜로 보인다(한국어 `yyyy-mm-dd`, 영어 `m/d/yyyy`) [추정]. 새로 "날짜" 서식을 줄 때는 `yyyy-mm-dd` 사용자 형식(164~)을 권한다. 쉼표는 내장 3·4, 퍼센트는 9·10, 소수 2자리는 2를 쓰고 나머지는 사용자 형식으로 만든다.

### 5.4 수식 셀을 값으로

| 원본 | 쓰는 꼴 |
| --- | --- |
| `<c><f>A1+1</f><v>3</v></c>` | `<c><v>3</v></c>` |
| `<c t="str"><f>…</f><v>글자</v></c>` | 공유 문자열 셀(`t="s"`) |
| `<c t="b"><f>…</f><v>1</v></c>` | `t="b"` 그대로 |
| `<c t="e"><f>…</f><v>#N/A</v></c>` | `t="e"` 그대로 |
| `<f t="shared" si="0"/>`(본문 없는 공유 수식), `t="array"` | `f`만 버리고 `v`는 같은 규칙 |
| `v`가 없는 수식(계산된 적 없는 파일) | 빈 셀. 따로 세어 알린다("결과 값이 없는 수식 N개") |

- `xl/calcChain.xml`은 쓰지 않는다. 수식이 없는 셀을 가리키는 calcChain이 남으면 Excel이 복구 창을 띄운다고 알려져 있다 [추정]. 새로 짓는 방식에서는 저절로 빠진다.
- 셀의 `cm`·`vm`(동적 배열·리치 값) 속성도 버린다(`xl/metadata.xml`을 싣지 않으므로).
- 확인: 견본의 수식 셀 약 700개(`t="str"` 370개, 공유 수식 343개 포함)를 값으로 바꿔 쓴 뒤, openpyxl이 원본에서 읽은 저장 값과 받은 파일의 값을 셀마다 비교해 차이 0 [측정: `node rt.mjs`].

## 6. 열 너비·행 높이·병합·dimension·숨김

- **열 너비 단위**는 "기본 글꼴(`fonts[0]`)의 가장 넓은 숫자 너비(MDW) 몇 개 분"이다. 표준 문서의 식: `px = trunc(((256 × width + trunc(128 / MDW)) / 256) × MDW)`, 거꾸로 `width = trunc(px / MDW × 256) / 256` [추정: 식은 표준 문서, 기억으로 옮김]. Calibri 11은 MDW 7 → `width="9.140625"`가 64px. 100·145·20·7px가 식으로 왕복한다 [측정: 식끼리의 일관성].
- `<col>`이 없는 열: `sheetFormatPr defaultColWidth`가 있으면 그것, 없으면 `baseColWidth`(기본 8) × MDW + 5를 8의 배수로 올림. Calibri 11 → 64px, MDW 8(맑은 고딕 11로 추정) → 72px [추정: 한국어 Excel의 기본 너비 "8.38(72픽셀)"과 맞는다].
- **Excel과 px까지 똑같게는 못 한다.** MDW는 글꼴마다 다르고 브라우저에는 그 글꼴이 없을 수 있다. Mac Excel이 쓴 견본의 `defaultColWidth="10.6640625"`는 정수 MDW로는 나오지 않는 값이다(식을 거꾸로 풀면 MDW 7.53) [측정한 값 + 계산]. 그래서 모델은 **파일의 `width` 값을 그대로 들고**, 화면에는 MDW 7(또는 글꼴에 따라 8)로 바꿔 보이고, 사용자가 끌어 바꾼 열만 px → width로 다시 계산한다. 고치지 않은 열은 원문 그대로 나간다(왕복 비교 통과 [측정]).
- `col`은 범위다(`min="4" max="16384" style="1"`). 열마다 펼치지 않고 범위째 들고 있다가 범위째 쓴다. `col`의 `style`(빈 칸의 기본 서식)과 `row`의 `s` + `customFormat="1"`도 남겨야 서식이 유지된다(견본 `DateFormatTests.xlsx`에 둘 다 있다 [측정]).
- **행 높이**는 pt다. `px = round(pt × 96 / 72)`. 15pt → 20px, 16.5pt → 22px. 기본 높이는 `sheetFormatPr defaultRowHeight`. 사용자가 바꾼 행은 `ht` + `customHeight="1"`. 한계 0~409.5pt [추정].
- **병합**: `<mergeCells count="n"><mergeCell ref="A1:B2"/></mergeCells>`. 겹치면 안 되고(Excel 복구 창의 대표 원인 [추정]) 한 칸짜리도 쓰지 않는다. `count`는 실제 수. 덮인 칸의 스타일 셀은 남긴다.
- **dimension**: 선택 요소다. 값이 있는 범위를 `A1:T100000` 꼴로 쓴다(빈 시트는 `A1`). 견본 18개 중 3개가 실제 값 범위와 달랐고 그중 2개는 Excel 표기가 있는 파일이다(`ExcelTables.xlsx`의 `A1:I8` 대 `A1:I4` 등) → 엄격한 규칙이 아니다 [측정]. 다만 openpyxl 읽기 전용 모드처럼 이 값을 믿는 도구가 있으니 맞게 쓴다.
- **숨긴 행·열**(스펙: 펼쳐서 쓴다): `row hidden`·`col hidden`을 버린다. 너비 0으로 숨긴 열은 `width`도 버려 기본 너비로 돌린다. `sheetFormatPr zeroHeight`(기본이 숨김)도 버린다. 자동 필터로 숨은 행도 `hidden="1"`이라 같이 펼쳐진다. `outlineLevel`·`collapsed`(그룹)도 버린다. 견본 `GroupTest.xlsx`(숨긴 행 13, 그룹 행 20), `ExcelTables.xlsx`(숨긴 열 1) 왕복 통과 [측정].
- 다른 도구가 쓴 파일은 불리언을 `true`/`false`로, 기본값도 다 적는다(`hidden="false" outlineLevel="0"`). `"1"`만 보면 틀린다(`InlineStrings.xlsx`에서 처음에 그룹 7개로 잘못 셌다 [측정]).

## 7. 받을 때 빠지는 것

### 7.1 찾는 법

두 군데를 본다. (1) 시트 XML에서 `sheetData` 밖의 요소 이름, (2) 통합 문서와 시트의 관계 종류(끝 이름).

| 빠지는 것 | 어디서 찾나 | 세는 단위 |
| --- | --- | --- |
| 수식 | 셀 안의 `<f>` | 셀 수. `v` 없는 것은 따로 |
| 차트·그림·도형 | 시트 관계 `drawing` → 그 부분에서 `chart`·`pic`·`sp`/`cxnSp`(접두사 무시) | 개수 |
| 차트 시트 | workbook 관계 `chartsheet` | 장 |
| 조건부 서식 | 시트의 `<cfRule>`(확장은 `extLst`) | 규칙 수 |
| 데이터 유효성 | `<dataValidation>` | 개수 |
| 하이퍼링크 | `<hyperlink>` | 개수 |
| 메모 | 시트 관계 `comments` → `<comment>`, `threadedComment`, `vmlDrawing` | 개수 |
| 표 | 시트 관계 `table`(`<tablePart>`) | 개수 |
| 피벗 | 시트 관계 `pivotTable`, workbook 관계 `pivotCacheDefinition` | 개수 |
| 이름 정의 | workbook의 `<definedName>` | 개수 |
| 틀 고정 | `sheetView` 안의 `<pane>` | 시트 수 |
| 자동 필터 | `<autoFilter>` | 시트 수 |
| 매크로 | workbook 관계 `vbaProject` | 있음 |
| 그 밖 | `sheetProtection`·`workbookProtection`, 인쇄 설정(`pageSetup` 등), `picture`(배경), `oleObjects`·`controls`, `extLst`(스파크라인·슬라이서), 외부 연결, 데이터 연결, 사용자 지정 XML, 숨긴 시트·행·열, 그룹, 발음 표기, `docProps` | |

견본으로 잰 결과 [측정: `node rt.mjs`가 파일마다 출력]:

| 견본 | 찾은 것 |
| --- | --- |
| `WithThreeCharts.xlsx` | 차트 3, 수식 6, 이름 정의 1 |
| `WithDrawing.xlsx` | 그림 5, 도형 1 |
| `WithChartSheet.xlsx` | 차트 시트 1, 피벗 테이블 5, 피벗 캐시 3 |
| `WithConditionalFormatting.xlsx` / `NewStyleConditionalFormattings.xlsx` | 조건부 서식 규칙 5 / 19(+확장 2) |
| `DataValidations-49244.xlsx` | 데이터 유효성 52 |
| `WithMoreVariousData.xlsx` | 하이퍼링크 4, 메모 3, 이름 정의 2 |
| `ExcelTables.xlsx` / `WithTable.xlsx` | 표 1, 숨긴 열 1 / 표 1 |
| `ExcelPivotTableSample.xlsx` | 피벗 테이블 2, 피벗 캐시 2, 표 1, 데이터 연결 1 |
| `ExcelWithAttachments.xlsm` | 매크로 1, OLE 개체 3~4, 메모 3, 도형 5, 하이퍼링크 3 |
| `DateFormatTests.xlsx` | 틀 고정 2, 수식 45 |
| `TwoSheetsOneHidden.xlsx` | 숨긴 시트 1 |
| `sheetProtection_allLocked.xlsx` | 시트 보호 1 |

견본에 없어서 찾기를 시험하지 못한 것: 자동 필터, 스레드 메모, 외부 연결, 슬라이서·스파크라인(확장으로만 셈) [추정].

정해야 할 것: 목록은 **읽을 때 한 번** 만든다. 그 뒤 수식 셀을 지우거나 고쳐도 수는 줄지 않는다(많게 알리는 쪽이라 안전하다). 지금 문서 기준으로 정확히 세려면 셀마다 "수식이었다" 표시가 필요하다.

### 7.2 빼는 법: 관계와 `[Content_Types].xml`

**골라 빼지 않는다. 새로 짓는다.** 원본 꾸러미를 고쳐 쓰는 방식이면 부분 하나를 뺄 때마다 ① 부분 삭제 ② 주인의 `.rels`에서 관계 삭제 ③ 주인 XML에서 그 `r:id`를 쓰는 요소 삭제(`<drawing>`·`<legacyDrawing>`·`<tableParts>`·`<hyperlink r:id>`·`<pivotCaches>`) ④ `[Content_Types].xml`의 `Override` 삭제 ⑤ 딸린 부분(차트 → 색·스타일·묻힌 통합 문서, 그림 → `media`)까지 따라가 삭제를 해야 하고, 하나라도 빠뜨리면 깨진다. 검사기의 변이 시험에서 이 실수들이 실제로 오류로 잡힌다(없는 부분을 가리키는 Override, 대상 없는 관계, 관계에 없는 `r:id`) [측정].

새로 짓는 방식에서는:

- `[Content_Types].xml`: `Default` rels·xml + 우리가 쓴 부분의 `Override`만.
- workbook의 내용 종류는 원본이 `.xlsm`(`…macroEnabled.main+xml`)이나 서식 파일이어도 항상 `…spreadsheetml.sheet.main+xml`. `ExcelWithAttachments.xlsm`을 읽어 쓴 결과가 검사 오류 0 [측정].
- 시트의 `.rels`는 만들지 않는다. 시트 XML에 `r:id`가 하나도 없다.
- workbook에 `definedNames`·`calcPr`·`externalReferences`·`pivotCaches`를 쓰지 않는다.
- `sheetId`와 `r:id`는 1부터 새로 매긴다. `tabSelected`는 첫 시트 한 장에만 둔다(여러 장이면 Excel이 시트를 묶어 열어 한 번의 입력이 여러 장에 들어간다 [추정]).
- 가져오는 `styles.xml`에는 관계가 없다. 그 안의 `dxfs`·`tableStyles`·`extLst`는 쓰는 곳이 없어도 해가 없다 [추정].
- 가져오는 `theme1.xml`에 관계 파일(`xl/theme/_rels/theme1.xml.rels`, 테마 그림)이 있으면 그 대상까지 함께 실어야 한다. 읽을 수 있었던 견본 31개에는 없었다 [측정]. 리더는 이 경우를 표시하게 해 두었다.

### 7.3 왕복 결과 [측정: `node rt.mjs dl-samples/*.xlsx dl-samples2/*`]

읽기 → 그대로 쓰기 → 검사 → 다시 읽어 모델 비교 → openpyxl로 원본과 셀마다 비교(값·형식·글꼴·채움·정렬·테두리·병합·열 너비·행 높이·시트 이름·날짜 기준).

- **28/32 통과**: 모델 같음, 검사 오류 0, openpyxl 차이 0(비교한 셀 2,754개), 다시 읽은 파일의 "빠지는 것" 목록이 비어 있음.
- 통과하지 못한 4개:
  - `protected_passtika.xlsx`: 암호 파일. zip이 아니라 CFB(`D0 CF 11 E0`)다. 첫 4바이트로 "암호가 걸렸거나 옛 xls"를 구분할 수 있다.
  - `sample.strict.xlsx`·`SampleSS.strict.xlsx`: Strict 네임스페이스(§3). 네임스페이스를 바꿔 실으면 통과.
  - `picture.xlsx`: 원본 자체가 깨져 있다(없는 부분을 가리키는 Override 3, 대상 없는 관계 1, styles XSD 오류, count 불일치). Excel이 만든 파일이 아니다.

### 7.4 받은 파일에 남지 않는 것 [측정: `node leak.mjs`]

- 지운 줄의 글자(공유 문자열을 새로 만들므로).
- 만든 사람·고친 사람 이름(`docProps`를 쓰지 않으므로). 견본 3개에서 원본에는 있고 받은 파일에는 없음.
- 저장한 사람의 폴더 경로(`workbook.xml`의 `x15ac:absPath`). `DateFormatTests.xlsx`에 실제로 들어 있었고 받은 파일에는 없음.

## 8. 검증 도구

### 8.1 xmllint + XSD

- 된다. `xmllint --noout --schema dl-xsd/xsd/sml.xsd 파일…`. 72MB짜리 시트도 `--huge`로 검사된다(10만 행 파일 전체 검사 8.6초) [측정].
- 걸림돌 둘 [측정]:
  1. Excel 2010 이후 파일은 `mc:Ignorable`과 `x14ac:dyDescent` 같은 확장 속성 때문에 **그대로는 떨어진다**(견본마다 1~4개 부분). 검사 전에 `mc:Ignorable`에 적힌 접두사의 속성·요소와 `mc:AlternateContent`를 걷어 내면 통과한다. 우리가 새로 쓰는 시트에는 확장이 없으니 그대로 통과한다. 가져오는 styles만 해당한다.
  2. XSD가 `<t xml:space="preserve">`를 허용하지 않는다(단순형 요소라 속성 불가). Excel이 늘 쓰는 꼴이니 스키마의 빈틈이다. 검사 전에 지운다.
- 내용 종류·관계는 Part 2의 `opc-contentTypes.xsd`·`opc-relationships.xsd`로 본다.
- XSD는 순서·필수 속성·형식만 본다. 번호 범위·관계 대상·병합 겹침은 못 본다 → 8.2.
- CI에 넣는 것은 권하지 않는다. XSD를 레포에 둘지(사용 조건 미확인)와 러너에 xmllint가 있는지가 걸린다. 개발자가 손으로 돌리는 스크립트로 둔다.

### 8.2 직접 짠 검사기 `check.mjs`(201줄)

`node check.mjs 파일.xlsx… [--no-xsd]`. 작은 파일 100~200ms.

| 묶음 | 검사 |
| --- | --- |
| 압축 | `unzip -t`, 직접 CRC·크기 대조, 이름 중복(대소문자 무시)·역슬래시·앞 슬래시, 압축 방식, 암호 |
| XML | 적격성(`xmllint --noout`), XSD(sml·dml·OPC, 위의 전처리 뒤) |
| 내용 종류 | 모든 부분이 Default 또는 Override로 등록, Override가 실제 부분을 가리킴, workbook 종류 |
| 관계 | 관계 파일의 주인 존재, 대상 존재, Id 유일, 부분 XML의 `r:id`·`r:embed` 등이 관계에 있음, 어디서도 가리키지 않는 부분(경고) |
| 통합 문서 | 시트 1장 이상·보이는 시트 1장 이상, 이름 규칙(1~31자, `: \ / ? * [ ]` 금지, 앞뒤 `'` 금지, 대소문자 무시 유일), `sheetId` 유일 |
| 서식 | `count` = 실제 수, `fontId`·`fillId`·`borderId`·`xfId` 범위, `numFmtId` 내장이거나 정의됨·유일, `fills[0..1]` 예약(경고), 서식 수 상한 |
| 공유 문자열 | `uniqueCount` = `si` 수, `count` = 실제 참조 수(경고) |
| 시트 | 자식 순서, 행 오름차순·유일·≤ 1,048,576, 셀 열 오름차순·유일·≤ XFD, 셀 주소의 행 = 행 번호, `s` 범위(셀·행·열), `t="s"`의 번호 범위, 숫자 꼴, 참·거짓 0/1, 오류 값 이름, `col` 범위·겹침·너비, `ht` 범위, 병합 겹침·한 칸·`count`, dimension(정보), `tabSelected` 여러 장(경고) |

- 실제 Excel 견본에 돌리면 오류 0(깨진 `picture.xlsx`만 오류) [측정].
- **변이 시험**: 멀쩡한 파일을 한 군데씩 망가뜨린 19가지(서식 번호 범위 밖, 문자열 번호 범위 밖, 내용 종류 누락, 없는 부분을 가리키는 Override, 대상 없는 관계, 관계에 없는 `r:id`, 병합 겹침, 요소 순서, 행 번호 중복, XML에 못 쓰는 글자, count 불일치, `fontId` 범위 밖, 정의 없는 `numFmtId`, 시트 이름 중복·금지 글자, `uniqueCount` 불일치, 참·거짓 값, 숫자 아닌 숫자 셀, 바이트 손상)를 **모두 잡았다** [측정: `node mut.mjs`].

### 8.3 openpyxl

- 우리 코드와 무관한 두 번째 파서로 쓴다. `py/dump.py 원본 결과`가 셀마다 값·형식·글꼴·채움·정렬·테두리와 병합·너비·높이·날짜 기준을 비교한다. `data_only=True`로 원본의 저장된 수식 결과를 읽으므로 "수식이 값으로 바뀌었는가"도 본다.
- 한계: Strict 파일을 못 읽는다. Excel보다 너그러운 데도 있고(관계 없는 부분) 엄한 데도 있다(모르는 속성에 예외). **Excel의 대역이 아니다.**
- 10만 × 20 파일을 읽기 전용으로 훑는 데 6.5초, 행 100,000·셀 2,000,000 [측정].
- CI에 Python 의존을 넣는 것은 권하지 않는다. 조사·수동 확인용으로 둔다.

## 9. 쓰기 성능 [측정]

조건: 10만 행 × 20열 = 200만 셀. 숫자 9열(그중 4열은 `#,##0.00` 서식), 날짜 1열, 되풀이되는 글자 5열, 줄마다 다른 글자 4열(고유 문자열 400,052개), 참·거짓 1열. 모델은 셀마다 객체 하나(시험용 구조). 시트 XML 72.2MB + 공유 문자열 17.5MB → zip 14.8MB.

방식: 2,000행마다 XML 글자를 만들어 `TextEncoder`로 바꾸고, CRC32를 이어 계산하면서 `CompressionStream("deflate-raw")`의 writer로 넘긴다. 압축된 쪽은 `new Response(readable).arrayBuffer()`로 미리 읽기 시작해 둔다(안 그러면 backpressure로 멈춘다). 조각마다 `setTimeout(0)`으로 양보한다.

| 환경 | 방식 | 쓰기 시간 | 한 번에 멈추는 최대 | 메모리 |
| --- | --- | --- | --- | --- |
| Node 24.22.1 | 2,000행 조각 + 공유 문자열 | 2,068ms(다른 실행 1,920) | 50~85ms | 힙: 모델 205MB → 최대 353MB. RSS 최대 553MB |
| Node | 500행 조각 | 2,094ms | 36ms | 힙 최대 343MB, RSS 552MB |
| Node | inlineStr | 1,975ms | 71ms | 힙 최대 341MB, RSS 560MB |
| Node | 조각 없이 한 덩어리 | 2,545ms | **2,232ms** | 힙 최대 **801MB**, RSS 1,075MB |
| Chromium 159 | 2,000행 조각 + 공유 문자열 | 1,717ms(다른 실행 1,670) | 34ms | JS 힙: 모델 118MB → 최대 270MB. 렌더러 RSS 최대 653MB |
| Chromium | inlineStr | 1,676ms | 35ms, 프레임 간격 최대 41ms | JS 힙 최대 310MB, RSS 463MB |
| Chromium | 양보 없음 | 1,391ms | 프레임 간격 **1,172ms** | JS 힙 최대 284MB |
| WebKit 27.2 | 2,000행 조각 + 공유 문자열 | 1,565ms(다른 실행 1,580) | 32ms, 프레임 간격 최대 51ms | 렌더러 RSS 최대 578~727MB(JS 힙 API 없음) |
| WebKit | inlineStr | 1,403ms | 37ms, 프레임 간격 최대 61ms | RSS 최대 590MB |
| WebKit | 양보 없음 | 1,163ms | 그동안 rAF 0회 | RSS 최대 733MB |

- 단계별(Node, 95MB XML): 글자 만들기 739ms, UTF-8로 바꾸기 647ms, CRC32 203ms(469MB/s, 표 하나짜리 단순 구현). 압축은 다른 스레드에서 돌아 벽시계 시간에 거의 더해지지 않는다.
- 브라우저가 만든 압축 결과도 올바르다: Chromium·WebKit이 쓴 1,000행 파일을 Node로 가져와 검사기 통과, 10만 행은 페이지 안에서 다시 풀어 CRC 대조 통과(250~270ms).
- Node가 쓴 10만 행 파일: 검사기 통과(XSD 포함 8.6초), openpyxl이 100,000행·2,000,000셀을 읽음.
- 압축 결과 크기는 엔진마다 조금 다르다(WebKit 15.16MB, Chromium·Node 14.76MB).
- 재지 않은 것: `Blob` 만들기와 내려받기 시작, Web Worker 안에서의 쓰기, 실제 휴대폰, 화면(DOM)이 떠 있는 상태 [추정: Blob은 조각 배열을 그대로 넘기면 복사가 없다].
- 해석: 스펙의 "30초 안에 받는다"는 이 Mac에서 여유가 크다. 메모리는 모델(118~205MB)이 쓰기(약 150MB)와 같은 크기라, 줄일 곳은 모델 구조다(쓰기 쪽이 아니다).

## 10. 권고

### 10.1 쓰기 전략

1. **허용 목록으로 새로 짓는다.** 가져오는 것은 styles(덧붙이기)와 theme뿐. 시트 관계·`docProps`·`calcChain`·이름 정의는 쓰지 않는다.
2. **styles는 원문을 두고 끝에 덧붙인다.** 번호는 실제 자식 수로, 같은 항목은 다시 쓰고, `xf`는 원문을 복제해 번호만 바꾼다. Strict 네임스페이스는 Transitional로 바꿔 싣거나 거절한다(계획에서 결정).
3. **공유 문자열은 쓸 때마다 새로 만든다**(`Map`으로 중복 제거). 리치 텍스트는 `<si>` 안쪽 원문을 들고 다닌다.
4. **조각으로 흘려 쓴다.** 500~2,000행마다 인코드 → CRC 이어 계산 → `CompressionStream` writer, 조각마다 양보와 진행 알림. 한 덩어리 문자열은 만들지 않는다(멈춤 2.2초, 힙 2배).
5. zip은 method 8, flags 0, `[Content_Types].xml` 먼저, 결과는 `Uint8Array` 조각 배열 → `Blob`.
6. 쓰기 직전에 모델을 검사해 **쓸 수 없는 것은 쓰기 전에 오류 코드로 돌려준다**: 시트 이름 규칙, 병합 겹침, 32,767자 초과, 유한하지 않은 숫자, 행·열 한계, 서식 수 상한.
7. `date1904`·`col` 범위와 `style`·`row`의 `s`·`sheetFormatPr`의 세 값은 모델이 원문 그대로 들고 있다가 쓴다.

### 10.2 레포 시험에 둘 견본

스펙의 결정("손으로 만든 최소 파일과 패키지의 쓰기 함수로 만든 파일")을 따른다. **내려받은 견본과 XSD는 레포에 넣지 않는다.**

- **손으로 만든 조각(시험 코드 안의 XML 글자를 패키지의 zip 쓰기로 묶는다)** — 실제 Excel이 쓰는 꼴을 본떠서:
  1. Excel 2016 꼴 머리: `mc:Ignorable`, `x14ac:dyDescent`, `xr:uid`, `spans`, `mc:AlternateContent`가 든 workbook·시트·styles
  2. 수식: 보통, `t="str"`, `t="b"`, `t="e"`, 공유 수식(본문 없는 `f`), 배열, `v` 없는 수식 + `calcChain.xml`
  3. 문자열: 리치 텍스트, `rPh`, `xml:space`, `_x000D_`, inlineStr, 빈 `<si/>`
  4. `date1904="1"` + 날짜 셀
  5. `col`의 범위·`style`, `row`의 `s customFormat`, 숨긴 행·열, 너비 0 열, `zeroHeight`, 그룹
  6. 병합 + 덮인 칸의 스타일 셀
  7. 테마 색 + tint, 색 번호, `indexedColors` 재정의
  8. 빠지는 것 한 벌: drawing(차트·그림) + 관계 + media, comments + vmlDrawing, table, 하이퍼링크(`r:id` 있는 것), 조건부 서식, 데이터 유효성, 이름 정의, 틀 고정, 자동 필터, `vbaProject.bin`, 차트 시트, 숨긴 시트
  9. 다른 도구 꼴: 들여쓴 XML, 속성 순서 뒤섞임, `true`/`false`, 작은따옴표 속성, 접두사 붙은 요소(`<x:worksheet>`), `r` 없는 셀·행
  10. Strict 네임스페이스
  11. 깨진 것: zip 아님, CFB 머리(암호·xls), `[Content_Types].xml` 없음, 잘린 zip, 번호 범위 밖 `s`·문자열 번호, 압축 폭탄
- **패키지의 쓰기 함수로 만든 파일**: 값 종류 전부, 서식 덧붙이기, 10만 행(속도 시험은 CI 밖에서).
- **선택**: 사용자가 준 실제 Excel 파일(한국어 Excel, 맑은 고딕). 받으면 가장 값진 견본이다.
- **레포 밖 말뭉치**: POI 견본 32개를 임시 폴더로 내려받아 왕복을 돌리는 스크립트(없으면 건너뜀). CI에는 넣지 않는다.

### 10.3 자동 시험으로 바꿀 호환 규칙

`check.mjs`의 XSD를 뺀 부분을 순수 JS 검사 함수로 옮겨 vitest에서 "쓴 파일은 언제나 이 규칙을 지킨다"로 건다(환경은 `node`·`jsdom` 둘 다 된다).

- zip: 이름 유일·`/` 구분·앞 슬래시 없음, `[Content_Types].xml`이 첫 항목, method 0/8, flags 0, CRC·크기 일치, zip64·암호 없음
- 내용 종류: 모든 부분 등록, Override는 있는 부분만, workbook은 `…sheet.main+xml`
- 관계: 대상 존재, Id 유일, XML의 `r:id`는 모두 관계에 있음, 시트에 `r:id` 없음
- XML: 못 쓰는 글자 없음(제어 문자 → `_xHHHH_`, CR → `_x000D_`, `_xHHHH_` 글자 → `_x005F_`), 이스케이프, 앞뒤 공백 → `xml:space="preserve"`, 선언 없는 접두사 없음
- workbook: 시트 ≥ 1, 보이는 시트 ≥ 1, 이름 규칙, `sheetId`·`r:id` 유일, `tabSelected` 한 장, `date1904` 보존, `definedNames`·`calcPr` 없음
- 시트: 자식 순서, 행·열 오름차순·유일·한계 안, 셀 주소 = 자리, `s` < `cellXfs` 수, 문자열 번호 범위, 숫자는 유한, `t="b"`는 0/1, `f` 없음, 글자 ≤ 32,767, `sheetFormatPr`에 `defaultRowHeight`
- 병합: 겹치지 않음, 두 칸 이상, `count` 일치
- `col`: `min ≤ max ≤ 16384`, 오름차순·겹치지 않음, 너비 0~255, `hidden` 없음. `row`: `ht` 0~409.5, `hidden` 없음
- styles: 섹션 순서, `count` = 실제 수, 번호 범위, 사용자 `numFmtId` ≥ 164·유일, `fills[0..1]` 예약, **덧붙인 뒤 기존 항목 불변**
- 공유 문자열: `uniqueCount`·`count` 일치, 쓰이는 것만 들어 있음(지운 글자가 파일 전체 어디에도 없음), 중복 없음
- 개인 정보: `docProps` 없음, `absPath` 없음
- 왕복: 읽기 → 쓰기 → 읽기의 모델이 같음. 수식 셀이 값으로. 다시 읽은 파일의 "빠지는 것"이 비어 있음
- 규칙 함수: 일련번호 ↔ 날짜(1, 59, 60, 61, 1904), 날짜 형식 판별, theme 번호 순서, tint, 색 번호 표, 너비 ↔ px, pt ↔ px

### 10.4 사용자에게 직접 확인을 부탁할 것

`/tmp/claude-501/dds-review/sheet/write/excel-check/`의 파일을 Excel(가능하면 Windows 한국어판과 Mac판 둘 다)로 연다. 볼 것은 **복구 창이 뜨는가**와 아래 항목이다. 규칙마다 파일을 나눴으니, 뜨는 파일 번호를 알려 주면 원인이 좁혀진다.

| 파일 | 볼 것 |
| --- | --- |
| `1-기본.xlsx` | 열리는가(`docProps`·테마 없는 최소 구성). 3행: 날짜 2026-12-24 두 가지(사용자 형식과 내장 14), 25.60%, 1,234,567, 1,234.500. 4행: 굵게·기울임·취소선·밑줄·빨강 글자·노랑 배경·가운데·줄바꿈. A6:C7 병합. 9행 높이 40. A열 너비 30 |
| `2-글자-가장자리.xlsx` | 앞뒤 공백, 줄바꿈, CR, 제어 문자, `_x0041_ 글자 그대로`, 32,767자 셀 |
| `3-숫자-가장자리.xlsx` | 1E+21, 1E-7, 0.30000000000000004, 9.99999999999999E+307, 2.2251E-308 |
| `4-숫자-Excel-한계-밖.xlsx` | 1.7976931348623157E+308과 5E-324. 복구 창이 뜨면 쓰기 전에 막아야 한다 |
| `5-1904.xlsx` | 1904-01-01, 1904-01-02, 2026-12-24로 보이는가 |
| `6-inlineStr.xlsx` | inlineStr로 쓴 글자 |
| `7-시트-이름.xlsx` | `값 & <1> "따옴표"`, `Data'x`, 31자 이름 |
| `8-왕복-수식325개-1904.xlsx` | 원본 `NumberFormatTests.xlsx`와 값·형식이 같은가(수식은 값으로) |
| `9`~`12-왕복-…-빠짐.xlsx` | 차트·메모·하이퍼링크·피벗·표·매크로가 빠진 파일이 복구 창 없이 열리는가 |
| `13-서식-덧붙임.xlsx`, `14-테마색-덧붙임.xlsx` | 원래 시트의 모양이 그대로이고 "덧붙임" 시트의 새 서식이 보이는가 |
| `15-Strict에서-바꿈.xlsx` | Strict 원본을 Transitional로 바꿔 쓴 것 |
| `16-WebKit이-압축.xlsx`, `17-Chromium이-압축.xlsx` | 브라우저가 압축한 zip |
| `18-10만행.xlsx` | 10만 × 20이 열리는가, 얼마나 걸리는가 |

그 밖에 부탁할 것:

1. **실제 업무 파일 2~3개**(한국어 Excel로 저장, 맑은 고딕, 병합·색·날짜 포함)를 시험 자료로 받을 수 있는가. 레포에 넣어도 되는지도.
2. 그 파일을 화면에 띄웠을 때 **열 너비·행 높이·테마 색(밝게/어둡게)** 이 Excel과 비슷해 보이는가(px 환산과 tint는 추정이다).
3. 받은 파일을 Excel에서 **다시 저장**해도 문제가 없는가(Excel이 조용히 고치는 것이 있는지).
4. 결정: Strict 파일을 바꿔서 받을지 거절할지. 숨긴 시트를 보이게 쓸지. 리치 텍스트를 원문째 유지할지. "빠지는 것" 수를 읽을 때 기준으로 둘지.

## 11. 재현 명령

```sh
cd /tmp/claude-501/dds-review/sheet/write
node check.mjs dl-samples/*.xlsx                 # 검사기를 실제 Excel 파일에
node rt.mjs dl-samples/*.xlsx dl-samples2/*      # 왕복 + openpyxl 비교 + 빠지는 것 목록
node tests.mjs                                   # styles 덧붙이기 · 값 종류 · 날짜·색·너비 규칙 (143 단언)
node mut.mjs                                     # 검사기 변이 시험 19건
node strict.mjs sample.strict.xlsx SampleSS.strict.xlsx
node leak.mjs                                    # 지운 글자·이름·경로가 남는지
node zipinfo.mjs dl-samples/Booleans.xlsx out/val-1900.xlsx
node bench-node.mjs rows=100000 phases=true verify=true out=out/b100k.xlsx
node bench-node.mjs rows=100000 inline=true
node bench-node.mjs rows=100000 chunkRows=1000000000 yieldEach=false
node build-bench.mjs && node bench-browser.mjs all 100000   # 브라우저를 띄우므로 샌드박스 밖에서
./venv/bin/python -I py/big.py out/b100k.xlsx
./venv/bin/python -I py/dump.py 원본.xlsx 결과.xlsx
node node_modules/vitest/vitest.mjs run --config vitest.config.mjs   # jsdom·node 환경에서 zip 쓰기·읽기
node probes.mjs                                  # excel-check/ 다시 만들기
```

시험 코드(전부 버릴 것): `zip.mjs` 94줄(CRC32·zip 쓰기·읽기), `xlsx.mjs` 216줄(읽기·쓰기·styles 덧붙이기), `rules.mjs` 66줄(날짜·색·너비), `check.mjs` 201줄(검사기), `py/dump.py` 42줄(openpyxl 비교). 시험·측정 스크립트까지 합치면 약 970줄이다.

## 12. 하지 못한 것과 한계

- **Excel로 열어 보지 못했다.** 이 보고서의 호환 규칙은 XSD·견본 관찰·openpyxl·기억에 기댄다. `excel-check/`의 확인이 끝나야 확정된다.
- Quick Look(`qlmanage`)은 샌드박스에서 막혔다. Numbers로도 열어 보지 않았다.
- 시험 리더는 정규식이라 접두사 붙은 요소를 못 읽는다. 그런 견본도 없었다.
- 견본에 없어서 시험하지 못한 것: 자동 필터, 스레드 메모, 외부 연결, 테마에 딸린 그림, Strict의 `t="d"` 날짜 셀, 계산된 적 없는 수식.
- 열 너비 px 환산, tint, 한국어 내장 날짜 형식(27~36, 50~58), Excel의 숫자 한계와 서식 수 상한은 기억에 기댄 추정이다.
- 성능은 M4 Mac의 headless 브라우저 값이다. 휴대폰과 Worker 안에서는 재지 않았다.
- XSD와 POI 견본의 재배포 조건은 끝까지 확인하지 않았다. 그래서 레포에 넣지 않기를 권했다.
