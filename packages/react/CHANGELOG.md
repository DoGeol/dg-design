# @dg-design/react

## 0.46.0

### Minor Changes

- a2e245c: DataTable에 `matchText`를 더했다. 글자 필터가 맞는지 보는 방법을 바꾼다. `@dg-design/toolkit/hangul`의 `matches`를 그대로 주면 초성과 한/영을 잘못 놓고 친 말로도 찾는다
  
  - `react`는 `toolkit`에 의존하지 않는다. 쓰는 앱만 설치한다
  - Select·MultiSelect·Command의 `filter`에 초성 검색을 잇는 예제를 안내에 더했다

### Patch Changes

- 54dd499: 부품의 CSS가 안에 쓴 부품의 CSS보다 늘 뒤에 실리게 했다. 명시도가 같은 규칙이 부딪치면 바깥 부품이 이긴다. 지금 화면의 모양은 바뀌지 않는다
- 409ac58: Safari에서 DataTable의 펼친 행이 표보다 8px 넓어 좁은 목록이 옆으로 밀리던 것을 고쳤다. 0.45.1에서 생긴 문제다

## 0.45.1

### Patch Changes

- 894cb57: 전체 코드를 다시 검토해 찾은 것을 고쳤다
  
  - Dialog·Sheet·Command: Safari에서 앱의 버튼이 상태(`open`)로 연 창을 닫으면 포커스가 페이지 맨 위로 가던 것을 누른 버튼으로 돌려보낸다
  - Collapsible·Accordion: Safari에서 펼친 영역 가장자리에 붙은 버튼의 포커스 링이 잘리지 않는다
  - Chat: 고대비 모드에서 대화의 위아래 끝을 흐리지 않는다
  - Sortable.Group: 카드가 많은 보드에서 끌기가 덜 끊긴다. 카드 300장에서 한 단계에 드는 시간이 절반 아래로 줄었다
  - Chat: 글자가 이어져 나오는 동안 앱이 `memo`로 감싼 말풍선을 다시 그리지 않는다
  - 스크린리더에만 들리는 글의 비공개 클래스가 `.dds-sr-only` 하나로 바뀌었다

## 0.45.0

### Minor Changes

- ea3e660: 대화 화면 부품 `Chat`(`@dg-design/react/chat`)을 더했다.
  
  - `Chat.Log`는 맨 아래를 보고 있으면 새 글과 받아 적는 답을 따라가고, 위를 읽는 중이면 자리를 지키며 "새 메시지 3" 버튼을 띄운다. 지난 글을 앞에 더해도(`onReachStart`) 읽던 자리가 그대로다.
  - `Chat.Bubble status`는 쓰는 중(`writing`), 보내는 중(`sending`), 실패(`failed`)를 보인다. 실패하면 말풍선 아래에 "재전송"(`onRetry`)과 "삭제"(`onDelete`)가 작게 선다.
  - `Chat.Message`는 이어 보낸 글을 묶고, `Chat.Marker`는 날짜와 안내를 보인다.
- a1e8c29: 더 스크롤할 것이 있는 쪽 끝을 흐린다. `Tabs`, `ToggleGroup`, segmented `RadioGroup`, `Select`·`MultiSelect`·`TimeField`·`Command`의 목록, `Dialog`·`Sheet`의 본문에 적용했다. 끝에 닿거나 넘치지 않으면 흐리지 않고, 앱이 할 일은 없다. `Table`은 넘치지 않게 된 뒤에도 흐린 채로 남던 것을 고쳤다
- 7b5a079: 기다리는 동안과 입력하는 자리를 다듬었다.
  
  - 새 부품 `Image`(`@dg-design/react/image`). `ratio`나 `width`·`height`로 자리를 먼저 잡고, 받는 동안은 스켈레톤을, 받지 못하면 아이콘과 `alt`(또는 `fallback`)를 보인다.
  - `Tabs.Root lazy`: 탭을 처음 열 때 내용을 그린다. 한 번 연 탭은 남는다.
  - `Tabs.Trigger count`: 이름 뒤의 건수. 100부터 `99+`고 0이면 자리만 남긴다. 숫자가 생기고 사라져도 옆 탭이 밀리지 않는다. 모양은 `Tabs.Root countVariant`(`badge` 기본, `text`)로 고른다.
  - `TextArea`의 `startActions`·`endActions`: 상자 안 아래쪽 줄에 버튼을 둔다. `showCount`의 글자 수도 그 줄에 선다.
  - `AppShell.NavPending`: 메뉴를 누른 뒤 다음 화면이 뜰 때까지 도는 표시. 건수 위에 얹혀 아무것도 밀지 않고, 0.1초 안에 끝나면 보이지 않는다.

## 0.44.2

### Patch Changes

- bca1471: 목록의 이름과, 앱이 전환을 준 창의 끌기를 고쳤다.
  
  - `Select`·`MultiSelect`: 목록과 검색 입력, Sheet의 이름이 트리거의 이름과 같다. 그동안은 화면 낭독기가 고른 값을 이름으로 읽거나 이름 없이 읽었다
  - `Sheet`·`Toast`: 앱이 `transition`을 줘도 끌 때 손에 붙어 다닌다

## 0.44.1

### Patch Changes

- f33ca65: 끄는 도중에 모양이 깨지던 곳을 고쳤다.
  
  - `Sortable`: 앱이 항목에 `transition`을 줘도 손에 붙어 다닌다. 보드에서는 카드가 출렁였다
  - `Sortable`: 앱이 항목에 배경·그림자를 줘도 뜬 모양이 된다. 칠한 색과 모서리, 테두리는 지키고, 비치는 항목은 면을 채운다. 다크와 고대비 모드에서도 경계가 보인다
  - `Sortable.Group`: 칸에 `isolation`이나 `backdrop-filter`가 있어도 카드가 옆 칸 위로 지나간다
  - Safari에서 보드 카드, 표의 열 폭, Sheet 손잡이를 끌 때 지나가는 글자가 선택되지 않는다
  - 표의 열 폭, 차트 구간, 달력 기간을 마우스로 끌 때 키보드용 초점 링이 나타나지 않는다. 이어서 키를 누르면 보인다
  - `Popover`: Safari의 기본 설정에서 Tab으로 나가도 닫힌다
  - `Field`: 모바일에서 `Switch`·`Checkbox`와 설명 사이가 벌어지지 않는다. 누르는 자리는 44 그대로다
  - `MultiSelect`: Sheet에서 만들지도 고르지도 않은 글자가 남았으면 "완료"가 한 번 알리고, 다시 누르면 닫는다
- c1f9730: `DataTable`: 정렬만 있는 `list` 표가 좁은 폭에서 목록이 될 때 빈 머리글 행이 남지 않는다

## 0.44.0

### Minor Changes

- 8cd5f92: 다른 부품과 나란히 둘 때 어색하던 곳을 다듬었다.
  
  - `Table.Root`와 `DataTable`에 `framed`를 더했다. 표를 카드처럼 테두리와 둥근 모서리로 감싼다. 회색 바탕에 바로 놓는 표에 쓴다.
  - `List.Root`에 `flush`를 더했다. `Card` 안에 넣은 목록의 글자가 카드 제목과 같은 줄에서 시작한다. `marginInline`으로 직접 당기던 곳을 바꾼다.
  - **ToggleGroup의 꺼진 항목이 필터 칩처럼 솟은 면을 갖는다.** 체크 자리를 좌우로 나눠 비워 글자가 가운데에 온다. 항목 사이 간격은 4에서 6이 됐다.
  - 옆으로 넘치는 표는 더 있는 쪽 끝이 흐려진다. 고정 열이 있는 쪽은 흐리지 않는다. 스크롤에 묶인 애니메이션이라 시간이 지나도 끝나지 않는다. 화면 시험에서 `document.getAnimations()`가 모두 끝나기를 기다린다면 `timeline instanceof DocumentTimeline`인 것만 기다린다.
- 0238765: 화면마다 손으로 만들던 제목 줄, 글자 링크, 창의 닫기 단추를 더했다.
  
  - `Heading` — 페이지(24, 모바일 22)·묶음(18)·카드(16) 제목 줄. 건수, 설명, 오른쪽 행동을 받고 좁으면 행동이 아래로 내려간다.
  - `TextLink` — 글 속 링크(늘 밑줄)와 홀로 선 링크. `arrow="back"`·`"forward"`로 되돌아가기와 "모두 보기"를 그린다.
  - 내용 없는 `<Dialog.Close />`·`<Sheet.Close />`가 X 단추(이름 "닫기")를 그린다. `Toolbar` 끝이나 제목 옆에 둔다. 내용이나 `asChild`를 준 곳은 그대로다.
  - 토큰: `--dds-font-size-title-page`·`-section`·`-card`와 같은 이름의 `line-height`, `--dds-letter-spacing-title`(Tailwind `tracking-title`).
  - `AppShell`의 메뉴를 닫는 단추도 같은 모양이 됐다.
- 4b8d2af: 모바일 밀도의 크기를 맞추고, 두 칸 폼과 고대비 모드를 고쳤다.
  
  - **모바일 밀도에서 입력이 56px에서 44px로 줄고 버튼은 40px에서 44px로 커진다.** `xsmall`·`small`·`medium` 입력(TextField·TextArea·Select·MultiSelect·DatePicker·NumberField·TimeField·ColorField)과 `medium` 크기의 Button·ToggleGroup·칸 고르기가 44이고, `large`는 모두 52다. 입력 모서리는 14에서 12가 됐다. 한 줄에 놓으려고 `--dds-size-field-height`를 덮어쓴 곳이 있으면 지운다.
  - `Field`를 `1fr 1fr` 격자에 두면 입력이 줄지 않고 칸을 밀어내던 것을 고쳤다.
  - 고대비 모드(`forced-colors`)에서 구분선이 사라지고, 켜진 필터와 꺼진 필터가 똑같아 보이고, Alert·Badge·Chip·Tooltip의 경계와 입력 포커스가 보이지 않던 것을 고쳤다.
- 436d48a: 지표 부품과, 좁은 화면에서 목록이 되는 표를 더했다.
  
  - `Stat` — 지표의 이름, 큰 값, 앞 기간과의 차이(화살표와 색 글자), 추세선 자리. 차이의 색은 방향이 아니라 앱이 주는 `intent`가 정한다.
  - `DataTable` 열의 `list`(`"title"`·`"meta"`·`"end"`) — 표의 폭이 576px보다 좁으면 행이 두 줄 목록이 된다. 고르기·열기·펼치기·필터·정렬이 그대로 되고, 정렬은 머리글 대신 버튼 하나로 고른다. CSS로만 바뀌어 서버에서 그린 첫 화면부터 목록이다. `list`를 주지 않은 표는 그대로다.
  - `labels`에 `selected`·`sortList`·`sortOption`·`sortNone`이 생겼다. `DataTableLabels`를 모두 채운 객체를 만들어 쓰던 곳은 네 개를 더해야 한다.

## 0.43.1

### Patch Changes

- 0a85a2d: CSS가 실리는 순서에 따라 모양이 달라지던 네 곳을 고쳤다. 부품을 하위 경로로 불러오는 앱에서 나타났다.
  
  - `AppShell`: 넓은 화면의 상단바에도 메뉴 버튼이 보였다
  - `DropdownMenu`·`ContextMenu`: 하위 메뉴를 여는 항목의 화살표가 글자만큼 짙었다
  - `PropertyField`: `Select`보다 먼저 불러오면 비활성 칸의 배경이 줄 전체에 칠해졌다
  - `Sheet`: `Dialog`보다 나중에 불러오면 손잡이가 있는 `side="top"` 작업형의 위쪽에 빈 여백이 생겼다

## 0.43.0

### Minor Changes

- 813bcd6: 앱이 디자인 시스템을 우회해 직접 만들던 다섯 곳에 선택 기능을 넣었다. 켜지 않으면 지금과 같다.
  
  - **`Toast.Provider placement`**: `auto`를 주면 모바일 밀도에서 위에 뜬다. 휴대폰에서 아래에 고정한 버튼을 가리지 않는다. `top`이면 늘 위쪽 가운데다
  - **`Dialog.Root presentation`**: `auto`를 주면 모바일 밀도에서 아래에서 올라오는 창이 된다. 창을 두 벌 만들지 않아도 되고, 열려 있는 동안에는 모양이 바뀌지 않아 적던 내용이 남는다
  - **`Alert variant="plain"`**: 색 면 없이 왼쪽 선만 긋는다
  - **`StatePanel variant="inline"`**: 글 오른쪽에 버튼을 두어 목록의 한 행 높이로 줄인다. 좁은 카드에서는 버튼이 아래로 내려간다
  - **`FilterToolbox.Root flush`**: 끝에 둔 ghost 버튼의 글자를 묶음 끝에 맞춘다. `flush`를 준 표 위에서 표의 끝과 같은 세로줄이 된다
- ed57f80: 앱의 틀을 잡는 `AppShell`을 더했다.
  
  - 상단바, 메뉴, 본문의 자리와 "본문으로 바로 가기"를 맡는다. 스크롤은 페이지가 하고 상단바와 메뉴는 붙어 있는다
  - **`menu="list"`**(기본): 메뉴가 많은 관리 화면용. 좁은 화면에서 왼쪽 서랍이 되고 메뉴 버튼이 저절로 생긴다
  - **`menu="icon"`**: 메뉴가 다섯 개까지일 때. 좁은 화면에서 아래 탭이 된다
  - 표의 붙는 머리글, `#주소`로 찾아간 곳, 키보드로 옮긴 포커스가 상단바와 아래 탭에 가리지 않는다
- a3121e8: 검토하며 찾은 결함을 고치고, 날짜 부품의 기본 언어를 다른 부품과 맞췄다.
  
  - **`DatePicker`·`DateRangePicker`·`Calendar`·`RangeCalendar`의 기본 언어가 한국어다.** 전에는 `locale`을 주지 않으면 "No date selected"처럼 영어였다
  - **`Tooltip`**: Dialog·Sheet·Popover 안에서 Escape를 누르면 툴팁만 닫힌다. 전에는 아래 창까지 닫혔다
  - **`Select`·`MultiSelect`**: 옵션을 컴포넌트로 감싸도 열기 전부터 고른 값의 이름이 보인다. 전에는 비어 보이거나 값이 그대로 보였다
  - **`Checkbox`**: `checked`를 앱이 쥐고 있으면 눌러도 `indeterminate` 표시가 앱이 준 대로 남는다
  - **`Popover`**: 이름을 주지 않으면 트리거의 이름으로 읽힌다
  - **`CopyButton`**: 복사하는 동안에도 포커스를 지킨다
  - **`Button`**: `asChild`의 자식에 `aria-label`을 주면 `iconOnly` 경고가 나오지 않는다
  - **`Table`·`DataTable`**: 창 안에서 칸이 한 글자 폭까지 눌리지 않고 가로로 스크롤한다
  
  달라지는 점:
  
  - 날짜 부품을 영어로 쓰던 앱은 `locale="en-US"`를 적는다
  - 툴팁이 떠 있을 때 Escape로 창을 닫으려면 두 번 누른다
  - 고른 값의 이름을 모르는 동안에는 닫힌 `Select`도 옵션을 문서 밖에 한 번 그린다. 감싼 컴포넌트가 그려질 때 자료를 불러온다면 그때 불러온다
- a97d288: `Sortable`이 목록 사이로도 옮긴다. 라이브러리 없이 칸반 보드를 만들 수 있다.
  
  - **`Sortable.Group`**: 여러 `Sortable.Root`를 묶는다. `Root`마다 `list`를 주면 `onMove({ list, index }, { list, index })`가 한 번 불린다. 마우스는 카드 어디든, 손가락은 손잡이로만 끈다
  - 놓일 자리는 점선으로 벌어지고, 손잡이에서 네 방향 화살표로도 옮긴다. 폭이 좁아 가로로 넘기는 보드는 끝으로 끌면 저절로 넘어간다
  - **`moveBetween`**: 옮긴 새 묶음을 만든다
  - **`useSortableMoves`**: 항목 메뉴에 넣을 "위로 이동", "‘진행 중’ 목록으로 이동" 목록을 준다. 한 목록에서도 쓸 수 있다
- 45cbb73: 시각만 받는 `TimeField`를 더했다.
  
  - `930`, `14:17`, `오후 3시`처럼 쳐도 되고, 정한 간격의 목록에서 골라도 된다. 값은 `"14:30"`이다
  - 끝 시각 칸에 `startTime`을 주면 그보다 늦은 시각만 받고, 목록에 걸리는 시간이 함께 보인다
  - 화면에 보이는 모양은 `locale`과 `hourCycle`을 따른다(기본 `ko-KR`)

### Patch Changes

- 45cbb73: 펼쳐 둔 토스트와 함께 `Toast.Provider`가 사라지면 0.1초 뒤에 도는 타이머가 남던 문제를 고쳤다. 앱의 시험이 끝난 뒤에 돌아 `window is not defined`로 실패할 수 있었다.

## 0.42.0

### Minor Changes

- 3cafd03: 부품 일곱 곳의 움직임을 다듬었다. 고칠 코드는 없다.
  
  - **입력 오류 문구**가 위에서 살짝 내려오며 나타난다
  - **툴팁**: `Tooltip.Provider` 안에서 이웃으로 옮기면 앞의 툴팁이 바로 사라지고 새 툴팁이 움직임 없이 선다. 전에는 매번 다시 튀어나오고 둘이 잠깐 겹쳤다
  - **상태 아이콘**: 토스트를 `update`하거나 코드를 복사하면 아이콘이 겹쳐서 바뀐다
  - **끝을 모르는 `Progress`**가 늘었다 줄며 지나간다
  - 누르는 **카드**는 살짝 줄고, 잡은 **슬라이더** 손잡이는 커진다
  - **`TableOfContents`**의 표시선이 다음 항목으로 미끄러진다
  - **`NotificationBadge`**가 새로 생기거나 늘 때 튀어나온다
  
  움직임 줄이기를 켠 사용자에게는 이동과 크기 바뀜을 빼고 보인다.
  
  달라지는 점: `Provider` 안에서는 이웃 툴팁이 열리는 순간 앞의 툴팁에 `onOpenChange(false)`가 온다. 전에는 `closeDelay`만큼 늦게 왔다.

## 0.41.0

### Minor Changes

- e7da98e: DatePicker·DateRangePicker·Calendar·RangeCalendar에서 `react-aria`와 `react-stately`를 뺐다. 화면과 조작은 그대로이고, 함께 설치되던 패키지가 줄고 묶음이 작아진다(gzip: date-picker 59KB → 36KB, calendar 33KB → 11KB).
  
  달라지는 점:
  
  - **화면 낭독기가 읽는 "오늘"·"선택됨"·기간 문구는 한국어와 영어만 들어 있다.** 다른 언어는 영어로 읽힌다. `messages`에 `today`·`selected`·`selectedRange` 등을 넘기면 바뀐다. 날짜와 요일은 지금처럼 `locale`을 따른다
  - `Calendar`·`RangeCalendar`에도 `messages`가 생겼다
  - 이미 고른 기간의 시작이나 끝을 한 번 누르면 거기서 새 기간을 고르기 시작한다. 전에는 그 하루짜리 기간으로 바로 확정됐다
  - 기간을 고르는 중에 오른쪽 버튼으로 눌러도 끝나는 날로 잡히지 않는다
  - 태국어·페르시아어에서 날짜 이름의 연도와 날짜가 칸에 보이는 숫자와 같다(그레고리력)
- eba2664: 불러오는 화면을 새로 다듬었다.
  
  - **`SkeletonGroup`**: 불러오는 영역 하나를 맡는다. 0.2초 안에 끝나면 자리를 보이지 않고, 한 번 보이면 적어도 0.4초는 둔다. 내용으로 바뀔 때 겹쳐서 옅어지고, 화면 낭독기에는 `label`을 읽어 준다
  - **`SkeletonText`**: 놓인 곳의 글자 크기와 줄 높이를 따르는 줄이다. 글이 와도 아래가 밀리지 않는다
  - 빛의 움직임을 셋 중에서 고른다. 묶음을 지나는 한 줄기 빛 `wave`(기본), 함께 숨쉬기 `pulse`, 칸마다 지나는 `shimmer`. `<html data-dds-skeleton="pulse">`처럼 바깥에 적으면 표와 차트까지 함께 바뀐다
  - **차트에 `loading`이 생겼다.** 보일 값이 없으면 차트 모양으로 자리를 그리고, 값이 있으면 그대로 두고 이어서 바뀐다
  
  달라지는 점:
  
  - `Skeleton`의 바탕이 한 단계 짙어졌고, 빛은 어두운 띠 대신 밝은 띠가 1.7초에 한 번 지나간다
  - `DataTable`의 Skeleton도 0.2초를 기다렸다가 보이고 적어도 0.4초는 있다. 보이던 행은 그 0.2초 동안 그대로 있다. `loading`을 켜자마자 Skeleton을 찾는 시험은 기다리게 고친다
  - 직접 만든 `ChartMessages` 전체를 넘기는 코드는 `loading`을 더한다. `messages`로 일부만 넘기면 그대로 된다

## 0.40.0

### Minor Changes

- 6a815e5: - New `Command`: a command palette, the search window people open with a shortcut to move between screens or run actions. It filters as you type (including Korean that is still being composed), and `Command.Item asChild` turns an item into a link. Your app registers the shortcut; the usage guide has the hook.
  - Tab no longer leaves an open modal. In `Dialog`, `Sheet`, and `Select`, `MultiSelect` and date pickers shown as a sheet, Tab on the last control now goes back to the first one instead of the browser's address bar. Toasts shown over the modal stay reachable. Popovers and menus still close on Tab as before.
  - Fixed: in Safari, Option+Tab out of a `Popover`, date picker or table filter now closes it. Before, focus left and the panel stayed open.
  - Shortcuts such as ⌘K and ⌘S pressed inside the search input of `Select` and `MultiSelect` now reach your app.
- 996fba6: - `DataTable`: `resizable` lets people change column widths by dragging the header edge, or with the arrow keys (8px a press). Double-click or Enter puts one column back. Keep the widths with `columnWidths`, `defaultColumnWidths` and `onColumnWidthsChange`, which runs once per drag. Leftover width goes to an empty cell, so other columns stay put. Touch devices show no handles.
  - `DataTable`: `renderExpanded` adds an arrow to each row and shows its content underneath. Return `null` for rows that have none. `expandedKeys`, `defaultExpandedKeys` and `onExpandedKeysChange` work like row selection. It cannot be combined with `virtual`.
  - New `labels`: `resizeColumn` and `expandRow`. New type `DataTableColumnWidths`.
  - If you wrap `DataTable` with `Partial<Omit<DataTableProps<T>, …>>`, omit `renderExpanded` too, or the `virtual` check reports a type error.
- 5d6c9d8: - `DataTable` can keep its header in view. `maxHeight` scrolls inside the table, and `stickyHeader` sticks the header to the page (set `--dds-data-table-sticky-top` to the height of your fixed app bar). While a `stickyHeader` table is too wide for its container, it scrolls sideways and the header does not stick.
  - `DataTable` rows can open. Give the column that holds a link `rowAction`, and a click anywhere in the row presses that link (Cmd, Ctrl and middle clicks open a new tab). To open a panel or dialog, pass `onRowOpen`; the table adds a button at the end of each row for keyboard and screen reader users. Clicks on checkboxes, buttons, menus and links inside the row, and text selection, do not open it.
  - `rowLabel` sets the row name used in checkbox and open button labels, instead of `rowKey`.
  - Skeleton rows now match the height of the rows they replace.
  - If you wrap `DataTable` and spread `Partial<Omit<DataTableProps, ...>>`, also omit `maxHeight` and `stickyHeader`: the types allow only one of `virtual`, `maxHeight` and `stickyHeader`.
  - Fixed: the spacing inside a `Select` or `MultiSelect` shown as a sheet no longer depends on the order your bundler puts the CSS in.
- 0e8e14c: - New `useListMotion` (`@dg-design/react/list-motion`): attach the returned ref to the element that holds your items. Added items fade in, removed items fade out in place, and the rest move to their new spots. `List.Root` and `Sortable.Root` take `motion="auto"` for the same effect (off by default), and the chips of a searchable `MultiSelect` always use it. Nothing moves when more than five items change at once.
  - Calendars slide in the direction you page when you click the arrow buttons. Keyboard use stays instant.
  - `Tabs` fades in the new content when you pick a tab with a mouse or finger. `motion="none"` turns this off together with the underline.
  - `Toast`: two or more toasts now stack, with the latest in front. Hover, focus or tap to spread them; none close while spread. If any toast has an `action` or is `critical`, all stay spread as before.
  - All of these only fade when the user prefers reduced motion.
  - Fixed: the drag handle cursor in `Sortable` and the arrow color in `TableOfContents` no longer depend on the order your bundler puts the CSS in.
- 2bd4e38: - New `Sortable`: a vertical list that people reorder by dragging a handle (mouse or touch), with arrow keys on the handle, or with move buttons. It has no external drag library. `onMove(from, to)` asks your app to change the order, and `moveItem` returns the new array.
  - New `DescriptionList`: name and value pairs for read-only details. `layout="inline"` puts names on the left, `layout="stacked"` puts names above values in as many columns as fit.
  - New `Calendar` and `RangeCalendar`: always-visible calendars for picking one day or a period. `getDayNote` marks days that have something and reads the note to screen readers. They use the same calendar as `DatePicker`, without the popover and sheet.
  - `ToggleGroup` no longer uses `react-aria`. A page that uses it without `DatePicker` loads about 11 KB less (gzip). The API is the same. Two small behaviors changed: left and right arrows follow the layout direction (`dir="rtl"`) instead of the browser language, and a click on an item now bubbles to its parents like any other button.

## 0.39.0

### Minor Changes

- 5817220: - `DataTable` has `hideCaption`: the table name is hidden on screen and still read by screen readers. Use it when a heading right above says the same thing.
  - `DataTable` and `Table.Root` have `flush`: no outer padding on the first and last cells, so text lines up with the page heading. Use it where the page and the table share the same background.
  - `NumberField` and `ColorField` have `messages`. Change only the texts you need. `NumberField`: `invalid`, `required`, `corrected`. `ColorField`: `invalid`, `required`, `pick`, `pickEmpty`.
  - In Korean, Japanese and Chinese, the accessible name of a day in the `DatePicker` and `DateRangePicker` calendar now has a space after the day number ("2026년 11월 1 일 일요일"), so it contains the number on screen as a word (WCAG 2.5.3). If your tests find a day by its full name, update that name.

## 0.38.0

### Minor Changes

- a900e7b: Upgrade together with `@dg-design/tokens` 0.16.0, or inputs lose their border and buttons lose their shadow. If you saved the CSS from `createTheme`, generate it again.
  
  - Inputs (`TextField`, `TextArea`, `Select`, `MultiSelect`, `DatePicker`) have the same border color on all four sides. The single dark edge looked like a separate line.
  - `Button` reads its gloss, edges and hover lift from tokens, so an area can use flat buttons without a class on each one. In dark mode `weak` and `outline` buttons now catch light on the top edge.
  - `ToggleGroup` has `size="xsmall"` (28px), to match `xsmall` buttons and inputs in the same row.
  - `StatePanel.Root` and `StatePanel.Loading` have `variant="plain"`: no background, no minimum height, aligned to the start, with a smaller title.
  - The month name in the `DatePicker` and `DateRangePicker` calendar is a heading for screen readers again.

## 0.37.0

### Minor Changes

- 91c55af: A new look: surfaces have real height, controls line up, and things move with a spring. Upgrade together with `@dg-design/tokens` 0.15.0. If you saved the CSS from `createTheme`, generate it again, or inputs and outline buttons lose their background and overlays open without motion.
  
  **Sizes that changed on desktop.** Controls with the same `size` name now have the same height: 28, 32, 40 and 48.
  
  - `Button`, `ButtonGroup`, `Pagination`: `small` 36 → 32. `Button` `large` 52 → 48. Mobile density keeps `Button` at 36 and 52.
  - `TextField`, `TextArea`, `Select`, `MultiSelect`, `DatePicker`: new `small` (32), `large` 52 → 48. Mobile density keeps 56 and 52.
  - `RadioGroup` segmented: 24, 28, 36, 44 → 28, 32, 40, 48.
  - `Checkbox` and `RadioGroup` medium marks 16 → 18, `Switch` medium 32×20 → 36×22, `FilterChip` medium 24 → 28, `Badge` 16, 20, 24 → 18, 22, 26, `Progress` 6 → 8.
  
  To go back, install `@dg-design/react` 0.36.0 and `@dg-design/tokens` 0.14.0 together.
  
  **Looks.**
  
  - Buttons and inputs are raised, switches and segmented controls sit in a groove, cards have a soft shadow, and dialogs, menus and toasts float. All shadows are gray.
  - Inputs show hover with a shadow instead of a darker border. Focus is the same 2px as before.
  - `Toast` uses the floating panel surface. The icon carries the intent color. With `icon={null}` nothing else shows the intent, so say it in the title.
  - `DataTable` paints its own surface, so the header and pinned columns no longer stand out on a gray page.
  - `PropertyField.Group` draws a card in both densities. Take it out of any `Card` you wrapped around it.
  - `SaveStatus` is a small pill with a soft background for each state. It is 24px high and about 16px wider.
  - `ResizeHandle` shows a raised grip on a groove. It still takes 4px in the layout.
  - `Tooltip`, `Spinner` and `Separator` follow the same light. `Icon` strokes are more even across 16, 20 and 24.
  - Labels and buttons use weight 600 instead of 700. Badges and table headers use 500.
  
  **Motion.**
  
  - Menus, popovers and select panels open from the trigger. Dialogs, toasts, switches, check marks, segmented controls and tab underlines use a spring. Closing still takes 150ms. With reduced motion only fades remain.
  - `Checkbox` and `RadioGroup` now animate in Safari when the label is clicked.
  
  Set the page background to `--dds-color-bg-layer-base` to see cards lift off the page. `--dds-color-bg-layer-default` still works.

## 0.36.0

### Minor Changes

- 7e65562: Make DatePicker values usable without another install, and improve typed entry.
  
  - `@dg-design/react/date-picker` now exports `parseAbsolute`, `parseDate`, `parseDateTime`, `parseZonedDateTime`, `today`, `now`, `getLocalTimeZone` and `toCalendarDateTime`. They are not in the root entry.
  - In Korean, the time field reads `19시`, `오후 3시` and `오후 7시 30분`. Text it cannot read gets its own message instead of the empty-field message.
  - When Apply is blocked, focus moves to the first field to fix. The error now shows on that field and describes it, instead of next to the buttons.
  - In a DatePicker with time, the date field in the panel is now labelled "Date" ("날짜") instead of repeating the picker's label. Change it with `messages.date`. Tests that find this field by the picker's label need an update.
  - Pressing Enter while composing Korean text no longer reformats the field.
  - Fix a crash in DateRangePicker when a start outside `minValue` or `maxValue` was typed and `isDateUnavailable` was set.
  - When the DatePicker popover is taller than the screen, only the fields and the calendar scroll. The Clear, Cancel and Apply buttons stay visible at the bottom.

### Patch Changes

- 7e65562: `NumberField` and `ColorField` now commit the typed text when a button is pressed while the input keeps focus. The button's `onClick` and the form submit read the new value. Before, a button that does not take focus (for example, one that prevents `mousedown`) saved the old value. Pressing the label, the unit or the input itself does not commit. Dragging to select text and releasing outside the input does not commit either.
- 7e65562: Add three guides to the skill: "open a detail from a list", "filter by several conditions" and "process several rows".
  
  - The detail guide has one controlled `Sheet` for the whole table, a button in the first cell, loading and failure, a confirmation dialog on top, and focus after closing.
  - The filter guide has labeled `MultiSelect`, `DateRangePicker` with presets and `NumberField` filters, the applied conditions as text, reset, an empty result, and a bottom `Sheet` on mobile. Rotating the phone while typing keeps the layout and the typed text.
  - The bulk guide has a sticky bar before the table, rows that cannot be processed, a confirmation dialog, partial failure, a lost response that never claims more than the reloaded list shows, and focus and scroll after it ends.
  - `SKILL.md` now has a Vite 8 setting that hides only the `"use client"` build warnings, and one head script for dark mode and mobile density.
  - The List and DropdownMenu references now both say to use `DropdownMenu.RadioGroup` to change a value inside a row. A new example closes the menu on select, saves once on a double click, and shows saving and failure.
  - The List reference says how to wrap text that must be read in full, such as an email. The DataTable reference says to set column widths so headers do not move when rows arrive.
- 7e65562: `DropdownMenu` and `ContextMenu`: a second press on an item while the menu is closing no longer calls `onSelect` again or moves focus away from the trigger.
- 7e65562: Make new options easier to create in `MultiSelect`, and fix two layout problems.
  
  - `MultiSelect`: with `onCreate`, Enter in the search field of the panel or the sheet selects the visible option with the same name. If there is none, it creates the option. An option that matches only in part is not selected. Without `onCreate`, Enter does nothing, as before.
  - `MultiSelect`: in the sheet, when no option is visible and only the create item is left, the bottom button shows the `createLabel` text and creates the option. The sheet stays open and the button goes back to "완료". Before, the button closed the sheet and dropped the text.
  - `MultiSelect`: when `createLabel` returns an empty value (`undefined`, `null`, `false` or `""`), there is no create item. Before, the item had no text.
  - `List.Trailing`: a `Select` or `MultiSelect` trigger is now as wide as its content, so a button next to it stays on the same line when there is room. It does not grow past a width set on `List.Trailing`.
  - `FilterToolbox`: when the actions wrap below the filters, they are at the end in every density, with or without a count. Before, this was only in the mobile density with a count.
- 7e65562: Add two saving guides to the skill, and update the SaveStatus and Toast references.
  
  - "Save a form" covers field errors and focus, edits made while the request is pending, failure, the toast and navigation after success, and leaving without saving.
  - "Save automatically" covers debounced requests, request order, retry and focus, a color that is still being typed, and leaving the page.
  - The SaveStatus reference says to use one short status per screen. The Toast reference says where toasts appear and that they cover buttons fixed to the bottom, on desktop as well.
  - The "Delete a row" guide links to closing an open menu or dialog on the phone's back button. The Tabs reference shows how to mark a tab with a problem, and the Switch reference adds a group of setting rows.

## 0.35.0

### Minor Changes

- 11970a1: Add `Dialog.Actions` (`DialogActions`), the button row of a short confirmation dialog. It aligns the buttons to the end and wraps them. Unlike `Dialog.Footer`, it does not change `Dialog.Content` to the work layout. Use `Dialog.Actions` for a short confirmation and `Dialog.Footer` for a work panel.

### Patch Changes

- 11970a1: Add a "delete a row" guide to the skill, and update the Dialog reference.
  
  - The guide has the rules and one runnable example: row menu, confirmation, pending request, failure and retry, focus after the row is gone, and a toast.
  - The Dialog reference now says how to open without a trigger, where focus goes when the trigger is removed, and when to use `Dialog.Actions` or `Dialog.Footer`.
- 11970a1: Fix six layout, error message and keyboard problems.
  
  - `NumberField`, `ColorField`: while the field shows its own error, the `Field.ErrorMessage` in the same `Field.Root` is hidden and is not in `aria-describedby`. It comes back when the field error clears. Both errors now show in the same place, below the description.
  - `Switch`: with `labelPlacement="start"` in a stretched row, the label is at the start and the switch is at the end. Before, both were at the end.
  - `DatePicker`, `DateRangePicker`: the label height and the gaps now match `Field`, so fields side by side line up. The closed field is a few pixels shorter.
  - `DataTable`: an `xsmall` button in a cell has a 44px touch area in the mobile density. Before, the cell cut it to 36px.
  - `DatePicker`: a time such as `3:30` without AM or PM now asks for AM or PM. Before, it showed the same message as an empty field.
  - `DropdownMenu`, `ContextMenu`: holding Enter no longer activates the first item again and again after the menu opens.
- 11970a1: Improve the usage guide skill in the package.
  
  - Add a table of public token names with their use and default values (`references/tokens.md`), and a list of task guides in `SKILL.md`.
  - `SKILL.md` shows how to turn on the mobile density by screen width.
  - `AGENT-SETUP.md` adds a line for the agent rule file and an optional check for internal classes, palette tokens, and barrel imports.
  - Use `RadioGroup` for two to four options and `Select` from five.
  - Correct the guides of `FileInput`, `List`, `NumberField`, `ColorField`, `FilterToolbox`, and `DataTable`.

## 0.34.0

### Minor Changes

- 596198f: Add `ColorField` (`@dg-design/react/color-field`), a text field for a `#rrggbb` color with a swatch that opens the browser color picker. Its value is `string | null`.
  
  - `onValueChange` runs while the user picks a color, and once when the user leaves the text field or presses Enter. Use it to save the value.
  - `onValueCommit` runs when the user finishes picking. It can run late or not at all, and Safari can run it many times. Use it only for tasks such as a recent colors list.
  - It accepts `#abc`, uppercase letters, spaces, and a missing `#`. Text that is not a color stays in the field with an error and blocks form submission. Colors with transparency are not supported.
  - If the user cancels the picker, the value goes back to the value from before the picker opened. An empty field stays empty.
  - If `placeholder` is a color, the swatch shows it while the field is empty.

## 0.33.0

### Minor Changes

- f108842: Add `Kbd` (`@dg-design/react/kbd`), a label that shows a key or a shortcut.
  
  - It takes the attributes of `kbd` and has no props of its own.
  - Inside a button or its tooltip, set `aria-hidden` on `Kbd` and `aria-keyshortcuts` on the button.
  - For menu items, keep using `DropdownMenu.Shortcut` and `ContextMenu.Shortcut`.
- f108842: Add `NumberField` (`@dg-design/react/number-field`), a one-line input whose value is `number | null`.
  
  - `onValueChange` runs when the user leaves the field or presses Enter, not on each keystroke.
  - A number outside `min` and `max` changes to the nearest allowed value. Extra decimals are rounded to the digits of `step`. Text that is not a number stays in the field with an error and blocks form submission.
  - Values show thousands separators by default. Set `grouping={false}` for years, pixels, and ID numbers.
  - If the user types a number that is too large and presses Save at once, the corrected value is submitted. For actions that cannot be undone, show a confirmation or check the limit in your app.
- f108842: Add `onValueCommit` to `ResizeHandle` and `useResizeHandle`. Use it to save the size once instead of on every move.
  
  - It fires once when a drag ends, and once per key press that changes the value, including key repeats.
  - It does not fire when the drag is cancelled (Escape or `pointercancel`), when the value ends where it started, or on `onReset`. Save the reset value in `onReset`.
  - Pressing Enter or Space during a drag now ends the drag when `onReset` is set. Before, the next pointer move continued it.

### Patch Changes

- f108842: Add two examples to the skill guide.
  
  - `UploadList` shows progress, errors, retry, and delete for each file with `FileInput`, `List`, and `Progress`.
  - `Clearable` empties a `Select` with an option whose `value` is an empty string.

## 0.32.0

### Minor Changes

- 8b93ac7: Add server mode to `DataTable`.
  
  - `manual` renders rows exactly as you pass them. Sorting and filtering only change state and call your callbacks.
  - `totalCount` sets the result count that is announced.
  - `loading` keeps the current rows and shows a thin progress bar. It shows a skeleton when there are no rows, or when you pass `loading="skeleton"`.
- 8b93ac7: Add parts that group controls.
  
  - `Field.Set` and `Field.Legend` name a group of controls with a native `fieldset`. A `Field.Description` or `Field.ErrorMessage` placed directly inside describes the whole group.
  - `Avatar.Group` overlaps avatars, and `Avatar.Count` shows how many more there are.
  - `ButtonGroup` joins buttons, such as an action and its menu button.
  - Removable `Chip` and segmented `RadioGroup` look disabled inside a disabled `fieldset`.
  - Development warnings no longer appear in production builds.
- 8b93ac7: Show overlays inside full screen elements and native `<dialog>` elements, and make confirm dialogs safer.
  
  - Lists, menus, popovers, tooltips, dialogs, and sheets that open inside a full screen element or a modal `<dialog>` are attached there. Before, they were hidden behind it.
  - `Dialog.Content` and `Sheet.Content` with `role="alertdialog"` no longer close when you press outside.
  
  Check when you upgrade:
  
  - To let an `alertdialog` close on an outside press again, set `closeOnOverlayClick` on `Root`.
  - With `closeOnOverlayClick={false}`, focus stays in the input when you press outside, so the on-screen keyboard stays open.
- 8b93ac7: Add search to `Select`.
  
  - `search="content"` on `Select.Root` shows a search input at the top of the list. Type and press Enter to choose.
  - Pass `filter` to change matching, or `filter={null}` with `onSearchChange` to search on a server. `searchProps` goes to the input.
  - The default search of `MultiSelect` now also matches Korean syllables that are still being typed, and Latin letters without accents.
  - Pressing Enter right after typing no longer selects an option that the search has already hidden.
  - `MultiSelect` with `search="trigger"` follows a disabled `fieldset`.
- 8b93ac7: Add submenus to `DropdownMenu` and `ContextMenu`: `Sub`, `SubTrigger`, and `SubContent`.
  
  - A submenu opens to the side. If there is no room, it opens below its trigger and covers part of the parent menu.
  - Arrow keys follow the reading direction, and Escape closes one level.
  - Menus with a side `placement` open below the trigger when neither side has room. Before, they went off the screen.
  - A panel that was opened from another panel is hidden together with it when a scroll area hides the first one.
- 8b93ac7: Update a toast in place.
  
  - `toast()` returns `{ update, close }`. Use `loading: true` for work in progress, then call `update` with the result.
  - If the user closed the progress toast, the final result appears as a new toast.
  - `CodeBlock` shows "복사 실패" on the copy button when copying fails.
  - A toast does not close by itself while its button has focus and the user is in another window.
  
  Check when you upgrade:
  
  - `toast()` used to return `void`. Code such as `useEffect(() => toast({ ... }), [])` is now a type error. Wrap the call in braces.
  - `role="status"` and `role="alert"` moved from the toast to its text. Tests that look for the close button inside that role need a new selector.
- f6f1ba1: Fix the Button, feedback, list, and navigation findings from the full design system review. Requires `@dg-design/tokens` 0.14.0 or later.
  
  New API:
  
  - `Button variant="outline"`, visible on neutral weak surfaces.
  - `Pagination.Previous` and `Pagination.Next`: `asChild`, for router links and buttons.
  
  Fixes:
  
  - Button: keyboard focus stays while loading, a disabled `asChild` link no longer navigates, long labels wrap, and small and medium buttons get a 44px touch area in mobile density.
  - Switch and Slider: the track has a clear edge in both themes.
  - Alert, StatePanel, SaveStatus, Badge, Breadcrumb, and List: long text stays inside, and narrow rows keep the title readable.
  - List: disabled rows look disabled, and the current row keeps its color on hover.
  - TableOfContents: the current item is correct after a link click and stays in view.
  - ResizeHandle: Escape cancels a drag, a second finger no longer moves it, and disabling it stops the drag.
  - Progress, NotificationBadge: `NaN` and negative values are handled. Progress no longer looks 40% done with reduced motion.
  - CodeBlock: the copy button is named by its own label, and an error thrown in `onCopy` is not reported as a failed copy.
  - Hover colors no longer stick after a tap.
  
  Behavior changes to check when you upgrade:
  
  - A loading Button uses `aria-disabled` instead of `disabled`. Tests that use `toBeDisabled()` need a change.
  - Alert `title` and `description` render as `div`, not `p`.
  - Breadcrumb links are 24px tall, or 44px on touch and in mobile density.
  - List rows without a leading item start 8px further left.
  - ResizeHandle keeps `aria-valuenow` unchanged when the app does not update `value`.
- 319ed5c: Fix the DatePicker, DateRangePicker, DataTable, and Table findings from the full design system review.
  
  New props:
  
  - `DatePicker`, `DateRangePicker`: `error` shows a message on the closed field, `messages` replaces the built-in text, and `hourCycle` picks 12 or 24 hour time. `required` now shows a mark, tells assistive technology, and blocks an empty value.
  - `DataTable`: `emptyText`, `loading`, `locale` for sorting and filtering, and `labels` for the built-in control names.
  
  Fixes:
  
  - DatePicker: typed dates move the calendar, more locale formats parse, presets and typed text stay in sync, a rejected value explains why on the closed field, form reset and `disabled` work, and the panel no longer closes when an unchanged input loses focus.
  - DateRangePicker: the first click shows as the start, and you can drag either end.
  - DataTable: pinned columns no longer cover the middle columns on narrow screens, empty values sort last in both directions, long cells and focused cells stay visible, and the result count is announced.
  - Table: Korean words no longer break in the middle of a cell, and only body rows change color on hover.
  - `@internationalized/date` is now `^3.12.4`, so an app with a newer 3.x shares one copy.
  
  Behavior changes to check when you upgrade:
  
  - Date and time: picking a day no longer fills in 00:00. Type a time before you apply.
  - Date range: one click and Apply no longer saves a one-day range. Click the same day twice.
  - DatePicker inside `Field.Root required` now rejects an empty value. Pass `required={false}` to opt out.
  - DatePicker `id` is now the id of the trigger. It was `{id}-trigger`.
  - DatePicker default error texts changed, and the calendar arrows use `aria-disabled` at the ends.
  - DataTable: `undefined` for `sort`, `filters`, or `selectedKeys` means uncontrolled. Pass `null`, `{}`, or `[]` to clear.
  - DataTable releases pinned columns when less than 120px is left beside them.
  - A DataTable with filters always renders one `role="status"` element.
- 6f289be: Fix the form and selection findings from the full design system review.
  
  New props:
  
  - `Field.Root required`: marks the label and makes the control inside required. A `required` on the control itself wins.
  - `Select.Root` and `MultiSelect.Root`: `disabled` and `required`. A disabled value is not submitted.
  - `Select.Content emptyText` and `MultiSelect.Content emptyText`: text for an empty list. MultiSelect search shows "검색 결과가 없습니다." by default.
  - `FileInput.Root required`: overrides the Field value, for screens that already hold files.
  
  Fixes:
  
  - Field: a custom control `id` stays linked to the label, removing one of several errors keeps the invalid state, and an empty `ErrorMessage` renders nothing.
  - Select, MultiSelect: form reset, Tab to leave, late options, server search labels, custom trigger `id` and `aria-describedby`, long options, and Korean typeahead work.
  - MultiSelect search: Enter no longer submits the form with no results, `searchProps` handlers run together with the built-in ones, and the created option keeps focus and typed text.
  - RadioGroup, Checkbox, Switch, ToggleGroup, Slider, FilterChip: arrow keys inside nested inputs, focus rings, overflow, 44px rows in mobile density, and out-of-step values.
  - FileInput: form reset, `fieldset disabled`, folders, nested buttons, and long file names.
  - TextField, TextArea, PropertyField: error and focus borders win over hover, and long affixes, labels, and values stay inside.
  
  Behavior changes to check when you upgrade:
  
  - A Select or MultiSelect with only its Trigger disabled no longer submits its value.
  - `Select` does not call `onValueChange` when the same option is picked again.
  - FileInput: when every chosen file is rejected, the previous selection stays, and `onFilesChange` receives those files again. Skip files you already handled if you upload or append in the callback. A form reset now calls `onFilesChange([], [])`.
  - MultiSelect search clears the query when you pick an option or close the list. `onCreate` receives a trimmed name. In search mode the panel `ref` points to the inner listbox, and the `search="trigger"` Trigger `ref` points to the input.
  - TextField with `prefix` or `suffix`: `style` applies to the wrapper.
  - Checkbox, Switch, RadioGroup.Item: `style` and `hidden` apply to the outer label.
  - Select, MultiSelect, and RadioGroup apply a form reset one task after the `reset` event.
- 975fd7e: Fix overlay, menu, toast, and accordion defects found in a full design system review.
  
  New:
  
  - `DropdownMenu.Item` and `ContextMenu.Item` accept `asChild`, so a menu item can be a router link.
  - `Toast` shows a status icon for `critical`, `positive`, `warning`, and `informative`. Turn it off with `icon={null}` or pass your own node.
  - Add `data-dds-inert-exempt` to a direct child of `body` to keep it usable while a Dialog or Sheet is open.
  
  Fixes:
  
  - Popovers, menus, lists, tooltips, and hover cards follow the theme of the area that opened them.
  - Tab at the end of a Popover closes it and moves to the element after the trigger. Focus no longer disappears.
  - Clicking a modal backdrop while a list or menu is open closes only the list or menu.
  - A click inside an iframe closes open popovers and menus. A click on a toast does not.
  - Double-clicking a close button no longer activates the page behind the dialog.
  - Floating panels are one step lighter than the page in dark mode.
  - Menu text is 16px on touch devices, like other lists.
  - Every Accordion header is reachable with Tab, and focus rings in the content are not cut off.
  - Hover colors no longer stick after a tap.
  - `Avatar` shows its fallback again when the image is removed, supports `loading="lazy"`, and keeps initials on one line.
  - `Tabs` calls `onValueChange` once per click, and arrow keys follow the layout direction in RTL.
  
  Check when you upgrade:
  
  - Toasts with a status intent are 28px narrower for text. Tests that match the first icon in a toast may need a change.
  - Menus are at most 24rem wide. Longer items wrap.
  - Controls inside `Popover.Content`, `Dialog.Content`, and `Sheet.Content` no longer take the label, error, or required state of a `Field.Root` outside the panel.
  - Pressing Tab in an open menu closes it.
  - `ContextMenu` closes when its target scrolls, and its default accessible name is "메뉴".
  - After you close a toast with the keyboard, focus returns to the previous element instead of `body`.
  - `Avatar.Root` with `aria-label` or `aria-labelledby` now has `role="img"`. Screen readers no longer read the image `alt` or the badge inside it, so put the status in the name.
  - `Avatar.Badge` is centered on the edge of the circle. If you override `right` or `bottom`, override `transform` too.
  - `Tabs` no longer calls `onValueChange` when the selected tab is clicked or focused again.
- d5a062e: Move DataTable column filters from always-open header inputs to a filter button in the header.
  
  - The button opens a popover, or a bottom sheet in mobile density. Changes apply right away. The header is shorter: 49px instead of 79px on desktop.
  - An active filter shows a filled icon, and its value is part of the button name.
  - `filter`, `filters`, `defaultFilters`, and `onFiltersChange` work as before. `labels` adds `filterClear` and `filterDone`.
  - The skill guide has an example with a filter bar above the table and says when to use each one.
  - In RTL, table cells and captions align with their headers.
  
  Check when you upgrade:
  
  - Tests that look for a search box or a select in the table header need to open the filter button first.
  - Give a column that has both sorting and a filter at least 130px.

### Patch Changes

- ccc8d46: Fix the P0 and P1 findings from the full design system review.
  
  - Checkbox, Switch: clicking an item inside a scroll area no longer scrolls the page or Dialog away.
  - DatePicker, DateRangePicker: typing a full date works in year-first locales such as ko-KR and ja-JP, Escape discards typed text, long values wrap, and the mobile sheet scrolls as one area. The selected day shows a visible focus ring.
  - Select, MultiSelect, DropdownMenu, ContextMenu, DatePicker: long panels shrink to the space left on screen and scroll inside.
  - MultiSelect: Enter during IME composition no longer creates or selects a tag.
  - TextField: a conditional `prefix` or `suffix` keeps focus and value. Passing either prop, even as `undefined` or `null`, now renders the wrapper, so `className` goes to the wrapper instead of the input.
  - PropertyField: rows keep the label and value on one line when imported from the subpath only.
  - Dialog, Sheet: single-column work panels no longer overlap, and `Sheet.Handle` sits on the correct edge.
  - Tabs: a long list scrolls horizontally. The list line is now a background, not `border-bottom`.
  - Pagination: items wrap on narrow screens.
  - DataTable: when any column has a `width`, columns no longer grow with their content, and long cells and headers truncate. Columns without `width` then share the remaining space equally, with a 120px minimum, so give long columns a `width`. Tables with no `width` at all still size to content, except with `virtual`.
  - Avatar, List: images and actions no longer paint over sticky toolbars and pinned columns. If you overlap avatars yourself, `Avatar.Badge` now sits behind the next avatar.
  - Button, Calendar, NotificationBadge, Pagination, Progress, RadioGroup, Skeleton, Slider, Spinner, Switch, Tabs: shapes and states are visible in Windows high contrast mode.
  - Docs: the Tailwind layer order is `@layer theme, base, dds, components, utilities;`. Apps that copied the old order, with `dds` first, must change that line.
- 80af6ec: Fix type resolution for `nodenext` and `node16`, and complete the root exports.
  
  - Declaration files now use file extensions in relative imports. Apps with `moduleResolution` set to `nodenext` or `node16` got `any` for many props before, so they may see type errors that were hidden.
  - The root entry now exports every component `Props` type and five icons that only had subpaths: `AlertCircleIcon`, `ArrowRightIcon`, `BellIcon`, `MoreVerticalIcon`, `RefreshIcon`.
  - `ImageIcon`, `FlipHorizontalIcon`, and `FlipVerticalIcon` no longer have strokes that leave the outline.

## 0.31.1

### Patch Changes

- 195c87a: Update Radix Slot, React Aria, and React Stately dependencies.

## 0.31.0

### Minor Changes

- 5571c64: Add 13 image-editing icons using the shared 24-grid IconBase: crop, rotation, flip, resize, mosaic, text, adjustments, filters, pan, fit-to-screen, and image selection.

## 0.30.0

### Minor Changes

- d504201: 전체 코드 점검에서 나온 버그를 고쳤다.
  
  - **Breaking:** NotificationBadge에서 `asChild`를 뺐다. 지금까지 이 prop을 쓰면 렌더 오류가 났기 때문에 동작하던 사용처는 없다.
  - MultiSelect
    - 목록 안 검색창에서 Escape를 누르면 패널이 닫힌다.
    - `onCreate`를 기다리는 동안 고른 항목이 더 이상 사라지지 않는다.
  - Select·MultiSelect typeahead
    - 같은 글자를 반복해 누르면 다음 항목으로 넘어간다.
    - 검색으로 숨겨진 옵션에는 걸리지 않는다.
    - 닫힌 동안 바뀐 옵션 라벨이 트리거에 반영된다.
  - Popover·DropdownMenu·Select: 안에서 연 Dialog·ContextMenu를 클릭해도 닫히지 않는다.
  - DateRangePicker: 지우기 후 적용을 누르면 값이 null로 저장된다.
  - DatePicker: 잘못된 `timeZone`을 넘겨도 열 때 오류가 나지 않는다.
  - DataTable
    - NaN·Invalid Date가 있어도 정렬이 깨지지 않는다. 이 값들은 빈 값처럼 맨 뒤로 간다.
    - 가상 스크롤 위치가 부모가 다시 그려질 때 맨 위로 튀지 않는다.
  - Tooltip: 열린 채 사라지거나 controlled로 닫혀도 Provider의 지연 생략이 계속 켜져 있지 않는다.
  - Collapsible·Accordion: React 18에서도 닫힌 내용에 `inert`가 걸린다.
  - TableOfContents: 접는 목차의 `<nav>`에 `tree` 속성이 새지 않는다.
  - Tabs
    - 선택값이 어떤 탭과도 맞지 않거나 선택된 탭이 disabled면 첫 활성 탭이 tab stop이 된다.
    - value에 공백이 있어도 aria 연결이 유지된다.
  - RadioGroup·Slider: form reset 뒤 화면 상태가 실제 값과 맞는다.
  - ResizeHandle: 가로 핸들에서 ArrowDown이 값을 키운다. 포인터를 아래로 끄는 방향과 같다.
  - Alert·DropdownMenu.Item: `hidden` 속성을 주면 화면에서 숨겨진다.

## 0.29.2

### Patch Changes

- 24d9407: 모션이 코드 때문에 끊기거나 사라지던 곳을 고쳤습니다.
  
  - **Collapsible·Accordion·TableOfContents(접기)**: 열고 닫는 높이 애니메이션이 ResizeObserver 재측정에 끊겨 200ms 대신 약 30ms에 끝나던 문제. Content 자신은 폭이 바뀔 때만 다시 재고, 자식 크기 변화는 그대로 따라갑니다.
  - **Collapsible**: reduced motion에서 opacity 페이드까지 꺼지던 것을 높이 이동만 끄도록 바꿨습니다.
  - **Toast**: 닫히는 중에 새 토스트가 붙으면 재배치(FLIP)가 퇴장 이동을 덮어써 위로 미끄러지던 문제. FLIP을 개별 `translate`로 걸어 퇴장 `transform`과 합성됩니다.
  - **SaveStatus·Button 로딩 스피너**: 사라지는 스피너가 0°로 튀던 것을 그 자리에서 멈추게(`animation-play-state: paused`) 했습니다.
  - **TextField·TextArea·Select 트리거**: reduced motion에서도 테두리 색 전환을 남깁니다(색 전환은 이동이 아니라는 결정과 맞춤).

## 0.29.1

### Patch Changes

- 56c2cde: DatePicker·DateRangePicker 달력 팝오버가 데스크톱(마우스)에서 작아집니다. 날짜 칸과 이전·다음 버튼이 44px에서 32px, 요일 행이 32px에서 28px이 되고, 단일 팝오버 폭은 24rem에서 약 16rem(258px), 범위(두 달)는 43rem에서 약 31rem(498px)이 됩니다. 터치 기기(`@media (pointer: coarse)`)와 모바일 밀도에서는 `--dds-size-touch-target`(44px)을 그대로 따라 날짜 칸이 44px로 남고, 팝오버 폭도 칸 크기에 맞춰 같이 커집니다. 모바일 시트는 그대로입니다. API 변경 없는 시각 조정이라 patch입니다(부유 패널 테두리 변경과 같은 기준).
  
  근거: `docs/decisions/2026-11-04-datepicker-compact-popover.md`

## 0.29.0

### Minor Changes

- 0e21029: 끌어서 닫기와 Toast 세로 재배치를 추가했다.
  
  - Toast를 가로로 끌어 닫을 수 있다. 폭의 50%를 넘기거나 놓기 직전 속도가 0.11px/ms를 넘으면 멈춘 자리에서 이어 빠지고, 못 미치면 제자리로 돌아온다. 반대 방향은 고무줄로 버틴다.
  - 토스트가 하나 사라지면 남은 토스트가 150ms FLIP으로 따라 올라온다(reduced motion에서는 걸지 않는다).
  - `Sheet.Handle` 추가 — Content 안에 두면 손잡이를 끌어 시트를 닫을 수 있다. 장식이라 `aria-hidden`이고, ESC와 닫기 버튼은 그대로다.
  
  reduced motion에서는 손가락을 따라가는 것만 남고 손을 뗀 뒤의 이동은 페이드로 바뀐다.
  
  근거: `docs/decisions/2026-10-31-gesture-dismiss.md`
- 9c4638d: **Icon**: 5종을 추가했습니다 — `RefreshIcon`·`ArrowRightIcon`·`BellIcon`·`AlertCircleIcon`(원 안 느낌표)·`MoreVerticalIcon`(세로 점 3개). 기존 `MoreIcon`은 가로 점 그대로입니다. 공개 아이콘은 37종입니다.
- b1e7998: dg-studio에서 모은 모바일·토큰 문제를 고칩니다.
  
  - **tokens**: 터치 기기(`@media (pointer: coarse)`)에서는 `data-dds-density="mobile"` 없이도 `--dds-size-touch-target`이 44px입니다. 다른 역할 토큰은 바뀌지 않아 데스크톱 폼 높이는 그대로입니다. 이 토큰을 직접 읽는 라벨 없는 Checkbox·Switch, Slider, Pagination, Collapsible이 터치 기기에서 44px이 되고, 밀도에 묶인 조작 영역 확장(Button xsmall·ToggleGroup·CopyButton·Chip·Tabs 등)은 계속 밀도 전용입니다. `createTheme` 출력도 같습니다.
  - **TableOfContents**: collapsible 트리거 최소 높이가 밀도와 관계없이 44px입니다(이전 40px).
  - **CopyButton**: 40rem 이하 화면에서 높이가 44px입니다. 데스크톱은 32px 그대로입니다.
  - **CodeBlock**: 코드 글자를 12px(t2)에서 13px(t3)로 키웠습니다. 파일명과 CopyButton이 정의되지 않은 `--dds-font-weight-medium`을 참조해 기본 굵기로 떨어지던 것을 `--dds-font-weight-bold`로 고쳤습니다.
  - **ToggleGroup**: `wrap` prop을 추가했습니다. horizontal에서 `wrap`이면 넘치는 항목이 가로 스크롤 대신 다음 줄로 갑니다. 기본값은 `false`(지금처럼 가로 스크롤)입니다.
- 70b74be: 조작 색 전환을 Switch 트랙·Checkbox 박스·Chip·Tabs·Breadcrumb·달력 날짜·FileInput으로 넓히고, Alert가 `@starting-style`로 떠오르며 들어오게 했다.
  
  전부 기존 토큰(`--dds-duration-fast`·`--dds-easing-out`)을 쓰고 `motion` prop 밖이다 — 색은 위치·크기 변화가 아니라 reduced motion에서도 남는다. Alert 진입은 reduce에서 이동만 빠지고 페이드는 남는다. 최종 색이 그대로라 화면 결과물은 바뀌지 않는다.
  
  근거: `docs/decisions/2026-10-31-motion-sweep.md`

## 0.28.0

### Minor Changes

- 78a75cf: dg-studio에서 모은 모션·아이콘 요청을 반영합니다.
  
  - **Button**: 배경·테두리·글자 색이 `--dds-duration-fast`·`--dds-easing-out`으로 전환되고, 누르는 동안 `scale: 0.98`로 살짝 줄어듭니다(disabled·loading 제외). `prefers-reduced-motion: reduce`에서는 축소만 빠지고 색 전환은 남습니다. `asChild` 링크 버튼에도 같이 적용되며 `motion` prop(로딩 교차 페이드)과는 무관합니다.
  - **Card**(링크·버튼으로 쓴 경우)와 **List** 행 Action·묶음 제목 토글: hover 색이 fast로 전환됩니다.
  - **Dialog·Sheet·Toast**: 퇴장 길이를 입장(base)보다 짧은 fast로 줄였습니다.
  - **reduced motion의 오버레이**(Dialog·Sheet·Toast·Popover·Tooltip·HoverCard·DropdownMenu·ContextMenu·Select): 즉시 사라지던 것을 이동·확대 없는 opacity 페이드(fast)로 바꿔, 열고 닫힘이 눈에 보이게 했습니다. ContextMenu만 쓰는 앱에서 공용 keyframes가 로드되지 않던 문제도 고쳤습니다.
  - **Slider·ResizeHandle·RadioGroup(segmented)**: 하드코딩된 `0.15s ease`를 모션 토큰으로 바꿨습니다.
  - **Icon**: 16종을 추가했습니다 — `TrashIcon`·`DownloadIcon`·`UploadIcon`·`PencilIcon`·`MoreIcon`·`UndoIcon`·`RedoIcon`·`EyeIcon`·`GlobeIcon`·`LockIcon`·`PanelLeftIcon`·`PanelRightIcon`, 그리고 Alert가 그리던 상태 아이콘 `InfoIcon`·`PositiveIcon`·`WarningIcon`·`CriticalIcon`. Alert는 이제 이 공개 아이콘을 씁니다(24 grid로 옮기며 선 굵기가 1.5에서 약 1.67px로 아이콘 세트와 같아졌습니다).
  - **DropdownMenu.ItemIcon**(`DropdownMenuItemIcon`): 메뉴 항목 앞 아이콘 자리. 장식(`aria-hidden`)이며 안의 아이콘 size와 관계없이 16으로 맞춥니다.

## 0.27.1

### Patch Changes

- 058ec5c: 모달 스크롤 잠금이 루트의 `scrollbar-gutter: stable`을 존중합니다. 스크롤바 자리가 이미 남아 있으면 body 오른쪽 여백을 더하지 않아, 모달을 열 때 페이지가 스크롤바 폭만큼 밀리지 않습니다.

## 0.27.0

### Minor Changes

- b1e084c: Field 오류 ID와 FileInput 라벨 연결, ContextMenu 항목의 포커스 순서, ToggleGroup 제어형 재시도, CodeBlock 원문 누락 처리, Collapsible 콘텐츠 축소, 링크 Card의 크기를 수정합니다. ResizeHandle은 포인터 이동을 소비자의 값 단위로 변환하는 선택적 fromDrag를 지원합니다.

## 0.26.0

### Minor Changes

- 9e84571: Add `CodeBlock` component and `CopyButton` sub-component for scrollable code areas with accessible clipboard copy feedback.
  
  - Add `@dg-design/react/code-block` exporting `CodeBlock` leaf component and standalone `CopyButton`.
  - Provide keyboard scrollable code container with W3C `role="region"`, `tabIndex={0}`, and accessible naming contract derived from `label` or `filename`.
  - Connect asynchronous clipboard copying with polite `role="status"` screen reader announcements ("코드를 복사했습니다." on success, "복사하지 못했습니다. 코드를 선택해 직접 복사하십시오." on error) without redundant `aria-live`.
  - Toggle between `CopyIcon` and `CheckIcon` with "코드 복사" and "복사됨" dynamic `aria-label` updates and pending action lock.
  - Support optional `filename` header, flexible plain text children auto-extraction, and seamless integration with pre-highlighted code nodes (shiki/Prism).
  - Expand mobile hit area of `CopyButton` to 44px under `[data-dds-density="mobile"]`.
- 88c9493: Add initial icon set with 16 self-contained SVG icons and the `--dds-stroke-icon-width` token.
  
  - Add `@dg-design/react/icon` with 16 24x24 grid icons (`ChevronUpIcon`, `ChevronDownIcon`, `ChevronLeftIcon`, `ChevronRightIcon`, `CloseIcon`, `MenuIcon`, `ExternalLinkIcon`, `PlusIcon`, `MinusIcon`, `SunIcon`, `MoonIcon`, `DragHandleIcon`, `CheckIcon`, `CopyIcon`, `SearchIcon`, `SettingsIcon`).
  - Support sizes 16, 20 (default), and 24 with proportional stroke width scaling, inheriting color via `currentColor`.
  - Provide accessible naming contract: non-empty `label` sets `role="img"` and `aria-label`, while omitting `label` marks the icon decorative with `aria-hidden="true"` and `focusable="false"`.
  - Add `--dds-stroke-icon-width: 2` role token in `@dg-design/tokens` and bind to Tailwind v4 bridge (`--stroke-width-icon-width`).
- 88c9493: Add `ResizeHandle` component and `useResizeHandle` hook for resizable split screen panels.
  
  - Add `@dg-design/react/resize-handle` supporting horizontal and vertical orientations with pointer capture and W3C ARIA `role="separator"` contract (`aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-orientation`).
  - Support keyboard step adjustments (`ArrowLeft`/`ArrowRight` or `ArrowDown`/`ArrowUp`), boundary jumps (`Home`/`End`), and reset restoration (`Enter`/`Space`).
  - Provide double-click and keyboard reset hook via `onReset`.
  - Expand hit target via pseudo-element to 12px on desktop and 44px under `[data-dds-density="mobile"]`.
- 1512a0f: Add `TableOfContents` component and optional `useTableOfContentsActiveId` hook for in-page anchor navigation.
  
  - Add `@dg-design/react/table-of-contents` with `TableOfContents` leaf component and `useTableOfContentsActiveId` scroll observation hook.
  - Support `variant="inline"` (default) and `variant="collapsible"` composed with `Collapsible` primitive and `ChevronDownIcon`.
  - Normalize item depths (1–6) into standard nested `<ol>` / `<li>` structure while visually capping indentation accumulation at 3 levels.
  - Assign `aria-current="location"` with brand indicator bar and bold styling to the single active heading without stealing focus or fragment navigation.
  - Return trigger focus automatically when collapsible content is closed programmatically while focus is inside the content.
  - Provide `useTableOfContentsActiveId` hook observing passive scroll with requestAnimationFrame coordinate measurement and resize cleanup, safely returning `null` during SSR.
- 1512a0f: Add `ToggleGroup` compound component for single and multiple selection option groups.
  
  - Add `@dg-design/react/toggle-group` with compound (`ToggleGroup.Root`, `ToggleGroup.Item`) and named exports (`ToggleGroupRoot`, `ToggleGroupItem`).
  - Support `type="single"` (radio semantics with `role="radiogroup"` / `role="radio"`, `aria-checked`) and `type="multiple"` (toolbar semantics with `role="toolbar"`, `aria-pressed`).
  - Provide keyboard navigation with arrow keys for focus movement, `Space`/`Enter` for selection, and `Home`/`End` for jumping to the first/last enabled item.
  - Support `disallowEmptySelection` (defaults to `true` for single, `false` for multiple) and guarantee DOM order without duplicates in multiple selection changes.
  - Reserve visual check mark space (`CheckIcon`) to avoid layout shifts upon selection, and expand mobile touch targets to 44px under `[data-dds-density="mobile"]`.

### Patch Changes

- 73dfba3: Replace internal inline SVGs with `@dg-design/react/icon` components across Select, MultiSelect, List, DropdownMenu, Checkbox, and Chip.
  
  - Select: replace trigger caret with `ChevronDownIcon` and option checkmark with `CheckIcon`.
  - MultiSelect: replace option checkmark with `CheckIcon` and search trigger caret with `ChevronDownIcon`.
  - List: replace collapsible SectionHeader chevron with `ChevronDownIcon`.
  - DropdownMenu: replace CheckboxItem indicator with `CheckIcon` and RadioItem indicator with private `DotIcon`.
  - Checkbox: replace checkmark with `CheckIcon` and dash indicator with `MinusIcon`, maintaining 70% container scaling.
  - Chip: replace remove button glyph with `CloseIcon` (12px) and FilterChip checkmark with `CheckIcon` (14px).
  - Add private `DotIcon` on 24x24 grid with filled circle for menu radio indicator without polluting public icon exports.
- 98d1ac7: Fix the expanded table of contents continuously growing when its content height is measured.

## 0.25.0

### Minor Changes

- 7cc8fe2: Fixes from dg-studio feedback (#51).
  
  - A disabled Chip now sets `aria-disabled="true"` on its root, so assistive tech reads it as disabled even without a remove button, and axe no longer reports its dimmed text as a contrast failure.
  - `List.SectionHeader` `count` accepts a string, so a unit can be included (`count="3개"`). A bare number is still read without a unit.
  - A bottom Sheet without a Footer now keeps its last content clear of the iOS home indicator (`env(safe-area-inset-bottom)`), with plain content, with `Sheet.Body`, and with `Sheet.Aside` (on narrow screens, where the Aside stacks under the Body, only the Aside gets the extra space).
  - Responsive Tabs no longer leave the 24px tab-panel gap above the content once the tab list is hidden (`data-wide`).
  - In a `List.Item` with `List.Action`, badges and text inside `List.Trailing` pass clicks through to the row. Buttons, links, form controls, and elements with `tabindex` or an interactive `role` in Trailing are still pressed on their own.
  - Both packages now ship `CHANGELOG.md`.

## 0.24.1

### Patch Changes

- 8fadacd: NotificationBadge count digits now sit at the vertical center of the pill. The 2px top padding meant as an optical correction pushed the digits about 1px below center (6px above vs 4px below at 18px height with Pretendard; also low with system-ui), so it is removed.

## 0.24.0

### Minor Changes

- ea66c8f: **TextArea no longer shows a resize handle by default.** Pass `resizable` to bring back vertical resizing.
  
  - TextArea adds `resizable` (vertical only) and `maxRows`. `maxRows` caps both `autoResize` growth and manual resizing, and the content scrolls once it is reached. Before this, a `max-height` on an `autoResize` TextArea clipped the overflow with no way to scroll.
  - `autoResize` now keeps `rows` as the minimum height. In Chromium, `field-sizing: content` used to ignore `rows`, so `rows={3}` rendered as one line.
  - An uncontrolled `showCount` counter now resets with its form.
  - Chip and FilterChip add `size="small"` (20px). Select `variant="chip"` accepts `size="small"`; the trigger's `size` type now depends on `variant`, so `variant="field" size="small"` is a type error. MultiSelect `search="trigger" size="xsmall"` renders small chips.
  - Tabs adds `size="small"` (32px) on `Tabs.Root`. Pagination adds `size="xsmall" | "small"` on `Pagination.Root`. DatePicker adds `size="xsmall" | "large"` for its trigger.
  - Small steps are desktop only: inside `[data-dds-density="mobile"]` they render as `medium`.
  - In mobile density, tab triggers and the Alert and Toast close buttons get a 44px hit area through a transparent pseudo-element. Their visible size is unchanged.
  - The default FileInput trigger uses the Button radius role (6px, 12px on mobile) instead of 8px.

## 0.23.0

### Minor Changes

- e919cb4: - xsmall TextField·TextArea·Select·MultiSelect read the new `field-xsmall` role tokens instead of per-component mobile overrides. Requires `@dg-design/tokens` 0.11.0. Mobile TextArea xsmall is now 56px (the field height) instead of 58px.
  - Checkbox and Switch without a label widen their hit area to `--dds-size-touch-target` (24px, 44px on mobile) with a transparent pseudo-element. The visible size is unchanged.
  - Badge `outline` + `truncate` no longer clips the bottom of the text (line-height now excludes the border).
  - Chip remove button sets `box-sizing: border-box` so a consumer reset cannot grow it past the chip height.

## 0.22.0

### Minor Changes

- 82954e1: Button `size="xsmall"`: 28px high, 12px text, 8px inline padding, 6px radius (also for `iconOnly`, 28×28; use a 14px icon). For small actions in table rows, toolbars and inline content. Inside `[data-dds-density="mobile"]` the visible size stays 28 and an invisible area widens the touch target to 44px.
- fda49ed: Smaller size steps to sit next to Button `xsmall` (28px).
  
  - TextField, Select, MultiSelect triggers and TextArea add `size="xsmall"` (28px, 12px text). Inside `[data-dds-density="mobile"]` they render as `medium`, because iOS zooms into inputs with text smaller than 16px. The MultiSelect search trigger still grows when chips wrap.
  - RadioGroup segmented adds `xsmall` (24px).
  - Switch adds `small` (28×16). Checkbox adds `small` (14px box). Badge adds `small` (16px).
  - Avatar adds `xsmall` (20px). Spinner adds `xsmall` (12px). Accordion adds `small`.
  - Button `loading` with `size="xsmall"` now uses the 16px spinner instead of 20px.

### Patch Changes

- 4887325: Close and remove buttons now show a circular hover plate that no longer touches the edges of the parent. Chip remove keeps its chip-height hit area but paints only an inner circle (18px, 20px in mobile density). Alert close uses a 24px circle. Toast close gains hover and pressed feedback with a 24px circle; its layout footprint is unchanged.

## 0.21.0

### Minor Changes

- 3a1967d: P5 presentation: work-panel parts and sizes for Dialog/Sheet, sheet presentation for Select/MultiSelect.
  
  - `Dialog.Toolbar` · `Body` · `Aside` · `Footer` (also `Sheet.*` and `DialogToolbar`-style named exports). With any part present, the Content switches to a work layout: only Body scrolls, Toolbar and Footer stay fixed, Aside sits beside Body (stacked after Body on side sheets and narrow screens). Content without parts is unchanged.
  - `Dialog.Content size`: `"default"` | `"large"` | `"full"`.
  - `Sheet.Content size` (top/bottom sheets): `"default"` | `"fit"` | `"tall"` | `"full"`. Changing `size` keeps the same Content, so values and focus stay.
  - `Select.Root` / `MultiSelect.Root` `presentation`: `"popover"` (default) | `"sheet"` | `"auto"` (sheet when `<html data-dds-density="mobile">`). The sheet is a modal bottom panel; listbox, keyboard and value behavior are the same. `Content title` adds a visible heading. MultiSelect `search="trigger"` moves the search input into the sheet.
- 93f40a7: P6 form variants: `TextField` and `TextArea` accept `variant?: "outline" | "box" | "line"` (default `"outline"`).
  
  - `box` and `line` change the look only inside `[data-dds-density="mobile"]`; elsewhere they render as `outline`.
  - `box`: tinted surface (`bg-neutral-weak`) and the same `stroke-neutral` 1px border (kept for WCAG 1.4.11).
  - `line`: bottom border only, no radius or inline padding, transparent surface. Focus shows a 2px bottom edge. A `line` TextArea has `resize: none`.
  - The class goes on the input, the prefix/suffix wrapper, or the textarea (not the `showCount` wrapper). Field wiring, affixes, `showCount` and `autoResize` work the same.
- a6bccc6: Ship an agent usage-guide skill inside the package.
  
  - `skill/dg-design/SKILL.md` plus `skill/dg-design/references/<component>.md` for all 42 components: purpose, when not to use, key API, accessibility notes, and type-checked examples.
  - `AGENT-SETUP.md` tells a coding agent (Claude Code, Codex, others) how to link the skill (symlink by default, copy with a version file otherwise) and where to keep project-specific layout rules (`dg-design.local.md` at the project root, never inside the package skill).
  - No runtime or API changes.

## 0.20.0

### Minor Changes

- 5ea44a1: P4 새 종류: List·SectionHeader, Chip·FilterChip, FilterToolbox, PropertyField와 목록·설정 행 역할 토큰.
  
  - tokens: `--dds-size-list-row-1`·`--dds-size-list-row-2`·`--dds-space-list-inset`·`--dds-space-list-leading-gap`·`--dds-size-setting-row-height`·`--dds-radius-setting-row`(모바일 밀도 값 포함, Tailwind 브릿지 연결).
  - react 하위 경로 4개: `@dg-design/react/list`(Root·Section·SectionHeader·Item·Leading·Action·Title·Meta·Trailing, 묶음 접기), `/chip`(Chip 제거·초점 이동, FilterChip aria-pressed), `/filter-toolbox`(group·Chips·Count status·Actions 껍데기), `/property-field`(Group·Root·Label·Trigger·Description·ErrorMessage — 라벨 왼쪽·값 오른쪽 속성 행).
  - `Select.Trigger variant="chip"` + `active`: 칩 모양 고정 필터. 열린 패널은 최소 12rem.
  - MultiSelect 검색 트리거의 칩이 `Chip`으로 바뀌었다. 칩을 지우면 초점이 다음 칩(마지막이면 검색 입력)으로 간다. 비공개 `dds-multi-select__chip*` 클래스는 없어졌다.
  - 모바일 밀도에서 칩 제거 버튼·필터 칩·목록 trailing 버튼의 조작 영역이 44px다(보이는 크기는 그대로).
  - FilterToolbox·Select chip·PropertyField는 실사용 전 **초기 API**다 — 첫 소비 앱 적용에서 다음 minor에 바뀔 수 있다.
  - react 0.20.0은 tokens 0.10.0 이상과 함께 올린다.

## 0.19.0

### Minor Changes

- 51d2382: 접근성·API를 추가합니다. 기존 동작은 바뀌지 않습니다.
  
  - `DropdownMenu.CheckboxItem`·`RadioGroup`·`RadioItem`(ContextMenu에도 같은 이름): `menuitemcheckbox`·`menuitemradio` + `aria-checked`. 골라도 메뉴를 닫지 않습니다. 앞쪽 16px 표식 열에 체크·점을 그립니다.
  - `Select.Option`·`MultiSelect.Option`의 `label`·`textValue`: 닫힌 트리거(칩)에는 `label`, 검색·typeahead는 `textValue`, 열린 목록 행은 children을 씁니다.
  - `DataColumn.align`(`"start" | "center" | "end"`): 머리글·본문·필터 칸 정렬. `end`면 정렬 아이콘이 라벨 앞에 옵니다.
  - `ToastOptions.action`(`{ label, onClick }`): 본문 아래 글자 버튼. 누르면 `onClick` 뒤 토스트를 닫습니다. 자동 닫힘(5초)은 그대로라 같은 일을 하는 다른 경로가 화면에 있어야 합니다.

## 0.18.0

### Minor Changes

- 4e12f65: 컴포넌트가 tokens 0.9.0의 역할 토큰을 읽어 flex 적용 결정의 외관을 기본값으로 갖습니다. **tokens 0.9.0 이상과 함께 올려야 합니다** — 이전 tokens 위에서는 새 변수가 정의되지 않아 해당 치수가 빠집니다.
  
  - 모서리: 입력류(TextField·TextArea·Select·MultiSelect·DatePicker 트리거) medium 8 → 4, Button small·medium 8 → 6, Select 옵션 6 → 4, Sheet 16 → 0(네 방향).
  - 행·탭: Select 옵션·메뉴 항목 최소 높이 32 → 36, 패널 안쪽 여백 4 → 8(Select)·6(메뉴), 탭 높이 36 → 40·좌우 8 → 12·패널 간격 12 → 24. 활성 탭 글자는 진한 중성색(밑줄은 브랜드).
  - MultiSelect: 복수 선택 표식을 사각 mark로, 패널 검색 상자를 경계 있는 낮은 중성 표면으로, 칩 높이 24.
  - DatePicker 트리거가 입력 필드 외관(경계 1px, 값 왼쪽, 입력류 focus)을 갖고 루트가 블록 폭이 됩니다.
  - Pagination 현재 쪽: 브랜드 solid → 중성 weak + 중성 경계 1px + 굵은 숫자.
  - Checkbox 박스가 라벨 첫 줄 옆에 붙습니다(여러 줄 라벨). 라벨의 1px 광학 보정은 없앱니다.
  - DataTable: 선택 칸 체크박스가 칸 가운데, 머리글 위 정렬, hover 행 한 톤, 선택 행 hover 색.
  - FileInput 드롭존: 낮은 중성 표면 + 진한 점선 경계. Alert 행동 줄바꿈.
  - `<html data-dds-density="mobile">`이면 입력 높이 56·반경 14, 버튼 반경 12, 옵션·메뉴 항목 48, 조작 영역 44(Pagination·Collapsible·Slider)가 되고 메뉴 단축키를 숨깁니다.

## 0.17.3

### Patch Changes

- df9c3cf: 다크 모드에서 Dialog·Sheet·Popover·HoverCard·DropdownMenu·ContextMenu·Select·MultiSelect·DatePicker 패널이 페이지 배경에 묻혀 경계가 보이지 않던 문제를 고칩니다. 패널에 `stroke-neutral-weak` 테두리 1px를 추가합니다(Sheet는 화면 안쪽 변에만). 라이트 모드에도 같은 테두리가 생기고, 내용에 맞춰 늘어나는 패널은 높이가 2px 커집니다. Popover·HoverCard 화살표는 테두리 폭만큼 바깥으로 옮겨 패널 테두리와 이어지게 했습니다.

## 0.17.2

### Patch Changes

- a4e68e3: `Pagination.Previous`·`Next`에 `disabled`를 주면 href가 빠진 `<a>`가 generic role이 되어 `aria-label`·`aria-disabled`가 금지 속성(axe `aria-prohibited-attr`)이 되던 문제를 고칩니다. 비활성일 때 `role="link"`를 명시합니다.

## 0.17.1

### Patch Changes

- 15cd339: 입력류 placeholder 색을 `fg-disabled`에서 `fg-neutral-weak`로 바꿔 WCAG 1.4.3 대비(4.5:1)를 맞춥니다. 라이트 3.36:1 → 5.03:1, 다크 3.74:1 → 8.79:1입니다. TextField·TextArea·Select·MultiSelect·DataTable 필터가 해당하고, 비활성 필드 안의 placeholder는 그대로 `fg-disabled`입니다.

## 0.17.0

### Minor Changes

- 6cea804: 시안 A에서 드러난 컴포넌트 공백을 채웁니다.
  
  - Pagination: `Previous`·`Next`에 `disabled`를 추가하고, 현재 쪽을 brand solid로 바꿔 흰 배경에서도 구분되게 합니다. 생략 기호는 SVG입니다.
  - Breadcrumb: 기본 구분자를 `/` 텍스트에서 셰브론 SVG로 바꿉니다. children으로 교체하는 방식은 그대로입니다.
  - DatePicker·DateRangePicker: `open`·`defaultOpen`·`onOpenChange`를 추가합니다.
  - DropdownMenu·ContextMenu: `Item`에 `intent="critical"`, 단축키 표기용 `Shortcut`(`DropdownMenuShortcut`·`ContextMenuShortcut`)을 추가합니다. ContextMenu가 커서 좌표 없이 열리면 트리거 왼쪽 위를 기준으로 뜹니다.
  - Dialog·Sheet·Popover: 열릴 때 프로그램 포커스를 받는 패널 자체에는 focus 링을 그리지 않습니다.
  - Popover·HoverCard: 화살표의 바깥 두 변에 연한 테두리를 그려 흰 배경에서도 보이게 합니다.
  - TextField: `prefix`·`suffix`를 추가합니다. 둘 다 없으면 DOM은 그대로입니다. 있으면 input을 감싸는 요소가 생기고 테두리·`className`이 그 요소로 옮겨 갑니다(ref와 나머지 props는 input).
  - TextArea: `showCount`를 추가합니다. `maxLength`가 있으면 "현재/최대"로 표시합니다.
  - Checkbox·RadioGroup: `aria-invalid`(Field 오류)일 때 테두리를 critical로 표시합니다.
  - Switch: `labelPlacement="start"`로 라벨을 트랙 왼쪽에 둘 수 있습니다.
  - Button: 정사각형 아이콘 전용 버튼 `iconOnly`를 추가합니다. 접근 이름(`aria-label`)이 없으면 경고합니다.
  - Toast: `ToastProvider`에 `max`(기본 3), Provider 없이 그리는 정적 표시 `Toast.View`(`ToastView`)를 추가합니다.
  - FileInput: Dropzone·Trigger에 hover·pressed 배경을 추가합니다.
  - Card: `asChild`로 링크나 버튼이 되면 hover·focus 외관을 갖습니다.
  - Accordion: Prefix가 있으면 펼친 본문을 제목 시작선에 맞춥니다. Prefix 칸은 최소 24px(`--dds-accordion-prefix-size`)이라 더 좁은 prefix를 쓰던 항목은 제목이 조금 오른쪽으로 옮겨 갑니다.
  - Avatar: 크기를 dimension 토큰으로 바꿉니다(값 변화 없음).
- 923cd08: 시안 A 보정을 컴포넌트 기본 스타일에 반영합니다. 화면이 바뀌므로 소비 앱의 시각 회귀 기준을 갱신해야 합니다.
  
  - 입력류(TextField·TextArea·Select·MultiSelect): 테두리 1px `stroke-neutral`, hover `fg-neutral`. focus는 바깥 링 없이 테두리 2px(`stroke-focus-ring`)로 표시하고 오류 상태는 critical 테두리를 유지합니다. 버튼 등 비입력 컨트롤의 focus 링은 그대로입니다. DataTable 필터는 높이 32px·radius r2·연한 테두리로 줄이고 focus만 같은 규칙을 따릅니다.
  - 오버레이: Popover·HoverCard·DropdownMenu·ContextMenu·Select 패널 radius r3, Tooltip r2, Sheet는 화면 안쪽 두 모서리 r4. 본문은 어절 단위로 줄바꿈합니다.
  - DatePicker 달력 이동 버튼과 DataTable 정렬 표시를 글자 기호에서 SVG 아이콘으로 바꿉니다. 정렬 중인 열은 머리글이 진해지고, 선택된 행은 brand-weak 배경을 씁니다.
  - Badge `truncate`가 말줄임표를 실제로 표시합니다.
  - Avatar 이니셜 크기·굵기, Pagination 숫자 버튼 최소 폭, Collapsible 트리거 여백, FileInput 트리거 radius(r2), Skeleton medium radius(r3), MultiSelect 생성 옵션 들여쓰기를 맞춥니다.

### Patch Changes

- d74a8e3: Accordion 트리거가 Collapsible의 radius를 물려받아 hover·pressed 배경 모서리가 둥글던 문제를 고쳐, 배경이 행 전체를 채웁니다.
- f16c612: FileInput.Root에 resetKey를 추가해 파일 제거 후 네이티브 입력과 폼 값을 초기화할 수 있습니다.

## 0.16.1

### Patch Changes

- 557dc3a: Keep React Aria and React Stately subpath imports external in the published package instead of copying pnpm internals into dist.

## 0.16.0

### Minor Changes

- 51377e0: Add responsive DatePicker and DateRangePicker components with date and time entry, time-zone-aware values, validation, and consumer-defined presets.
- b8407da: Add a typed data-driven DataTable with local sort, filter, selection, optional fixed-height row virtualization, and pinned headers and columns. Expose accessible scroll-wrapper props on the existing Table primitive.

## 0.15.0

### Minor Changes

- f2cb0b8: 컴포넌트 모션 6종: `SaveStatus`·`Checkbox`·`RadioGroup.Root`·`Tabs.Root`·`Button`·`Avatar.Root`에 선택적 `motion?: "auto" | "none"` prop을 추가했다(기본값은 `auto`, **`Avatar.Root`만 `none`** — 목록에서 아바타가 한꺼번에 나타나지 않게). 기존 `--dds-duration-fast`(150ms)·`--dds-easing-out` 토큰만 쓰고 `opacity`/`transform`만 바꾼다. SaveStatus는 저장 완료 교차 페이드, Checkbox는 포인터로 누른 변경의 아이콘 전환, RadioGroup segmented 배경과 Tabs 활성 밑줄은 선택 항목으로 이동(FLIP), Button은 로딩 라벨↔중앙 Spinner 교차, Avatar는 네트워크로 새로 받은 이미지 페이드인이다. 선택 컨트롤은 포인터 조작만 움직이고 키보드·프로그램 변경·최초 렌더는 즉시 반영하며, `reduce`에서는 위치·확대 전환을 빼고 opacity만 남는다. 곁들여 Button은 로딩 중 폭이 변하지 않도록 Spinner를 흐름 밖으로 옮겼고, Checkbox와 Avatar는 숨긴 요소가 레이아웃에 남던 `[hidden]` 문제를 고쳤다(자세한 내용은 `docs/decisions/2026-09-13-component-motion-api.md`).

## 0.14.0

### Minor Changes

- 84aad10: compound 20종의 서브컴포넌트를 named export로도 내보낸다(`StatePanelRoot`, `TabsContent`, `DialogTrigger` 등). 객체 export는 그대로다. 빌드가 모든 모듈에 `'use client'`를 붙이므로 서버 컴포넌트에서 `StatePanel.Root`처럼 객체 속성으로 접근하면 undefined가 됐던 문제의 해법이다. `Tabs.Content`는 `tabIndex`를 소비자가 덮어쓸 수 있다(기본 0).
- 948b18c: 승격 2차: `SaveStatus`(저장 상태 4종 leaf), `MultiSelect` 검색 입력(`search="trigger" | "content"`)과 `onCreate` Promise 생성 흐름, `FileInput` compound(선택·드롭·검증). 디자인 검토 반영 — 다크 `fg-neutral-weak` 대비 상향(검사 쌍 추가), Slider hit box 24px·미채움 트랙 `stroke-neutral`, StatePanel 제목 t5, responsive Tabs wide 모드에서 고아 tabpanel role 제거.

## 0.13.1

### Patch Changes

- b3a5280: 배포 자동화(npm trusted publishing) 검증 릴리스. README에 배포 방식 한 줄 추가, 기능 변경 없음.

## 0.13.0

### Minor Changes

- efefc7c: dg-studio 승격 1차 컴포넌트 및 기능 추가: StatePanel, Slider, RadioGroup variant="segmented", Tabs responsive, Alert actions slot
  
  - StatePanel: compound(Root, Icon, Title asChild, Description, Actions, Footer) 및 Loading preset 추가
  - Slider: leaf 컴포넌트, size(small, medium) 지원, FieldContext 연동, --dds-slider-fill CSS 변수 트랙 채움
  - RadioGroup: variant="segmented" 및 size(small, medium, large) 지원 (horizontal 강제)
  - Tabs: responsive prop 지원 (matchMedia 기반, wide 화면에서 List 숨김 및 Content 전체 표시)
  - Alert: actions slot prop 추가 (description 아래 가로 액션 flex 렌더)

## 0.12.0

### Minor Changes

- d01b896: Skeleton, Avatar, Separator, Collapsible, Accordion 컴포넌트를 추가한다.

  - Seed Design 패턴을 DDS 토큰·compound API·접근성 관습에 맞게 적용
  - 각 컴포넌트의 barrel·subpath export와 Storybook 상태 데모 추가
  - controlled 상태, 키보드 탐색, reduced motion, 이미지 fallback, ARIA 연결 검증 추가
  - Checkbox·RadioGroup 라벨과 NotificationBadge 숫자의 수직 정렬을 광학적으로 보정

## 0.11.0

### Minor Changes

- 068e925: 어드민 1차 컴포넌트 5종 — Table·Card·Tabs·Pagination·Breadcrumb
  
  5종 전체가 "로직은 소비자, DDS는 마크업·스타일·접근성"의 결이다.
  
  - `Table`: 스타일드 마크업 compound(가로 스크롤 래퍼 내장). 정렬·선택·필터는 소비자 몫(tanstack 등 자유)
  - `Card`: 단일 요소 컨테이너 + `asChild`. 내부 구조는 자유
  - `Tabs`: **automatic 활성화**(화살표 포커스 = 즉시 전환, APG tabs)·Home/End·roving. 비활성 패널은 hidden이라 폼 상태가 보존된다
  - `Pagination`: 마크업 조각(Root·List·Item·Link·Previous·Next·Ellipsis). `isActive` → `aria-current="page"`, `asChild`로 라우터 Link 연동. 생략 계산은 소비자 몫
  - `Breadcrumb`: nav 마크업 + `Page`(aria-current) + `Separator`(aria-hidden)
  
  신규 토큰 0. 서브패스 5개 추가(`@dg-design/react/tabs` 등).

## 0.10.0

### Minor Changes

- 3ec9ff0: 검토에서 나온 P1 6건 수정
  
  **버그 수정**
  
  - 중첩 오버레이가 조상을 닫던 문제 — `Popover` 안에서 `Select`·`DropdownMenu`를 열면 팝오버가 닫히며 자식까지 언마운트됐다. 단일 열림 싱글턴을 스택으로 바꾸고, 자손 패널 클릭을 바깥 클릭 판정에서 면제했다. 형제 단일 열림 계약은 그대로다
  - `Select`·`RadioGroup`의 controlled 값을 `undefined`로 되돌려도 UI가 따라오지 않던 문제 — 폼 리셋 시 옛 값을 계속 표시했다. controlled 판정을 값이 아니라 prop 존재로 바꿨다
  - `Checkbox`·`Switch`·`RadioGroup`이 `Field`와 연동되지 않던 문제 — 라벨 클릭이 컨트롤을 조작하지 못하고 `aria-invalid`·`aria-describedby`도 걸리지 않았다
  
  **토큰**
  
  - `--dds-z-overlay` 신설 — 오버레이가 전부 `z-index: auto`라 소비 앱의 sticky 헤더 밑에 깔렸다
  - `--dds-color-fg-neutral-weak` 신설 — `fg-disabled`가 비활성 컨트롤과 보조 텍스트를 겸해 `Field` 설명문·그룹 라벨이 WCAG AA에 미달(3.36:1)했다. 신규 토큰은 5.03:1(라이트)·5.61:1(다크)이고 대비 검사에도 추가됐다
  
  **패키징**
  
  - 컴포넌트별 서브패스 export 추가 — `@dg-design/react/button`처럼 딥임포트가 가능해져 CSS 트리셰이킹이 동작한다(Button만 쓸 때 41.4KB → 4.3KB). 기존 `@dg-design/react` 진입점은 그대로다
  
  **후속 (B1·B2)**
  
  - 목록에서 뺀 옵션이 `Select`의 닫힌 상태 typeahead로 선택되던 문제 — 옵션 등록 캐시가 소비자가 제거한 값을 계속 후보로 들고 있었다
  - `Field` 안 `RadioGroup`에 접근 이름이 없던 문제 — `FieldContext.labelId`를 추가하고 그룹이 `aria-labelledby`로 참조한다
  
  **Button (C2·A1·D1)**
  
  - `Button`에 `intent="critical"` 추가 — 삭제·탈퇴 같은 파괴적 액션 버튼을 만들 수 없었다. `critical`에 solid·weak의 hover/pressed 토큰 4종이 함께 신설됐다
  - `Button`에 `asChild` 추가 — 링크를 버튼 외관으로 렌더할 수 있다
  - `Button` 테스트 신설 — 컴포넌트 중 유일하게 테스트가 없었다
  
  **알림 묶음 (A2·A3·A4)**
  
  - `Toast` 추가 — `useToast()` 훅으로 띄우는 일시 알림. 모달 위에서도 보이고 조작된다
  - `Alert` 추가 — intent 6종 인라인 메시지. 신규 색 토큰 0
  - `Spinner`·`Progress` 추가, `Button`에 `loading` 추가
  - **live region 정책 신설** — critical intent는 `role="alert"`, 나머지는 `role="status"`. DDS에 live region이 하나도 없어 비동기 결과가 스크린리더에 전달되지 않던 문제
  - 토큰 `--dds-z-toast`·`--dds-duration-spin`·`--dds-easing-linear` 신설
  
  **버그 수정 (B3~B6)**
  
  - `ContextMenu`가 닫힐 때 포커스가 트리거로 돌아오지 않고 사라지던 문제
  - `Tooltip` Provider 그룹에서 다른 툴팁이 열려 있는데도 지연 생략이 풀리던 문제
  - `DropdownMenu` 트리거의 ArrowUp이 마지막 항목이 아니라 첫 항목으로 열리던 문제
  - 닫히는 오버레이가 퇴장 애니메이션 동안 `inert` 상태가 되던 문제
  
  **일관성·접근성 다듬기 (D2~D8)**
  
  - 값까지 같던 오버레이 keyframes를 공용으로 (`keyframes` 26 → 16개, 시각 변화 없음)
  - `closeOnEscape`·`closeOnOutsideClick`을 `DropdownMenu`·`Select`·`MultiSelect`에도 노출(기본값 동일 — 동작 무변경)
  - `Popover`에 `initialFocusRef` 추가 (`Dialog`·`Sheet`와 같은 이름·타입)
  - `Select`·`MultiSelect`·`DropdownMenu` 트리거에 `aria-controls`, `Tooltip`·`HoverCard` arrow에 `aria-hidden`
  - i18n: `Toast.Provider`의 `closeLabel`, `MultiSelect.Trigger`의 `formatCount`
  - `RadioGroup` 비활성 테두리를 `Checkbox`와 같은 정책으로, transition easing 토큰 4곳 적용

## 0.9.0

### Minor Changes

- 23db6e5: MultiSelect·Sheet·ContextMenu 추가 (파생 3종)
  
  - MultiSelect: 다중 선택 — 트리거는 요약 텍스트("n개 선택됨"), 선택해도 패널 유지(토글), `name` 지정 시 값마다 hidden input. Field 연동·aria-multiselectable
  - Sheet: 4방향(left·right·top·bottom) 슬라이드 모달 오버레이 — Dialog의 presence·모달 스택·inert 재사용
  - ContextMenu: 우클릭 메뉴 — 커서 좌표 배치, 브라우저 기본 메뉴 차단. **마우스 전용**(Shift+F10·터치 long-press 미지원, 같은 동작이 다른 UI로도 도달 가능해야 함)
  - 내부: 옵션 수집·typeahead·열린 상태 키보드를 `internal/select-core`로 추출, `use-presence`·`dialog-stack`을 `internal/`로 이동, `use-overlay-position`이 floating-ui `VirtualElement` 허용
- f38a906: NotificationBadge·HoverCard 추가 (소형 묶음 2)
  
  - NotificationBadge: count·dot 알림 배지 — `count`/`max`(기본 99, 초과 시 "99+")/`isShowEmpty`(0 표시)/`intent`(critical 기본·brand), 신규 토큰 0
  - HoverCard: hover 전용 리치 프리뷰 오버레이 — Root·Trigger(asChild)·Content(+arrow), openDelay 700/closeDelay 300, 콘텐츠 hover 유지, 포커스로 열리지 않음(시각 사용자 보조 UI)

## 0.8.0

### Minor Changes

- cd69b8d: TextArea 자동 확장·RadioGroup 방향·Badge outline 테두리 variant 추가입니다.
  
  **TextArea 자동 높이 제어:**
  - 컴포넌트: `<TextArea>` — `<textarea>` 전용, TextField 동형 외관·상태
  - 크기: size `medium`/`large` 지원
  - 상태: hover·focus·invalid·disabled·readonly 5종 (TextField 패턴 동일)
  - autoResize prop: `boolean`, 기본 `false`
    - `false`: 네이티브 `rows` + `resize: vertical` (사용자 수동 조정)
    - `true`: CSS `field-sizing: content` 구현으로 입력 높이에 따라 자동 확장 (Firefox 폴백: scrollHeight 동기화)
  - Field 연동: label·describedby·invalid 자동 (TextField 동일)
  - CSS: text-field.css 토큰값 완전 재사용
  - 새 토큰: 0개
  
  **RadioGroup 화합물 & 방향:**
  - 구조: `RadioGroup.Root` 상태·context → `RadioGroup.Item` 라벨 래핑 (Checkbox 동형)
  - 네이티브: `input[type=radio]` + 공유 `name` 속성
  - Props (`Root`):
    - `value`: 선택값 (제어형)
    - `defaultValue`: 기본값 (비제어형)
    - `onValueChange`: 값 변경 콜백
    - `name`: form 제출용 name 속성
    - `orientation`: `vertical`(기본) / `horizontal` — 화살표 키 네비게이션 축 제어 (세로면 ↑↓, 가로면 ←→)
  - 화살표 roving: Checkbox의 roving-focus 재사용, orientation 축 지원 확장 (기존 상하→좌우 추가)
  - 네이티브 라디오 기본 동작 우선 — roving과 이중 처리 회피 (`preventDefault` 조정)
  - 시각: Checkbox 박스의 원형 라디오닷 (checked = bg-brand-solid 계열)
  - disabled·focus-visible: Checkbox 관습 동일 (3중 매칭)
  - Controlled/uncontrolled: useControllableState
  - 새 토큰: 0개
  
  **Badge outline variant:**
  - 기존: `solid` / `weak` (2종 × intent 6 = 12조합)
  - 신규: `outline` (배경 투명, 테두리·글자 `fg-{intent}`)
  - 토큰: 기존 `fg-{intent}` 재사용 (새 토큰 0개)
  - 대비: `fg-{intent} on bg-layer-default` 4.5:1 WCAG AA 검사로 자동 커버 (비텍스트 3:1 기준 충족)
  - 기존 24조합 무회귀 (solid·weak 변경 없음)
  - Storybook: 매트릭스 스토리에 outline 열 추가 (variant 3 × intent 6 = 18조합)
  - VR: 기준 이미지 visual-baseline 워크플로 갱신 (로컬 `-u` 금지)
  
  **CSS & 구현:**
  - TextArea: `packages/react/src/text-area/`
    - text-area.css (@layer dds, `.dds-text-area--*` 클래스)
    - use-auto-resize.ts (field-sizing vs scrollHeight 판단 로직)
    - TextArea.tsx (컴포넌트 껍데기)
  - RadioGroup: `packages/react/src/radio-group/`
    - radio-group.css (@layer dds, `.dds-radio-group--*` 클래스)
    - roving-focus 재사용 (packages/react/src/internal/roving-focus.ts, orientation 축 지원 확장)
    - RadioGroup.tsx (Root·Item compound)
  - Badge: `packages/react/src/badge/badge.css` 수정 (outline variant 스타일 추가)
  
  **테스트 및 VR:**
  - vitest:
    - TextArea: autoResize toggle, Field 연동(label·describedby·invalid), disabled·readonly, 상태 5종 × size 2
    - RadioGroup: 선택·화살표 이동(orientation별 축 정확성)·disabled 건너뜀·name 공유·controlled/uncontrolled, roving 포커스 기본
    - Badge: outline variant 렌더 + intent 6종 대비 검사, 기존 solid·weak 24조합 무회귀
    - 기존 74건 무회귀 보증
  - Playwright 기능:
    - RadioGroup: 화살표 이동 1~2케이스 (orientation별)
    - 스토리 부재 시 스킵 가드
  - VR: StateMatrixStory 관습 (TextArea·RadioGroup·Badge 각 매트릭스 스토리, 자동 편입)
  
  **주의:**
  - TextArea `rows` prop: 구현 판단 (기본값 3 또는 사용자 명시)
  - RadioGroup roving과 네이티브 화살표 이중 처리: preventDefault 위치 정확히 (두 칸씩 이동 버그 회피)
  - Badge 기준 이미지: outline 추가 시 diff 발생 예상 → CI에서 기존 solid·weak 먼저 픽셀 확인 후 갱신
  - tokens.css 신규 토큰 불필요 — TextArea·RadioGroup·Badge 모두 기존 토큰 재사용
- 9a08fe2: Tooltip·Popover 경량 오버레이 2종 추가입니다.
  
  **Tooltip — 자동 지연·hover/focus 트리거:**
  - 구조: `Tooltip.Provider`(지연 그룹 스코프) + `Tooltip.Root` + `Tooltip.Trigger`(asChild) + `Tooltip.Content`(+arrow)
  - Provider 그룹 스킵: openDelay 기본값 위임, 그룹 내 하나가 열려 있으면 인접 트리거 이동 시 지연 생략
  - 트리거: hover(mouseenter/leave) + focus(탭 포커스 포함, `:focus` 기반)
  - 닫힘: blur·ESC·스크롤에서 닫힘
  - 접근성: `role="tooltip"` + 트리거에 `aria-describedby` 자동 연결
  - 색: `bg-neutral-solid` + `fg-neutral-contrast` 재사용 (새 토큰 0개)
  - 비인터랙티브: 툴팁 안 포커스 가능 요소 금지 (문서화)
  - arrow: floating-ui 미들웨어 기본 활성, 회전 사각형·flip 시 위치 자동
  - 애니메이션: duration-fast·easing-out, reduced-motion 대응
  - 스택: ESC 라우팅 미등록, 자체 ESC 처리
  
  **Popover — 자유 콘텐츠 비모달:**
  - 구조: `Popover.Root` + `Popover.Trigger`(asChild, 클릭 토글) + `Popover.Content`(+arrow) + `Popover.Close`
  - use-overlay 재사용: 비모달 스택 등록(ESC 라우팅)·외부 클릭 닫힘·presence·floating·단일 열림
  - autoFocus prop: 기본 `true`, true면 열릴 때 Content 포커스 + 닫힐 때 트리거 복귀(Dialog 관례)
  - 닫힘 prop: closeOnEscape·closeOnOutsideClick (이름 위임)
  - 패널: bg-layer-default + shadow-overlay + radius (DropdownMenu 계열), role 기본 미지정(위임)
  - arrow: floating-ui 미들웨어 prop(기본값 위임), 회전 사각형·flip 시 위치 자동
  - 애니메이션: duration-fast·easing-out, reduced-motion 대응
  
  **공통:**
  - 새 토큰: 0개 (기존 재사용)
  - 파일 구조:
    - Tooltip: `packages/react/src/tooltip/` (tooltip.css, use-delay.ts, Tooltip.tsx + Provider)
    - Popover: `packages/react/src/popover/` (popover.css, Popover.tsx)
    - 공유: `packages/react/src/internal/use-overlay.ts` (상태·presence·portal·floating·단일열림·비모달 스택·바깥클릭·복귀)
  
  **테스트 및 VR:**
  - vitest:
    - Tooltip: 지연 타이머(fake timers)·Provider 그룹 스킵·describedby·focus(탭 포커스)·blur·ESC·스크롤
    - Popover: autoFocus 양쪽(true/false)·클릭 토글·외부 클릭·ESC·단일 열림
    - hover 이벤트는 jsdom 한계(mouseenter 디스패치)
    - 기존 101건 무회귀 보증
  - Playwright 기능:
    - Tooltip: 실 hover 열림/이탈 닫힘(지연 포함), focus 열림
    - Popover: 클릭 토글·외부 클릭, ESC
  - VR:
    - 신규 스토리는 기준 없음 → 스킵 → visual-baseline 워크플로 경유
    - 스토리 id: `tooltip--functional-demo`, `popover--functional-demo`
    - arrow 포함 라이트·다크 매트릭스
    - 기존 기준 무영향
  - Storybook: 두 컴포넌트 데모 + StateMatrixStory
  
  **주의:**
  - Tooltip Provider 밖 사용 시 단독 지연으로 동작(에러 금지)
  - 탭 포커스 열림 채택으로 터치에서 "버튼 액션 + 툴팁 동시 발생" — 트레이드오프 수용, 문서화 필요
  - hover 지연 테스트 CI 타이밍: Playwright 로케이터 대기 + 넉넉한 지연 마진

## 0.7.0

### Minor Changes

- 28ae3ce: Select 폼 단일 선택 오버레이 화합물 컴포넌트와 typeahead 네비게이션입니다.
  
  **Select 화합물 컴포넌트 6종:**
  - 구조: `<Select.Root>` 상태·context 래퍼 → `Select.Trigger` 선택 버튼 (TextField 동형 외관) → `Select.Content` 오버레이 패널 → `Select.Option` 선택지 → `Select.Group` 섹션 그룹 → `Select.Label` 그룹 라벨
  - Barrel export: `Select` 하나만 공개 (`Select.Root`, `Select.Trigger`, 등)
  - 상태 모드: `value`+`onValueChange` 제어형, `defaultValue` 비제어형 겸용 (useControllableState 훅)
  - Role: Content `role="listbox"`, Option `role="option"` + `aria-selected` (DropdownMenu roving 재사용, role만 변경)
  
  **Trigger 외관:**
  - TextField 동형: `stroke-neutral` 테두리, size medium/large 지원, placeholder 회색 표시 (value 없을 때)
  - disabled 3중 매칭 (`:is(:disabled,[disabled],[data-disabled])`)
  - invalid: Field context 소비 → `stroke-critical` 테두리 + `aria-invalid` (TextField 패턴 동일)
  - 오른쪽 caret 인라인 SVG (열림 시 회전 위임)
  - aria-expanded, aria-haspopup="listbox" 속성
  
  **Roving 포커스 & Typeahead:**
  - Roving tabindex: 화살표 상/하 순환, Home/End로 처음/끝, disabled 항목 자동 건너뜀 (DropdownMenu 로직 재사용)
  - 열릴 때: 선택된 옵션에 포커스 + scrollIntoView, 없으면 첫 옵션
  - 닫힌 상태 화살표·Enter·Space = 열기만 (값 변경 없음)
  - Typeahead (문자 버퍼 + 1초 타임아웃, 대소문자 무시 prefix 매치):
    - 열린 상태 = 포커스 이동 (화살표처럼)
    - 닫힌 상태 = 값 직접 변경 (네이티브 select 관례)
    - 문자 키만 값 변경, 화살표·Enter·Space는 "열기만" 정책과 별개
  
  **Dismissal & 단일 열림:**
  - 선택 시 onValueChange 호출 + 자동 닫힘 + Trigger 포커스 복귀
  - 외부 클릭 닫힘 (진정한 outside 판정, Trigger 재클릭 토글)
  - ESC는 Dialog 스택 라우팅 공유 (DropdownMenu 패턴)
  - 단일 열림 정책: 다른 Select가 열리면 기존 Select 닫힘
  
  **비모달 오버레이:**
  - DropdownMenu 패턴 동일: inert 속성 미부여, 스크롤 잠금 없음
  - Dialog 스택 modal 플래그 공유 (기존 비모달·모달 분리)
  - 포커스 trap 없음 (비모달, Tab 순환 코드 없음)
  
  **Floating 위치 계산:**
  - @floating-ui/dom 재사용 (DropdownMenu와 동일)
  - placement: `bottom-start` (기본값), prop으로 오버라이드 가능
  - 미들웨어: flip·shift, offset 4
  - autoUpdate 활성화
  - 패널 min-width: Trigger 너비 이상 (size 미들웨어 위임)
  
  **Portal & 애니메이션:**
  - Dialog의 portal 컨테이너 패턴 재사용
  - Presence: use-presence 재사용
  - 애니메이션: fade + scale, duration-fast (150ms), easing-out, prefers-reduced-motion 대응
  
  **폼 제출:**
  - name prop 있으면 `<input type="hidden" name value>` 렌더
  - 없으면 미렌더 (선택적)
  
  **Field 연동:**
  - Field.Label 클릭 → Trigger 포커스 (htmlFor는 button에도 유효)
  - describedby·aria-invalid 자동 (Field context 소비)
  - TextField 패턴 동일
  
  **CSS & 토큰:**
  - `@layer dds` · `.dds-select--root` 클래스
  - Content: DropdownMenu와 동일 (bg-layer-default + shadow-overlay)
  - Option: 최소 높이 x8·패딩 t4, 하이라이트 bg-transparent-hover
  - Trigger: TextField 토큰 재사용
  - 새 토큰 추가 없음
  
  **테스트 및 VR:**
  - vitest: value 상태(controlled/uncontrolled/defaultValue), 열림 시 선택 옵션 포커스, typeahead(열림·닫힘 양쪽, 타임아웃 fake timers), 닫힌 화살표=열기만, 선택 닫힘·복귀, hidden input(존재·값 반영), Field 연동(label 클릭·invalid), disabled 옵션 건너뜀, aria(combobox·listbox·option·selected), 기존 Dialog 33건·DropdownMenu 15건 무회귀
  - Playwright 기능: 열기→화살표→Enter 선택 값 반영, typeahead 점프(열림·닫힘), 외부 클릭, Field label 클릭 포커스, Dialog 안 Select에서 ESC가 Select만 닫힘
  - VR: 열림 고정 스토리 2건 (라이트·다크) — `select--functional-demo` (기본) + `select--with-field-demo` (Field 연동), 기준은 visual-baseline 워크플로 대기
  
  **구현 파일:**
  - `packages/react/src/select/` — 패키지 구조 DropdownMenu 동일
    - use-select.ts (헤드리스 훅, roving 재사용)
    - use-typeahead.ts (버퍼·타임아웃 로직)
    - floating-select.ts (위치 계산 모듈)
    - Select.tsx (컴포넌트 껍데기)
    - select.css (@layer dds, Trigger·Option·Content 스타일)
  - roving 로직 재사용:
    - 기존 DropdownMenu roving 추출 검토 (공유 utility 추진 또는 복제 — 구현 판단)
    - Dialog·DropdownMenu 기존 테스트 회귀 확인
  
  **주의:**
  - tokens.css에 새 토큰 추가 없음 (TextField·DropdownMenu 토큰 재사용)
  - roving-focus 등 공유 로직을 internal로 옮기면 DropdownMenu 경로 수정 필요 → 이동 시 기존 테스트 재실행 (회귀 보증)
  - typeahead 닫힌 상태 값 변경과 "닫힌 화살표 열기만"의 공존: 키 이벤트 분기 명확히 (문자 키만 값 변경, 화살표·Enter·Space는 열기)
  - Trigger 라벨이 Option children에서 오는데 value만 아는 상태에서 라벨 역참조 필요 → Radix식 ItemText 등록 또는 옵션 스캔 (구현 판단)
  - react-dom peer 미변경 (DropdownMenu에서 이미 required)

## 0.6.0

### Minor Changes

- f5382b9: DropdownMenu 비모달 오버레이 화합물 컴포넌트와 @floating-ui 위치 시스템입니다.
  
  **DropdownMenu 화합물 컴포넌트 6종:**
  - 구조: `<DropdownMenu.Root>` 상태·context 래퍼 → `DropdownMenu.Trigger` 열기 버튼 (asChild) → `DropdownMenu.Content` 오버레이 패널 → `DropdownMenu.Item` 액션 항목 → `DropdownMenu.Separator` 분리선 → `DropdownMenu.Label` 섹션 라벨
  - Barrel export: `DropdownMenu` 하나만 공개 (`DropdownMenu.Root`, `DropdownMenu.Trigger`, 등)
  - 상태 모드: `open`+`onOpenChange` 제어형, `defaultOpen` 비제어형 겸용 (useControllableState 훅)
  - Role: Content `role="menu"`, Item `role="menuitem"`. Item disabled 지원 (`:is(:disabled,[disabled],[data-disabled])` 3중 매칭)
  
  **Floating 위치 계산:**
  - @floating-ui/dom 의존성 추가 (minimumReleaseAge 3일 게이트, 성숙 버전 하한)
  - placement 기본값: `bottom-start` (Trigger 기준), prop으로 오버라이드 가능
  - 미들웨어: flip (화면 경계 회피), shift (스크롤 포함 정렬)
  - autoUpdate 활성화: viewport scroll·window resize 추적
  
  **키보드 내비게이션 & 포커스:**
  - Roving tabindex: 화살표 상/하 순환, Home/End로 처음/끝, disabled 항목 자동 건너뜀
  - Enter/Space: 현재 항목 선택, ESC: 메뉴 닫힘 (Dialog 스택 라우팅 공유)
  - 타이핑 검색(typeahead) 미포함
  - 열림 시 첫 항목 포커스(또는 Content 자체 — APG 관례 판단 구현 시), 닫힘 시 Trigger 복귀
  
  **Dismissal & 단일 열림:**
  - 외부 클릭 닫힘 (진정한 outside 판정, Trigger 재클릭 토글)
  - 항목 선택(onSelect 콜백 호출) 시 자동 닫힘
  - 단일 열림 정책: 모듈 레벨로 다른 메뉴가 열리면 기존 메뉴 닫힘
  - ESC는 Dialog 스택 라우팅 공유 (최상단만 닫힘)
  
  **비모달 오버레이:**
  - 배경 `inert` 속성 미부여 (Dialog와 달리 배경 비활성화 없음)
  - 스크롤 잠금 없음 (body overflow 수정 안 함)
  - Dialog 스택에 `modal` 플래그 추가: 비모달 엔트리는 ESC 라우팅만 참여, inert·잠금은 모달 엔트리만 계산
  - 기존 Dialog 테스트 회귀 필수 (33건)
  
  **Portal & 애니메이션:**
  - Dialog의 portal 컨테이너 패턴 재사용 (body 직속 자기 div)
  - Portal `role="menu"` 직접 삽입 (Dialog Overlay 문법 미사용)
  - 포커스 trap: 비모달이므로 inert 없음, Tab 순환도 코드 없음 (Content roving tabindex만 관리)
  - Presence: use-presence 재사용 (computed CSS duration 읽기)
  - 애니메이션: fade (opacity) + scale (0.96→1, 수직 2%) 조합, duration-fast (150ms), easing-out, `prefers-reduced-motion: reduce` 즉시 표시
  
  **CSS & 토큰:**
  - `@layer dds` · `.dds-dropdownmenu--root` 클래스
  - Content: `bg-layer-default` + `shadow-overlay` 토큰
  - Item hover/highlight: `bg-transparent-hover` 계열 (치수·색 위임)
  - Separator: 구분선 (색·높이 토큰)
  - radius: r4 (기존 dimension 토큰)
  
  **테스트 및 VR:**
  - vitest: 열림/닫힘, roving tabindex 이동·순환, disabled 건너뜀, 단일 열림(둘째 메뉴 열면 첫째 닫힘), 항목 선택 닫힘, aria role, controlled/uncontrolled 상태, 기존 Dialog 33건 회귀
  - Playwright 기능: 열기→화살표 이동→Enter 선택, ESC 닫힘+Trigger 포커스 복귀, 외부 클릭, Dialog 안 메뉴에서 ESC가 메뉴만 닫힘 (비모달 검증)
  - VR: 열림 고정 스토리 추가 (라이트·다크, 동적 열거 자동 편입, 기준은 visual-baseline 워크플로)
  
  **구현 파일:**
  - `packages/react/src/dropdown-menu/` — 패키지 구조 Dialog 동일
    - use-dropdown-menu.ts (헤드리스 훅)
    - use-single-open.ts (메뉴 전용 단일 열림)
    - floating-menu.ts (위치 계산 모듈)
    - DropdownMenu.tsx (컴포넌트 껍데기)
  - `packages/react/src/internal/` — dialog-stack.ts에 modal 플래그 추가 (기존 동작 불변 필수)
  - Dialog 패턴 재사용: use-presence, useControllableState, portal 컨테이너
  
  **주의:**
  - tokens.css에 새 토큰 추가 없음 (기존 토큰 재사용)
  - react-dom peer 미변경 (Dialog에서 이미 required)

## 0.5.0

### Minor Changes

- 70169a4: Dialog 화합물 컴포넌트와 자체 구현 오버레이 시스템입니다.
  
  **Dialog 화합물 컴포넌트 7종:**
  - 구조: `<Dialog.Root>` 상태·context 래퍼 → `Dialog.Trigger` 열기 버튼 → `Dialog.Overlay` 배경 → `Dialog.Content` 다이얼로그 박스 → `Dialog.Title` aria-labelledby 연결 → `Dialog.Description` aria-describedby 연결 → `Dialog.Close` 닫기 버튼
  - Barrel export: `Dialog` 하나만 공개 (`Dialog.Root`, `Dialog.Trigger`, 등)
  - 상태 모드: `open`+`onOpenChange` 제어형, `defaultOpen` 비제어형 겸용 (useControllableState 훅)
  - 포커스 관리: 열림 시 Content 기본 포커스(tabIndex=-1), `initialFocusRef` prop으로 오버라이드 가능. 닫힘 시 열기 전 요소로 복귀
  - Dismissal: ESC 키 닫힘(기본), `closeOnEscapeKeyDown` prop으로 끄기 가능. 오버레이 클릭 닫힘(기본), `closeOnBackdropClick` prop으로 끄기 가능
  - 중첩 스택: 싱글턴 모듈 레벨 스택으로 관리. ESC 또는 Overlay 클릭은 최상단 다이얼로그만 닫음. 스크롤 잠금은 refcount(첫 열림 시 잠금, 마지막 닫힘 시 해제)
  - Focus trap: 배경 inert 속성. 열림 시 스택상 이전 다이얼로그들에 `inert` 부여, 닫힘 시 복원. Tab 순환 코드 없음
  - Portal: React.createPortal로 body 직속 렌더
  
  **애니메이션:**
  - 열림/닫힘 모두 애니메이션 재생: fade(opacity) + scale(transform) 조합
  - CSS 애니메이션만 사용(Web Animations API 미사용)
  - 퇴장 애니메이션: animationend/transitionend 이벤트 대기 → unmount, 안전 타임아웃 폴백(500ms)
  - `prefers-reduced-motion: reduce` 감지 시 애니메이션 제거, 즉시 표시/숨김
  
  **Accessibility:**
  - Content: `role="dialog"` `aria-modal="true"` 자동 부여
  - Title/Description: 렌더된 것만 자동 id 생성 및 Content의 `aria-labelledby`/`aria-describedby` 연결
  - aria-describedby: Field 패턴처럼 Set으로 관리(실제 마운트된 것만 포함)
  
  **CSS & 토큰:**
  - `@layer dds` · `.dds-dialog--root` 클래스
  - Overlay: `bg-overlay` 토큰 사용
  - Content: `shadow-overlay` + `bg-layer-default` 토큰 사용
  - 애니메이션: duration은 `duration-fast`(열림) · `duration-base`(닫힘), easing은 `ease-out-cubic`
  
  **react-dom peer 전환:**
  - `peerDependencies.react-dom`의 `optional: true` 제거 (Dialog의 createPortal 필수)
  - peerDependenciesMeta 필드 자체는 유지되나 react-dom은 선택 사항 아님
  
  **테스트 및 VR:**
  - vitest: 스택 push/pop, ESC 라우팅, presence 타임아웃, controlled/uncontrolled 상태, aria 연결, inert 속성
  - Playwright 기능 테스트: 열기→ESC→포커스 복귀, 중첩 ESC 최상단만, 오버레이 클릭, inert 실효
  - VR: 열림 고정 스토리 추가 (라이트·다크, 동적 열거 자동 편입)
  
  **구현 파일:**
  - `packages/react/src/dialog/` — use-dialog.ts(헤드리스 훅), use-presence.ts(퇴장 presence), dialog-stack.ts(싱글턴 스택), Dialog.tsx(컴포넌트 껍데기)
  - `packages/react/src/internal/merge-refs.ts` 재사용
  - 기존 Field 패턴(compound, context, aria 연결) 참고·재사용

## 0.4.0

### Minor Changes

- 2e15a5a: Field 화합물 컴포넌트와 TextField를 추가했습니다. Form 필드의 라벨·설명·에러 메시지를 선언형으로 연결하고, stroke 축의 첫 소비자(error 테두리)로 error 상태를 지원합니다.
  
  **Field 화합물(복합) 컴포넌트:**
  - 구조: `<Field.Root>` 래퍼 → context에서 id·invalid 전파
    - `Field.Label` — htmlFor 자동 연결
    - `Field.Description` — aria-describedby 연결, 보조 텍스트
    - `Field.ErrorMessage` — aria-describedby 연결, 에러 시 렌더. `fg-critical` 색상 적용, aria-live="polite" role="status"
  - Barrel export: `Field` 하나만 공개, 내부 컴포넌트는 조합 전용
  - 테스트: Label 클릭 시 TextField 포커스, aria-describedby 자동 구성, ErrorMessage 존재 시 aria-invalid 반영
  
  **TextField 컴포넌트:**
  - 한 줄 `<input>` 전용 — textarea/multiline 없음
  - Field 통합: context 활용 시 id·invalid·describedby 자동 연결. **단독 사용도 동작** — useId로 자체 id 생성
  - 상태 축: 5종
    - 기본 테두리 `stroke-neutral` + placeholder `fg-disabled` 계열
    - hover: 테두리 강조(스타일 위임)
    - focus: `:focus-visible` 표준 관행(outline)
    - invalid: `stroke-critical` 테두리(ErrorMessage 존재 시 자동)
    - disabled: `:is(:disabled,[disabled],[data-disabled])` 3중 매칭 + `bg-disabled`/`fg-disabled` 토큰, 테두리 무광
    - readonly: `bg-neutral-weak` 계열 배경 적용(입력 불가 시각 분리)
  - size 축: medium(기본) · large — 폼 컨트롤 축 통일
  - 미포함: prefix/suffix 슬롯, asChild, intent 축
  
  **구현 세부:**
  - CSS: `@layer dds` · `.dds-text-field--size_medium` 클래스 · CVA + 수기 CSS (Checkbox·Switch 관습 동형)
  - 호버 스타일 구현 (스펙 위임 항목): border-color 강조 — neutral-700(light) / neutral-300(dark)
  - focus 상태 구현 (스펙 위임 항목): `:focus-visible` outline 표준 관행 (테두리 전환은 미사용)
  - readonly 구분 스타일 구현 (스펙 위임 항목): `bg-neutral-weak` 배경으로 시각적 비활성화 표시
  
  **테스트:**
  - Field 통합: Label 클릭 포커스, aria-describedby 포함성, ErrorMessage aria-invalid 연동
  - TextField 단독: 자체 id 생성·유지, input 입력·변경 동작
  - 기존 관습: user-event 사용(fireEvent 금지), vitest + jsdom

## 0.3.0

### Minor Changes

- bd9ddbf: Checkbox와 Switch 폼 컨트롤 2개를 추가했습니다. stroke 축의 첫 소비자이며, vitest 테스트 인프라도 동시 도입합니다.
  
  **Checkbox 컴포넌트:**
  - 구조: `<label class="dds-checkbox">` 래핑 + 숨긴 네이티브 `input[type=checkbox]` + 시각 박스 + children이 라벨 텍스트
  - checked 시각: `bg-brand-solid`(+hover/pressed 쌍) 재사용, 체크마크는 인라인 SVG(`fg-brand-contrast`)
  - unchecked: 테두리 `stroke-neutral`, hover 시 박스에 `bg-transparent-hover` 적용
  - indeterminate prop(boolean) — DOM 프로퍼티로 설정, 시각은 가로줄. ref+effect로 구현
  - disabled: `:disabled, [disabled], [data-disabled]` 3중 매칭 + `bg-disabled`/`fg-disabled`/`stroke` 무광
  - focus-visible: 기존 관습(박스에 outline) 적용
  - intent 축 없음 — brand 고정(색 토큰 신규 추가 0개)
  
  **Switch 컴포넌트:**
  - 구조: label 래핑 Checkbox와 동일, `input[type=checkbox] role="switch"`
  - 트랙+썸: CSS만 구현. checked 트랙 `bg-brand-solid`(+상태쌍), unchecked 트랙은 `bg-neutral-weak` 등 기존 neutral 계열 토큰 사용
  - 썸 이동 transition + `prefers-reduced-motion: reduce`에서 제거
  - 새 색 토큰 금지 — 기존 semantic + 신설 stroke 2개 안에서 해결
  - disabled/focus-visible: Checkbox 규칙 동일
  
  **공통:**
  - size 축: `medium`(기본) · `large` 2단. 두 컴포넌트 이름 축 통일.
  - CVA + `@layer dds` + `.dds-checkbox--size_medium` · `.dds-switch--size_medium` 클래스 관습(Button·Badge와 동형)
  - 클릭 타깃·a11y 연결: 네이티브에 위임. label htmlFor 수작업 불필요.
  - asChild 없음 — label 래핑 구조와 충돌
  
  **테스트 인프라:**
  - vitest + jsdom + @testing-library/react 최소 구성 도입
  - 최소 케이스: Checkbox 토글·label 클릭 연동·indeterminate DOM 프로퍼티 반영·disabled 무반응, Switch role=switch·토글
  - `pnpm --filter @dg-design/react run test` 스크립트 추가
  - CI에 test 단계 추가 (build 뒤 typecheck 앞)
  - indeterminate ref 로직 등장 → AGENTS.md "로직 컴포넌트 등장" 트리거 성립 기록
  
  **삭제 및 미포함:**
  - intent 축 — 수요 확인 전 선투자 금지. brand 고정으로 충분
  - RadioGroup — 다음 릴리스 후보. Checkbox 관습 확립이 먼저
  - 헤드리스 훅 분리 — ref 몇 줄에 과함. Dialog급 로직에서 첫 적용
  - indeterminate 폼 제출 값 처리 — 네이티브 동작(unchecked 취급) 그대로

## 0.2.0

### Minor Changes

- a2fd2ed: Badge 컴포넌트를 추가했습니다. Intent 축의 첫 소비자로 6종 intent × 2 variant × 2 size 조합을 지원합니다.
  
  **컴포넌트 축:**
  - `intent`: brand · neutral · critical · positive · warning · informative (6종)
  - `variant`: solid · weak (2종)
  - `size`: medium · large (2종)
  - 기본값: neutral · weak · medium
  
  **주요 기능:**
  - `asChild` prop — `@radix-ui/react-slot`으로 `<a>` 등 임의 엘리먼트에 스타일 위임
  - `truncate` prop(boolean, 기본 false) — true면 label에 `max-width: 100%; overflow: hidden; text-overflow: ellipsis` 적용
  
  **구현:**
  - CSS: `@layer dds` · `.dds-badge--intent_*` 클래스 · CVA + 수기 CSS
  - `@radix-ui/react-slot` 의존성 추가 (주간 1.78억 DL, 최신 유지)
  - 비인터랙티브 — hover/pressed/disabled/focus 규칙 없음

### Patch Changes

- e0f365f: 패키지 메타데이터를 보강했습니다. MIT 라이선스를 명시하고 LICENSE 파일을 배포 아카이브에 포함하며, repository·homepage·bugs·description·keywords 필드를 추가해 npm 페이지에서 저장소로 이동할 수 있게 했습니다. 코드 동작 변화는 없습니다.
- 841d3c8: exports의 `"import"` 조건을 `"default"`로 바꿔 CJS 도구(Jest 등)에서 `ERR_PACKAGE_PATH_NOT_EXPORTED`로 해석이 막히던 문제를 고쳤습니다. react-dom은 현재 어떤 컴포넌트도 사용하지 않아 `peerDependenciesMeta`로 optional 표시했습니다.

## 0.1.0

### Minor Changes

- 5af25d5: 0.1.0 첫 릴리스 — 토큰 파이프라인(OKLCH 파생 팔레트 + WCAG 대비 검증 + Tailwind v4 브릿지)과 Button 컴포넌트를 공개한다.
