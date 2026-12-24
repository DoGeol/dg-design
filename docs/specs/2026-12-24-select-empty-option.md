# Select 값 비우기 스펙

## 메타

- 생성: 2026-12-24 · 상태: **구현 완료(2026-12-24)** · 유형: 이미 되는 동작을 안내하고 테스트로 고정. 공개 API·CSS·토큰·의존성 추가 없음
- 대상: `@dg-design/react/select`. 스킬 예제와 타입 설명이 배포물에 들어가므로 react patch
- 규모: 아주 작음. 라이브러리 동작 코드 0줄, 타입 설명 1줄, 테스트 약 40줄, 예제 약 20줄
- 근거: [구성 규칙](../decisions/2026-09-05-component-composition-rules.md), [Select 검색 스펙](2026-12-24-select-search.md)("값 지우기 버튼"을 하지 않는 것에 둠)

## 문제

담당자나 시리즈처럼 비워도 되는 값은 고른 뒤 다시 비울 수 있어야 한다. 지금 되는지부터 확인했다.

**된다. `value=""`인 옵션을 하나 두면 된다.** 시제품 테스트 17건으로 확인했고, 기존 Select 테스트도 같이 통과했다. 줄 번호는 `packages/react/src/` 기준이다.

| 필요한 동작 | 지금 | 근거 |
| --- | --- | --- |
| 목록에서 "담당자 없음"을 골라 비우기 | 된다. `onValueChange("")`가 한 번 불린다 | `select/Select.tsx:110`은 `undefined`만 거른다 |
| 트리거 표시 | 그 옵션의 이름이 보통 글자색으로 보인다 | `:266`의 값 비교에 `""`도 맞는다 |
| 폼 값 | `name=`(빈 문자열)로 실린다 | `:204` |
| `required` | 비어 있는 것으로 보고 제출을 막는다 | `internal/select-form.tsx:23,31` |
| 앱이 밖에서 비우기 | 된다. `value`를 `""`나 `undefined`로 바꾸면 placeholder로 돌아간다 | `select/Select.tsx:104`, 기존 테스트 `select.test.tsx:61`, `select-search.test.tsx:425` |
| 한 번에 비우는 버튼 | 된다. 앱이 옆에 `Button`을 두고 값과 포커스를 옮긴다 | 아래 "한 번에 비워야 할 때" |

빈 문자열을 비어 있는 값으로 보는 것은 이미 의도된 동작이다(`select-form.tsx:23`, 검색 스펙의 "맞는 옵션이 없는 `""`"). 모자란 것은 **`value=""` 옵션**을 써도 된다는 안내와, 그것을 지키는 테스트다.

### 수요

**약하다.** dg-studio의 실제 제품 화면에서 비우기가 필요한 곳은 블로그 편집기의 시리즈 하나다. 나머지는 어드민 실험실 하나로 센다(담당자 2곳, 6개 화면이 쓰는 필터 칩 부품 1개). 모두 "없음"이나 "전체" 옵션으로 정상 동작한다.

불편은 `"__none__"`, `"none"`, `"all"` 같은 가짜 값을 양쪽으로 바꾸는 코드 한두 줄이다. 앱 상태가 이미 `""`인 실험실 세 곳은 변환이 통째로 없어지고, 상태가 `null`인 시리즈는 상수 하나만 준다. 목록을 열지 않고 한 번에 비워야 한다는 근거는 찾지 못했다.

## 가장 작은 API

새 prop은 없다. 네이티브 `<option value="">`와 같은 방법이다.

```tsx
<Field.Root>
  <Field.Label>담당자</Field.Label>
  <Select.Root name="assignee" value={assigneeId ?? ""} onValueChange={(next) => setAssigneeId(next || null)}>
    <Select.Trigger />
    <Select.Content>
      <Select.Option value="">담당자 없음</Select.Option>
      {people.map((p) => <Select.Option key={p.id} value={p.id}>{p.name}</Select.Option>)}
    </Select.Content>
  </Select.Root>
</Field.Root>
```

- **빈 옵션은 맨 앞에 하나만 둔다.** Home 키로 바로 간다.
- **문구는 "지우기"가 아니라 상태로 쓴다**("담당자 없음", "전체 상태"). 비운 뒤 트리거에 이 글자가 남고 낭독도 "선택됨"이 된다.
- **비어 있으면 `""`를 준다**(`value={id ?? ""}`, `defaultValue=""`). `value={id ?? undefined}`로 두면 빈 옵션을 골라도 placeholder만 보이고, 다시 고를 때마다 `onValueChange("")`가 또 불린다.
- **"전체"와 "담당자 없음"이 함께 있는 필터**는 둘의 뜻이 다르다. "전체"만 `""`로 두고 "담당자 없음"은 이름 있는 값(`"none"`)을 쓴다. 실험실 일정 화면이 이 경우다.

### 빈 값의 뜻

| 값 | 뜻 | 트리거 |
| --- | --- | --- |
| `""`이고 `value=""` 옵션이 있음 | 비어 있음 | 그 옵션의 이름 |
| `""`인데 그런 옵션이 없음 | 비어 있음 | placeholder |
| `undefined`(prop을 넘김) | 비어 있음. 제어 상태는 유지된다 | placeholder |
| prop을 넘기지 않음 | 비제어 | `defaultValue` 또는 placeholder |
| `null` | 타입 오류. 앱이 `?? ""`로 바꾼다 | JS에서 넘기면 placeholder(계약은 아님) |

`onValueChange`는 계속 `(value: string) => void`다. `string | null`로 넓히면 `onValueChange={setId}`처럼 `string`만 받는 기존 코드가 타입 오류가 된다. 두 번째 행은 이미 쓰는 화면이 있다(문의 답장의 "자주 쓰는 답변"이 `value=""`를 고정하고 고를 때마다 글을 넣는다). `""`의 뜻을 바꾸면 그 화면이 깨진다.

## 방법 비교

| | 빈 옵션(추천) | 트리거의 X 버튼 | 목록 안 "지우기" 줄 |
| --- | --- | --- | --- |
| 새 코드 | 없음 | 새 prop, 감싸는 요소, 크기별 CSS | 빈 옵션을 다르게 부르거나 listbox 밖 버튼 |
| 누르는 횟수 | 두 번 | 한 번 | 두 번 |
| 키보드 | 기존 화살표·Home·글자 이동 | Tab 정지가 하나 는다 | 옵션이면 같다. 밖의 버튼이면 팝오버에서 Tab이 목록을 닫아 갈 수 없다(`internal/select-core.ts:211`) |
| 낭독 | "담당자 없음, 선택됨" | 버튼 이름이 따로 필요하다 | 옵션이면 "지우기, 선택됨"으로 뜻이 어긋난다 |
| 약점 | 긴 목록에서는 맨 위로 올라가야 한다 | 실수로 누르기 쉽다 | 행동과 상태가 섞인다 |

**X 버튼을 만들지 않는 이유.** 수요가 없고, 앱이 `Button`으로 이미 할 수 있다. 비용은 구조에서 나온다.

- 트리거가 `button`이라 X를 안에 넣을 수 없다. 형제로 두려면 감싸는 요소가 생기고 `className`·`ref`·폭 100%를 어디에 붙일지 다시 정해야 한다.
- PropertyField는 트리거의 `::after`가 행 전체를 누름 영역으로 덮는다(`property-field/property-field.css:65-72`). X를 그 위로 올려야 하고, 감싸는 요소에 `position: relative`를 주면 행 전체 누름이 깨진다.
- 영역 크기는 막는 이유가 아니다. 칩 small은 높이가 20이라 24보다 작지만, 기존 Chip small의 제거 버튼도 같은 크기다. 다만 필터 칩은 칩 전체가 목록을 여는 자리라 X와 붙으면 잘못 누르기 쉽다.

**다른 부품과 비교.** 단일 선택 트리거에 지우기 X를 둔 DDS 부품은 없다.

- MultiSelect: 고른 옵션을 다시 눌러 뺀다. 트리거 검색형은 칩의 X와 빈 입력의 Backspace로도 뺀다(`multi-select/multi-select-search.tsx:261-270,324-328`). 전부 비우는 버튼은 없다.
- DatePicker: 창 안에 "지우기" 버튼이 있다(`date-picker/picker/DatePicker.tsx:103-104`). 달력에는 빈 날짜 칸이 없어 버튼이 필요하다. Select는 목록에 빈 항목을 둘 수 있다.
- DataTable 열 필터: 창 안에 "지우기" 버튼이 있다(`data-table/view/DataTableColumnFilter.tsx:55-67`).
- shadcn의 `showClear`는 트리거가 입력인 Combobox의 prop이다. 버튼형 Select와 구조가 다르다.

### 한 번에 비워야 할 때

앱이 옆에 버튼을 둔다. 버튼이 사라지면 포커스를 잃으므로 트리거로 옮긴다. 시제품에서 동작을 확인했다. 부품이나 예제로 더하지는 않는다.

```tsx
<Select.Trigger ref={triggerRef} placeholder="선택하세요" />
…
{id && <Button onClick={() => { setId(""); triggerRef.current?.focus(); }}>담당자 지우기</Button>}
```

서로 독립된 화면 둘이 이 조합을 되풀이하면 그때 `Select.Trigger`의 prop으로 올릴지 본다. 빈 값의 뜻이 `""`로 정해져 있어 `onValueChange` 타입을 바꾸지 않고 더할 수 있다.

## 동작 계약

동작은 모두 기존과 같다. 빈 옵션에서 달라 보일 수 있는 것만 적는다.

- **키보드**: 열면 고른 옵션에 포커스가 간다. Home으로 빈 옵션에 가서 Enter나 Space로 비운다. 검색형의 Home은 입력 커서를 옮기므로 화살표나 검색어로 간다.
- **닫힌 트리거의 글자 키**(검색 없는 Select): 빈 옵션도 앞글자 후보다. "ㄷ"을 치면 지금 값 다음부터 찾으므로 뒤에 "도경수"가 있으면 그쪽이 먼저고, 없으면 "담당자 없음"으로 비워진다. 네이티브 select와 같은 방식이라 예외를 두지 않는다.
- **Delete·Backspace**: 아무 일도 하지 않는다. APG 선택 전용 콤보박스 예제의 키 표에 없고, 화면에 단서 없이 값이 사라진다.
- **포커스**: 비우면 목록이 닫히고 트리거로 돌아간다. 값이 `""`이면 다시 골라도 알리지 않는다.
- **값이 `undefined`일 때 열고 바로 Enter**: 첫 옵션을 고르는 기존 동작이라 빈 옵션이 맨 앞이면 `onValueChange("")`가 불린다. 빈 옵션이 없으면 첫 사람이 골라지므로 새로 생기는 문제가 아니다.
- **낭독**: 빈 옵션도 `role="option"`이고 비어 있으면 `aria-selected="true"`다. live region을 더하지 않는다.
- **검색형·IME**: 빈 옵션도 글자로 찾는다("없음"). 다른 이름을 치면 숨는다. **`filter`에서 예외로 두어 항상 보이게 하지 않는다.** 맨 앞 후보가 되어 "김"을 치고 Enter를 누르면 값이 지워진다(확인함). 조합 중 Enter 계약은 그대로다.
- **서버 검색**(`filter={null}`): 같은 이유로 앱은 검색어가 비었을 때만 빈 옵션을 넣는다.
- **required**: 빈 옵션을 골라도 제출은 막힌다. 네이티브 select와 같다. 꼭 골라야 하는 칸이면 빈 옵션을 빼고 `placeholder`를 쓴다.
- **reset**: `defaultValue`로 돌아간다. `defaultValue`가 없으면 `undefined`로 돌아가고 알리지 않는다.
- **칩 필터**: `value=""` 옵션을 "전체 상태"로 쓰고 `active={value !== ""}`를 준다. 이미 `"all"`을 쓰는 화면은 그대로 둬도 된다.
- **터치**: 옵션 한 줄이라 높이와 Sheet가 그대로다. 목록은 고른 값 자리에서 열리고 터치에는 Home 키가 없어, 긴 목록에서는 위로 밀어 올려야 한다. 후보가 많으면 `search="content"`를 쓴다.
- **모바일 밀도·PropertyField·xsmall·RTL·고대비**: 모양을 바꾸지 않아 추가 규칙이 없다.
- **SSR**: 옵션을 Content에 직접 두면 첫 렌더부터 빈 옵션의 이름이 보인다. 사용자 컴포넌트로 감싼 옵션의 기존 한계는 같다.

## 재사용할 기존 코드와 새 코드

| 기존 코드 | 쓰임 |
| --- | --- |
| `select/Select.tsx:104-119,204,266-269,327` | 제어 판정, 알림, 폼 값, 표시. **고치지 않는다** |
| `internal/select-form.tsx:10-41` | 빈 값과 `required` 판정 |
| `internal/select-core.ts:105,193-205` | `""`도 옵션으로 읽고, 열 때 그 자리로 포커스 |

| 새로 쓰는 것 | 내용 |
| --- | --- |
| `select/Select.tsx`의 `SelectOptionProps.value` | 설명 한 줄: `` `""`는 "없음"·"전체"처럼 비어 있음을 고르는 옵션이다. `required`는 채우지 못한다. `` |
| `select/select-fixes.test.tsx` | 아래 테스트 2건. `select-search.test.tsx`는 490줄이라 파일 상한에 닿으므로 검색형도 여기 둔다 |
| `packages/react/skill-src/select.tsx` | "비울 수 있는 값" 예제 `Clearable` 하나, "언제 쓰나" 한 줄, `Select.Option` 표 설명과 검색형 주의 한 줄. `build:skill`로 생성물 갱신 |
| changeset(patch), `docs/INDEX.md` 한 줄 | |

스모크 테스트가 예제의 export를 전부 렌더하므로 예제 등록은 따로 없다. Storybook 스토리는 더하지 않아 시각 기준이 그대로다.

## 하지 않는 것

- 트리거의 X 버튼, `clearable`·`onClear` prop, `Select.Clear` 부품
- Delete·Backspace로 비우기, 고른 옵션을 다시 눌러 비우기(기존 화면의 동작이 바뀐다)
- `null`을 받는 `value`, `onValueChange` 타입 변경, 빈 옵션 자동 삽입과 기본 문구
- 빈 옵션일 때 트리거 글자를 회색으로 바꾸기(필터의 "전체 상태"까지 흐려진다)
- dg-studio의 가짜 값 정리. 잘 동작하므로 그 화면을 손볼 때 바꾸면 된다

## 합격 조건

vitest(user-event):

- [x] `name`·`required`·`defaultValue="kim"`에서 열고 Home, Enter를 누르면 `onValueChange`가 `""`로 한 번 불리고 포커스가 트리거에 있다. 트리거에 빈 옵션의 이름이 보이고 `data-placeholder`가 없다. FormData는 `[["assignee", ""]]`, `checkValidity()`는 `false`다. 다시 열면 빈 옵션이 `aria-selected="true"`이고 포커스를 받으며, 다시 골라도 알리지 않는다.
- [x] 검색형: 다른 이름을 치면 빈 옵션이 숨고, "없음"을 치고 Enter를 누르면 비워진다.
- [x] 새 예제가 스모크를 통과한다. 기존 Select 테스트는 바뀌지 않고, 스토리를 더하지 않아 시각 기준도 그대로다.
- [ ] `check:skill`과 전체 `typecheck`가 통과한다(생성물을 다시 만들고 빌드한 뒤 CI에서 확인).

Sheet, 밖에서 비우기, 같은 값 다시 고르기는 같은 코드를 지나고 기존 테스트가 따로 지키므로 되풀이하지 않는다.

## 결정

**빈 옵션 방식으로 하고 X 버튼은 만들지 않는다**(2026-12-24 승인). 나중에 더해도 기존 코드가 깨지지 않는다.

## 확인하지 않은 것

- Chromium·WebKit에서는 `Clearable` 예제를 키보드(Home, Enter)로 비우는 것만 봤다. 스크린리더 낭독과 실기기는 확인하지 않았다.
- X 버튼은 시제품을 만들지 않았다. PropertyField와 부딪힌다는 판단은 CSS를 읽은 추정이다.
