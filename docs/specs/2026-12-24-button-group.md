# ButtonGroup 스펙

## 메타

- 상태: **구현 완료(2026-12-24)**
- 유형: 새 leaf 껍데기 하나. `@dg-design/react/button`에서 함께 내보낸다(새 하위 경로·의존성·토큰 없음)
- 규모: 작음 — TSX 약 15줄, CSS 약 50줄, 테스트·예제 별도
- 판별: [구성 규칙](../decisions/2026-09-05-component-composition-rules.md) 1번(메뉴 항목은 앱 소유) → 조합은 앱이 한다. 3번(공유 상태 없음) → context 없이 클래스만. `Button`은 객체 compound가 아니라 leaf라 `Button.Group`이 아닌 `ButtonGroup`이다

## 문제

- "발행 | ▾"처럼 주 행동과 그 변형을 붙인 버튼이 없다. `Button`과 `DropdownMenu.Trigger asChild`를 나란히 두면 동작은 되지만 한 덩어리로 보이지 않는다.
- 모서리와 간격은 앱이 `style`로 지울 수 있다. 하지만 이웃에 가려지는 포커스 링, 반쪽만 줄어드는 누름, 이웃으로 넘어가는 모바일 조작 영역(`::before`)은 비공개 클래스를 덮어써야 고쳐진다.

## 가장 작은 API

```tsx
<ButtonGroup aria-label="발행">
  <Button type="submit">발행</Button>
  <DropdownMenu.Root placement="bottom-end">
    <DropdownMenu.Trigger asChild>
      <Button type="button" iconOnly aria-label="다른 발행 방법"><ChevronDownIcon size={16} /></Button>
    </DropdownMenu.Trigger>
    <DropdownMenu.Content>
      <DropdownMenu.Item onSelect={schedule}>예약 발행</DropdownMenu.Item>
      <DropdownMenu.Item onSelect={saveDraft}>초안으로 저장</DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Root>
</ButtonGroup>
```

| prop | 타입 | 메모 |
| --- | --- | --- |
| `aria-label` 또는 `aria-labelledby` | string, 하나 필수(타입) | 묶음의 이름. `role="group"` 고정 |
| 그 밖 | `div` 속성, `ref` | `className`·`style` 통과 |

- `DropdownMenu.Root`는 DOM을 만들지 않고 `Content`는 `body`로 나가므로, 묶음의 DOM 자식은 `button` 두 개뿐이다. `:first-child`·`:last-child`로 충분하다.
- **`intent`·`variant`·`size`는 버튼마다 적는다.** 버튼이 두세 개뿐이다. 묶음에 두면 모든 `Button`이 context를 읽고, 메뉴·팝오버 안의 버튼이 물려받지 않게 따로 막아야 한다. 나중에 더해도 기존 코드가 깨지지 않는다. 한 묶음에는 같은 `variant`·`size`를 쓴다.

## 동작 계약

### 모양

- **모서리**: 맞닿는 쪽만 0. 논리 속성(`border-start-end-radius` 등)이라 RTL도 맞는다. 바깥 모서리는 크기별 Button 값 그대로다.
- **구분선**

| variant | 구분 | 이유 |
| --- | --- | --- |
| `solid`·`weak` | 1px 틈(뒤가 비침) | intent·다크·비활성마다 선 색을 고르지 않아도 된다 |
| `outline` | 1px 겹쳐 선 하나. **뒤 버튼이 비활성·로딩이면 1px 틈** | 안쪽 그림자 두 줄이 붙으면 2px가 된다. 비활성은 테두리가 사라져(`button.css:219-223`) 겹치면 두 버튼이 한 덩어리로 붙는다 |
| `ghost` | `stroke-neutral-weak` 1px 선 | 경계가 없어 틈이 안 보이고 버튼 하나로 읽힌다 |

- **포커스 링**: 기존 2px 링 그대로. 포커스된 버튼을 `z-index: 1`로 올려 옆 버튼에 가리지 않게 하고, 묶음의 `isolation: isolate`로 밖과 겨루지 않게 한다.
- **누름**: 묶음 안에서는 `scale: 0.98`을 끈다. 반쪽만 줄어 이음매가 벌어진다. 누름 색은 남는다.
- **높이**: 라벨이 두 줄 이상이 되거나 글자를 200%로 키워도 두 버튼 높이가 같다. 묶음은 `height: fit-content`라 세로로 늘리는 flex·grid 부모 안에서도 버튼이 늘어나지 않는다. 좁은 폭에서는 라벨 버튼만 줄고 아이콘 버튼은 폭을 지킨다.
- **고대비**: Button의 기존 규칙(`button.css:293-300`)이 각 버튼에 테두리를 그린다. 추가 규칙 없음.

### 조작

- **폼**: `Button`은 `type`을 정하지 않아 폼 안에서는 제출 버튼이고, `DropdownMenu.Trigger asChild`도 `type`을 넣지 않는다(`DropdownMenu.tsx:99`). **▾에 `type="button"`이 없으면 메뉴를 열 때 폼이 제출된다**(시제품으로 확인). 예제와 안내에 반드시 적는다. 입력에서 Enter를 누르면 '발행'이 제출한다.
- **키보드**: 버튼마다 Tab으로 멈춘다. 화살표 이동은 두지 않는다. ▾에서 Enter·Space·ArrowDown·ArrowUp으로 메뉴 열기, Esc 뒤 ▾로 포커스 복귀는 `DropdownMenu`가 이미 한다.
- **낭독**: 묶음 이름 "발행", 버튼 "발행", 메뉴 버튼 "다른 발행 방법"(접힘). ▾의 이름은 "더 보기"가 아니라 무엇의 변형인지 적는다.
- **비활성·로딩**: 버튼마다 따로다. 발행 중에 메뉴도 막으려면 '발행'에 `loading`, ▾에 `disabled`를 함께 준다. 묶음이 자동으로 잠그지 않는다.
- **터치·모바일 밀도**: 44 확장 영역(`button.css:285-290`)이 이웃 쪽으로 나오면 '발행' 끝을 눌렀는데 메뉴가 열린다. 묶음 안에서는 이웃 쪽 확장을 0으로 하고 **모자란 폭 전부**를 바깥쪽으로 낸다(기존 식은 양쪽에 절반씩이다). 가운데 버튼은 가로 확장이 없으므로 `xsmall`·`small` 아이콘 버튼을 세 개 이상 붙이지 않는다고 안내한다.
- **IME·제어/비제어·빈 상태**: 값이 없어 해당 없음. 버튼이 하나만 남으면 보통 버튼 모양이다.
- **SSR**: 순수 마크업. 상태·effect 없음.

### 비슷한 부품과의 구분

| 필요한 것 | 쓰는 것 | 낭독·키보드 |
| --- | --- | --- |
| 누르면 실행되는 행동 여러 개를 한 덩어리로 | **ButtonGroup** | 버튼들, Tab |
| 켜고 끄는 보기 옵션(굵게·기울임) | `ToggleGroup` | `aria-pressed`(또는 radio), 화살표 |
| 폼 값 하나 고르기(일·주·월) | `RadioGroup variant="segmented"` | radio, 화살표, 폼 전송 |
| 서로 다른 버튼을 나란히 | flex + `gap` | 붙이지 않는다 |

세로 방향은 만들지 않는다. 나눠진 버튼은 가로뿐이고, 세로 행동 목록은 `DropdownMenu`나 `List`가 맡는다.

## 재사용할 기존 코드

- 버튼 전부: `packages/react/src/button/Button.tsx`의 `Button`. 변경 없음.
- `packages/react/src/dropdown-menu/DropdownMenu.tsx:86-121` — Trigger `asChild`가 Button에 id·aria·키보드를 얹는다. 변경 없음.
- 이름 필수 타입: `packages/react/src/property-field/PropertyField.tsx:9-11`. Avatar.Group까지 세 곳이 쓰므로 `internal/named-group-props.ts`의 `NamedGroupProps` 하나로 뽑았다.
- 이웃 위로 포커스 올리기 선례: `packages/react/src/accordion/accordion.css:113-117`.

## 새로 쓰는 코드

- `Button.tsx` 끝에 `ButtonGroup`(`forwardRef` div). `button.css` 끝에 묶음 규칙.
- `button.css:235-263`의 크기별 `height`를 내부 변수 `--dds-button-height`로 한 번 거친다. 묶음에서만 `height: auto; min-height: var(--dds-button-height)`이고, 줄바꿈하는 버튼에만 `min-width: 0`을 준다(`asChild`는 줄바꿈하지 않아 눌리면 라벨이 ▾에 가려지므로 부모를 넘게 둔다). 묶음 밖 계산값은 그대로다. `pagination.css:37-41`처럼 `height`를 직접 덮는 곳도 영향이 없다.
- 누름 해제는 `button.css:33`(클래스 3개 무게)보다 무거운 선택자여야 한다.
- `src/index.ts` export(감독이 직결), `skill-src/button.tsx`에 예제와 위 구분표 + `build:skill`, `skill-src/dropdown-menu.tsx` 한 줄 안내, `Button.stories.tsx`에 별도 `ButtonGroup` 스토리(variant·intent·크기·비활성, 닫힌 메뉴. StateMatrix는 그대로 둬 VR 기준을 바꾸지 않는다), changeset(minor).

현재 `button.css` 위에 얹은 시제품을 Chromium·WebKit에서 확인했다: 네 variant, 비활성 조합, RTL 모서리, 160px 줄바꿈, 모바일 `xsmall` ▾의 조작 폭 44.

## 하지 않는 것

- `orientation`, 구분선 부품(`ButtonGroupSeparator`), 글자·입력을 끼우는 슬롯, 묶음 `disabled`.
- `SplitButton` preset. 메뉴 항목이 앱마다 달라 preset 조건("구조가 앱과 무관")에 맞지 않는다.
- 마지막에 고른 행동을 주 버튼으로 바꾸는 기억 기능.

## 합격 조건

1. `getByRole("group", { name: "발행" })` 안에 `button` 두 개가 있고, Tab 두 번으로 차례로 닿는다. 이름 없는 `ButtonGroup`은 타입 오류다.
2. ▾를 누르거나 ArrowDown이면 메뉴가 열리고 첫 항목에 포커스가 간다. Esc면 ▾로 돌아온다. '발행'은 메뉴를 열지 않는다.
3. 폼 안의 예제에서 ▾를 눌러도 `submit`이 일어나지 않고, '발행'과 입력의 Enter는 한 번 제출한다.
4. 맞닿는 두 모서리의 반경은 0이고 바깥 네 모서리는 Button 단독과 같다(LTR·RTL).
5. 두 버튼 사이가 `solid`·`weak`는 1px, `outline`은 −1px(뒤 버튼이 비활성이면 1px)이고, `ghost`는 두 번째 버튼에 시작 쪽 1px 테두리가 있다.
6. 폭 160px에서 긴 라벨이 줄바꿈해도 두 버튼의 위·아래가 같고 묶음이 부모를 넘지 않는다.
7. 키보드 포커스를 받은 버튼의 `z-index`가 1이고, 왼쪽 버튼의 링이 옆 버튼 위에 그려진다(스크린샷).
8. 누르는 동안 `scale`이 `none`이고, 묶음 밖 버튼은 0.98 그대로다.
9. `data-dds-density="mobile"`에서 이음매 양쪽 1px 안을 누르면 각각 보이는 그 버튼이 눌린다. `xsmall` ▾의 조작 폭은 44다.
10. 기존 Button·Pagination 테스트와 VR 기준이 바뀌지 않는다.

## 결정 (사용자, 2026-12-24)

1. **`solid`·`weak`의 구분은 1px 틈이다.** 뒤 배경이 비쳐 모든 색에서 규칙 하나로 끝난다. `weak`에서는 옅게 보인다.
