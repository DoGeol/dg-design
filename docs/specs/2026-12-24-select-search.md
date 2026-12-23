# 검색되는 단일 Select 스펙

## 메타

- 생성: 2026-12-24 · 상태: **구현 완료(2026-12-24)** · 유형: 브라운필드, 공개 API 추가만(검색을 켜지 않은 Select는 동작·DOM 불변)
- 대상: `@dg-design/react/select`. 새 컴포넌트·하위 경로·토큰·의존성 없음. react minor
- 근거: [구성 규칙](../decisions/2026-09-05-component-composition-rules.md), [승격 2차 결정](../decisions/2026-09-06-studio-promotion-batch-2-implementation.md)(MultiSelect 검색), [P5 표시 방식](2026-10-09-p5-presentation.md)

## 문제

Select의 키보드 검색은 앞글자 맞춤뿐이다. 담당자·시간대처럼 후보가 수십에서 수백이면 가운데 글자로 찾을 수 없고, 서버에서 후보를 받는 화면도 만들 수 없다. MultiSelect를 한 개로 제한하면 값이 배열이고 골라도 닫히지 않는다. Popover로 직접 조립하면 역할·활성 옵션·조합 입력·폼 값을 앱이 다시 만들어야 해서 예제만으로는 풀리지 않는다.

**새 컴포넌트는 만들지 않는다.** 구성 규칙 6번(기존 compound에 variant 하나로 표현되는가)에 걸린다. 값·폼·트리거·옵션·Sheet가 Select와 같고 다른 것은 패널 안 입력 하나다. 2026-08-16 Select 스펙은 검색형을 별개 컴포넌트로 미뤘지만, 그 뒤 MultiSelect가 `search` prop으로 같은 일을 했다. React Aria도 Select 안에 Autocomplete와 SearchField를 넣어 만든다.

**검색 부품(`Select.Search`)도 만들지 않는다.** MultiSelect처럼 Content가 입력을 직접 그린다. "입력, 목록, 안내" 순서와 listbox 밖 배치가 보장된다.

**자리는 패널 안 하나다.** 트리거가 계속 버튼이라 값 표시·폼·칩·PropertyField 조합이 그대로고 데스크톱과 모바일 구조가 같다. 트리거가 입력인 형태는 한 칸에서 고른 값과 검색어를 구분하는 규칙과 새 외관이 필요하다. 요구가 생기면 `"trigger"`를 더해도 기존 사용처는 깨지지 않는다.

## 가장 작은 API

```tsx
<Field.Root>
  <Field.Label>담당자</Field.Label>
  <Select.Root name="assignee" search="content" searchProps={{ placeholder: "이름 검색" }}>
    <Select.Trigger placeholder="선택하세요" />
    <Select.Content>
      {people.map((p) => (
        <Select.Option key={p.id} value={p.id} textValue={`${p.name} ${p.email}`}>{p.name}</Select.Option>
      ))}
    </Select.Content>
  </Select.Root>
</Field.Root>
```

서버 검색은 `filter={null}`에 `onSearchChange`를 쓰고, 상태 문구는 `emptyText`로 바꾼다. 첫 목록은 앱이 화면을 그릴 때나 `onOpenChange`에서 불러온다(열 때 `onSearchChange`는 부르지 않는다).

```tsx
<Select.Root search="content" filter={null} onSearchChange={search} value={id} onValueChange={setId}>
  <Select.Trigger placeholder="선택하세요">{assignee?.name}</Select.Trigger>
  <Select.Content emptyText={error ? "불러오지 못했습니다." : loading ? "불러오는 중…" : undefined}>
    {loading ? null : people.map(/* Select.Option */)}
  </Select.Content>
</Select.Root>
```

| `Select.Root` prop | 타입 | 기본 | 뜻 |
| --- | --- | --- | --- |
| `search` | `"content"` | 없음 | 패널 맨 위에 검색 입력을 둔다. MultiSelect와 같은 이름·값 |
| `filter` | MultiSelect의 `filter`와 같은 타입 | 옵션 `text`의 정규화 포함 비교 | `null`이면 거르지 않는다 |
| `onSearchChange` | `(value: string) => void` | 없음 | 검색어가 바뀔 때. 닫으면서 비울 때도 `""`로 부른다 |
| `searchProps` | MultiSelect의 `searchProps`와 같은 타입 | 없음 | `placeholder`·`aria-label`·핸들러. 핸들러는 내부 동작보다 먼저 불린다 |

`Select.Content`의 `emptyText`는 이름과 타입이 그대로다. 검색을 켜면 "보일 옵션이 없을 때의 문구"가 되고 기본은 "검색 결과가 없습니다."이며 `null`이면 넣지 않는다(MultiSelect와 같음). 검색이 없으면 지금처럼 준 경우에만 보인다.

## 동작 계약

**역할과 포커스.** 트리거는 `button[role=combobox]` 그대로다. 패널 안은 `input[role=searchbox]`, `div[role=listbox]`, `div[role=status]` 순서다. 실제 포커스는 열릴 때 검색 입력에 가서 닫힐 때까지 머문다. 활성 옵션은 입력의 `aria-activedescendant`와 옵션의 `data-active`로 표시하고, 입력에 `aria-controls`(listbox)와 `aria-autocomplete="list"`를 붙인다. `aria-selected`는 고른 값만 뜻한다. React Aria Autocomplete의 기본도 이 가상 포커스다.

**활성 옵션.** 검색어가 비어 있으면 고른 값, 없거나 disabled면 첫 옵션이다. 검색어가 바뀌면 첫 결과로 옮긴다. 고른 값이 결과 중간에 남아 있어도 Enter는 맨 위 결과를 고른다. 검색어가 그대로인데 목록만 바뀌면 유지하고, 활성 옵션이 사라졌을 때만 같은 규칙으로 다시 정한다. 활성이나 검색어가 바뀌면 활성 옵션을 보이는 자리로 스크롤한다. 목록만 바뀌면(이어 불러오기 등) 스크롤을 그대로 둔다. 글자 바로 뒤에 붙어 온 Enter도 그 검색어의 첫 결과를 고른다.

| 키(입력에 포커스) | 동작 |
| --- | --- |
| 글자 | 거르고 첫 결과를 활성으로 |
| ArrowDown · ArrowUp | 보이는 활성 가능 옵션을 순환. disabled는 건너뜀 |
| Enter | 활성 옵션을 누른 것과 같다(`Select.Option`의 `onClick`도 불림). 고르고 닫는다. 후보가 없으면 아무 일도 없다 |
| Home · End | 입력 커서의 네이티브 이동 |
| Escape | 닫고 트리거로. 검색어를 먼저 지우는 단계는 없다 |
| Tab · Shift+Tab | 팝오버는 닫고 트리거의 다음·이전 칸으로. Sheet의 Tab은 "닫기" 버튼으로 |

- **전파**: 입력의 키 이벤트는 Escape만 밖으로 보낸다(메뉴 등 React 조상의 글자 이동에 걸리지 않게). 그래서 `Select.Content`의 `onKeyDown`은 타이핑을 받지 않는다. 필요하면 `searchProps.onKeyDown`을 쓴다. 후보가 없을 때를 포함해 조합 중이 아닌 Enter는 항상 기본 동작을 막는다.
- **닫힌 트리거의 글자 키**는 열기만 한다. 앞글자로 값을 바로 바꾸는 동작은 검색을 켜지 않은 Select에만 남는다. MultiSelect와 같고, 많은 후보에서 값이 조용히 바뀌지 않는다. 그 글자는 검색어에 넣지 않는다(버튼에서는 한글이 낱자로 온다).
- **IME**: 조합 중 Enter·방향키로 이동하거나 고르지 않는다. 조합을 확정한 뒤의 Enter가 고른다. 조합 취소 Escape는 닫지 않는다.
- **한글 중간 글자**: 조합 중 글자로도 바로 거른다. 지금 기본 필터(NFKC)로 "김철수"를 치면 ㄱ·기·김ㅊ·김처·김철ㅅ에서 결과가 0개가 되어 안내가 깜박인다. 공용 정규화를 NFKD로 바꿔 이 다섯 단계가 모두 맞는다. 받침이 다음 글자로 넘어가는 경우(이영희의 "잉", "이영흐")는 남는다. 같은 이름 판정은 바뀌지 않지만 MultiSelect 기본 검색도 "기"로 "김"을 찾게 되므로 changeset에 적는다.
- **제어·비제어**: 값·열림 계약은 그대로다. 같은 값을 다시 고르면 알리지 않고 닫는다. 검색어는 비제어뿐이고 퇴장 애니메이션이 끝나면 비운다. 끝나기 전에 다시 열면 여는 순간 비운다. 고르는 순간에는 비우지 않는다(닫히는 목록이 다시 늘어난다).
- **트리거 표시**: 고른 옵션이 걸러지거나 서버 결과에서 빠져도 값·폼 값·이름은 남는다. 이름은 마지막으로 본 라벨이고, 본 적 없는 값(DB에서 온 초깃값)은 값 문자열이므로 앱이 `Select.Trigger` children으로 준다. 검색을 켜면 placeholder 색은 값이 없을 때(`undefined`, 또는 맞는 옵션이 없는 `""`)만 쓴다. 검색 없는 종속 Select는 목록에서 뺀 값이 placeholder로 돌아가는 지금 동작을 지킨다.
- **빈·로딩·오류**: `role=status` 요소를 패널과 함께 미리 두고 문구만 넣고 뺀다. 불러오는 동안 옛 옵션을 남기면 Enter가 그 옵션을 고르므로, 앱은 `onSearchChange`에서 바로 로딩 상태로 바꾸고 옵션을 비운다. 재요청·지연·응답 순서는 앱 몫이다.
- **모바일**: `presentation="auto"`·`"sheet"`는 기존 `SelectSheet`를 쓴다. 높이는 `fit`이 아니라 `tall`로 고정한다. `fit`은 아래에 붙어 결과가 줄면 입력이 내려가고 화면 키보드에 가려진다. 결과가 0개면 터치 스크린리더로 나갈 길이 없으므로 맨 아래에 "닫기" 버튼을 둔다(MultiSelect "완료"와 같은 이유). 입력 글자 16px·높이 44px, 옵션 48px는 기존 토큰이 맞춘다.
- **포인터**: 옵션·묶음 제목·안내를 눌러도 입력에서 포커스를 빼앗지 않는다(입력과 "닫기" 밖의 `mousedown` 기본 동작을 막음). hover는 활성 옵션을 옮기지 않는다.
- **폼**: `SelectFormValue`가 단일 값을 싣는다. 검색 입력은 포털에 있어 바깥 폼에 속하지 않으므로 값이 섞이지 않는다. 폼이 네이티브 모달 `dialog`를 감싸 포털이 그 안에 붙어도 Enter는 제출하지 않는다. `required`·`disabled`·reset 계약은 불변이다.
- **SSR**: 닫힌 첫 렌더는 지금과 같다. 검색 입력은 열린 뒤에만 있다.
- **접근성 이름**: 검색 입력은 `searchProps`의 `aria-label`·`aria-labelledby`를 쓰고, 둘 다 없으면 Field 라벨(없으면 트리거)을 가리킨다. placeholder로 이름을 대신하지 않는다. listbox와 Sheet 이름은 지금과 같다.
- **ref·속성**: MultiSelect 검색 모드와 같다. Content의 `ref`와 나머지 속성은 listbox에, 팝오버의 `className`·`style`과 칩 트리거용 최소 폭은 패널에 붙는다. 옵션의 `id`는 `aria-activedescendant`가 가리키므로 컴포넌트가 정한다. 옵션에 직접 준 `hidden`은 필터와 합친다.
- **묶음과 고대비 모드**: 보이는 옵션이 없는 묶음은 제목까지 숨긴다. 고대비 모드는 배경을 지우므로 `[data-active]`에 `Highlight` 외곽선을 준다(`MultiSelect search="trigger"`에도 걸린다).
- **알려진 한계**: 팝오버 폭과 위아래 위치는 보이는 결과에 따라 바뀔 수 있다(MultiSelect 패널 검색과 같음). 옵션을 전부 그리므로 수천 개면 서버 검색을 쓴다.

## 재사용할 기존 코드와 새 코드

경로는 `packages/react/src/` 기준이다.

| 기존 코드 | 쓰임 |
| --- | --- |
| `multi-select/multi-select-search.tsx:37-45,97-100,122-130,135-142,157-172,176-208` | 정규화·필터·검색어·hidden·빈 판정·활성 추적·닫을 때 비우기·옵션 id·이동. `internal/select-search.tsx`로 **옮긴다** |
| 같은 파일 `:279-282,433-469,515-518` | IME 판정, 패널 입력, status. 공용 부분만 같은 파일로 옮기고 화살표·Enter 처리는 각자 넘긴다 |
| 같은 파일 `:131-133,144-152,174,210-253,471-508,519-523` | 만들기(onCreate). MultiSelect에 **남긴다**. 활성 추적이 만들기 항목을 구분하므로(`:99,168`) `CREATE_VALUE`는 옮긴 파일에 두고 MultiSelect가 가져다 쓴다 |
| `multi-select/multi-select-content.tsx:47,102-133` | 패널 구조와 속성 배분의 본보기 |
| `internal/select-core.ts:211,263-315` | `closeOnTab`, `useOptionRegistry`의 `labelOf`(마지막 라벨) |
| `internal/select-sheet.tsx:10`, `internal/select-form.tsx:10`, `internal/use-overlay.ts:86` | Sheet 껍데기(높이 prop만 추가), 폼 값, 포커스 복귀 |
| `internal/use-overlay-position.ts:34,109` | 안쪽 listbox 높이 계산은 그대로 쓴다. `:109`는 문서 순서상 먼저인 검색 입력(`:focus`)을 잡아 활성 옵션을 놓치므로 `[data-active]`를 먼저 찾게 고친다 |
| `multi-select/multi-select.css:65-76,88-91,98-105,107-110,116-136,165-167` | 입력 기본 모양·placeholder·목록 스크롤·빈 묶음·status·패널 입력·활성 배경. `select.css`로 옮기고 Select의 패널 입력·안내는 `dds-select__search`·`dds-select__status` 이름을 쓴다. MultiSelect의 클래스 이름은 시각 기준(`multiselect--sheet-state-matrix`의 txt)에 적혀 있어 그대로 두고 같은 규칙에 함께 건다. `:98`은 `aria-multiselectable` 조건을 빼고 "부품은 줄지 않는다" 뒤에 둔다 |

- 공용 훅은 `enabled`·`activeDescendant`와, 검색어가 바뀌거나 활성이 사라질 때 먼저 고를 값을 정하는 선택 인자 하나를 받는다. MultiSelect는 이 인자를 주지 않아 지금 규칙을 지킨다. `useMultiSelectSearch`의 반환 모양은 유지해 `MultiSelect.tsx`·context·option·content를 고치지 않는다(`MultiSelect.tsx:78`의 NFKC 설명만 바꾼다).
- `Select.tsx`(477줄)는 상한에 가까워 Content를 `select/select-content.tsx`로 나누고 다시 내보낸다. Root에 prop 4개와 훅 배선, Trigger에 라벨 폴백과 글자 키 분기, Option에 `hidden`·`id`·`data-active`·`optionsChanged`를 더한다. 검색이 없으면 context에 `search: undefined`를 넣는다. 새 공개 타입 export는 없다.

## 하지 않는 것

- 트리거 자체가 입력인 콤보박스, 자유 입력값, 새 항목 만들기, 값 지우기 버튼
- `searchValue`·`defaultSearchValue`, `loading`·`error` prop, 내장 지연, 결과 순위·강조, "ㄱㅊㅅ" 같은 초성 검색
- 가상 스크롤, 후보 수에 따라 검색을 자동으로 켜기, 기존 Select 기본 동작 변경

## 합격 조건

`select/select-search.test.tsx`(user-event, 조합 이벤트만 기존 테스트처럼 `fireEvent`):

- [x] 열면 포커스가 searchbox에 있고 `aria-activedescendant`가 고른 옵션의 id다. 값이 없거나 disabled 값이면 첫 활성 가능 옵션이다.
- [x] 가운데 글자를 치면 맞는 옵션만 보이고, 고른 값이 결과에 남아 있어도 Enter는 첫 결과를 고른다. 닫히고 포커스가 트리거로 온다. 옵션 `onClick`이 한 번 불리고, 거기서 `preventDefault`하면 값과 열림이 그대로다.
- [x] 방향키는 disabled·hidden을 건너뛰어 순환하고 그동안 `document.activeElement`는 searchbox다.
- [x] 조합 중(`isComposing`, `keyCode 229`) Enter·방향키는 값과 활성을 바꾸지 않고, 조합 뒤 Enter는 고른다.
- [x] 검색어 "기", "김ㅊ", "김처"에서 "김철수"가 보인다. MultiSelect도 같다.
- [x] 결과 0개에서 Enter는 값과 열림을 바꾸지 않는다. status에 기본 문구, `emptyText` 문구, `null`이면 빈 내용이 나온다.
- [x] `filter={null}`이면 거르지 않는다. 옵션 교체 뒤 Enter는 새 목록에서 고르고, 고른 옵션이 빠져도 트리거 이름이 남는다. children으로 이름을 준 초깃값에는 `data-placeholder`가 없다.
- [x] 닫으면 검색어가 비고 `onSearchChange("")`가 한 번 불린다. FormData에는 고른 값 하나만 실린다.
- [x] 닫힌 트리거에서 글자 키는 열기만 하고 `onValueChange`를 부르지 않는다. 검색 없는 Select는 지금처럼 값을 바꾼다.
- [x] searchbox의 접근 이름이 Field 라벨이고 `searchProps["aria-label"]`이 그것을 이긴다.
- [x] `presentation="sheet"`: dialog 안 searchbox에 포커스, 고르면 닫힘, "닫기"는 값을 바꾸지 않고 닫는다.
- [x] 기존 Select·MultiSelect 테스트가 단언 수정 없이 통과한다.

Playwright(`select-search.spec.ts`)·문서:

- [x] 화면 아래쪽 긴 목록에서 뒤쪽 값을 고른 채 열면 활성 옵션이 목록 안에 보인다. 검색 입력은 고정되고 목록만 스크롤된다. 묶음 제목을 눌러도 입력에 포커스가 남고, Tab은 다음 필드로 간다.
- [x] 모바일 밀도 Sheet에서 결과가 줄어도 입력의 y좌표가 같다. 입력 글자는 16px다. `forced-colors`에서 활성 옵션에 외곽선이 있다.
- [ ] 닫힌 상태의 검색 데모·시간대 긴 목록 스토리, `skill-src/select.tsx`의 "5~15개쯤" 안내 수정과 검색·서버 검색 예제, 생성물, changeset(minor), `docs/INDEX.md`.
- [ ] `docs/follow-ups.md` 실기기 QA에 추가: iOS VoiceOver·Android TalkBack의 활성 옵션 낭독, 열 때 화면 키보드가 뜨는지와 그때 입력이 보이는지.

## 결정

**MultiSelect의 패널 검색(`search="content"`) 키보드는 그대로 둔다(2026-12-24 사용자 결정).** 새 Select는 검색어를 치고 Enter면 첫 결과를 고르고, MultiSelect는 지금처럼 ↓로 목록에 들어가 고른다. 이미 배포된 키보드 동작을 바꾸지 않는다. 두 컴포넌트의 차이는 `skill-src/multi-select.tsx`에 적는다.

`search="trigger"`의 MultiSelect가 바깥 `fieldset disabled`를 따르게 하는 것(모양과 빈 자리 클릭)은 [Field.Set 스펙](2026-12-24-field-set.md)의 몫이지만 같은 파일이라 함께 고쳤다.
