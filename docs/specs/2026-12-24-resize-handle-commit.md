# ResizeHandle 확정 콜백 스펙

## 메타

- 생성: 2026-12-24 · 상태: **구현 완료(2026-12-24)**. dg-studio 교체는 npm 발행 뒤 별도 PR · 유형: 브라운필드, 선택 prop 하나 추가
- 대상: `@dg-design/react/resize-handle`의 `ResizeHandle`·`useResizeHandle`. 새 컴포넌트·하위 경로·토큰·의존성 없음. react minor
- 규모: 작음. `use-resize-handle.ts` 33줄 추가·10줄 삭제(267→290줄), `ResizeHandle.tsx` 2줄 추가. CSS 변경 없음
- 근거: [ResizeHandle 스펙](2026-10-27-resize-handle.md), [리뷰 수정 결정](../decisions/2026-12-23-review-fixes.md)(드래그 중 Escape), [구성 규칙](../decisions/2026-09-05-component-composition-rules.md)(leaf + 선택형 훅)

## 결론

- **`onValueCommit` 하나를 더하면 dg-studio의 두 편집기는 손잡이를 `ResizeHandle`로 바꿀 수 있다.** Chromium에서 지금 훅과 새 어댑터를 같은 조작으로 나란히 돌려 확인했다.
- **콜백만으로 끝나지는 않는다.** CSS 기본 폭 다시 재기, 브라우저 저장과 그 예외, CSS 변수 쓰기는 앱에 남는다(189줄, 지금 244줄). 원래 스펙이 소비자 몫으로 정한 일이다. 이력서 손잡이에는 CSS 두 줄도 더해야 한다. DDS에 두 번째 prop을 더해야 하는 항목은 나오지 않았다.
- **콜백 없이도 된다.** 앱이 마지막 값을 ref에 두고 `onLostPointerCapture`·`onKeyUp`·`onBlur`에서 "저장한 값과 다르면 저장"하면 지금 배포된 0.32.0에서도 끌기 1번, Escape 0번, 키 5번 반복 1번, 제자리 0번이 나온다(Chromium 확인). 취소하면 컴포넌트가 시작 값을 다시 넘기므로 취소를 따로 구분할 필요도 없다.
- 그래도 콜백을 더한 이유는 셋이다. 앱마다 세 이벤트를 알아서 이어야 하고 하나를 빠뜨려도 티가 나지 않는다. 캡처 상실은 jsdom에서 일어나지 않아 앱의 단위 테스트로 확인할 수 없다. DDS 예제조차 끄는 내내 저장하고 있었다. 두 편집기만을 위해서라면 필수는 아니다.

## 문제와 실제 쓰는 곳

콜백을 더하기 전의 상황이다. `onValueChange`는 끄는 동안 계속 불린다. 끌기가 끝났는지, 취소됐는지 알려 주는 공개 신호가 없었다. 저장이나 서버 요청을 한 번만 하려는 앱은 끌기 상태를 따로 추적해야 했다.

| 쓰는 곳 | 지금 코드 |
| --- | --- |
| 블로그 편집기(편집·정보 비율 30~70) | `dg-studio/src/features/homeground-blog-editor/use-editor-split.ts`(32줄), `editor-screen.tsx:627` |
| 이력서 편집기(왼쪽 12~32rem, 오른쪽 18~40rem) | `dg-studio/src/features/homeground-resume-editor/use-resume-panel-resize.ts`(52줄), `resume-editor.tsx:766,797` |
| 공통 훅 | `dg-studio/src/shared/ui/use-resizable-split.ts`(160줄) |
| 보류 기록 | `dg-studio/docs/plans/2026-10-27-design-system-remediation.md` C4: 저장 시점, 기본값 재측정, 취소 복원이 검증될 때까지 기존 훅 유지 |
| DDS 예제 | `packages/react/skill-src/resize-handle.tsx`의 `FlexSplit`도 끄는 내내 `localStorage`에 썼다. 지금은 `onValueCommit`에서 한 번 쓴다 |

## 가장 작은 API

```tsx
<ResizeHandle
  aria-label="사이드바 너비"
  value={width}
  min={160}
  max={400}
  step={10}
  onValueChange={setWidth}      // 끄는 동안 계속
  onValueCommit={saveWidth}     // 조절이 끝났을 때 한 번
  onReset={() => { setWidth(240); saveWidth(240); }}
/>
```

| prop | 타입 | 뜻 |
| --- | --- | --- |
| `onValueCommit` | `(value: number) => void`, 선택 | 조절이 끝나고 값이 달라졌을 때 불린다. 인자는 마지막으로 `onValueChange`에 넘긴 값이다 |

- **이름**: 이 컴포넌트의 `onValueChange`와 짝이 맞고, Radix Slider의 같은 뜻 콜백과 이름이 같다. `onReset`처럼 앞에 `on`을 쓰는 레포 관례도 따른다. `onValueChangeEnd`는 값이 안 달라진 끌기에서도 불릴 것처럼 읽혀 쓰지 않는다. DDS `Slider`는 네이티브 `input`이라 확정 콜백이 없다. 나중에 필요하면 같은 이름을 쓴다.
- **인자를 쓴다.** 콜백 안에서 앱의 `value` state를 읽으면 한 번 늦은 값일 수 있다.
- 취소 이유, 시작 값, 끌기 시작 콜백은 넣지 않는다. 두 번째 인자로 나중에 더해도 깨지지 않는다.

## 동작 계약

**지키는 약속 하나**: 끌기가 끝났는데 확정이 불리지 않았다면 `onValueChange`로 마지막에 받은 값은 시작 값이다. 저장한 값과 보이는 값이 어긋나지 않는다. 예외는 둘이다. 언마운트, 그리고 앱이 `onReset`에서 값을 직접 정하는 끄는 중 초기화다.

| 상황 | `onValueChange` | `onValueCommit` |
| --- | --- | --- |
| 끌고 놓기 | 움직일 때마다 | 놓을 때 1번 |
| 클릭, 더블클릭 | 없음 | 없음 |
| 더블클릭하는 사이 손이 움직임 | 움직인 만큼 | 그 값으로 1번, 그 뒤 `onReset`. 마지막은 초기화다 |
| 두 번째 손가락을 대거나 뗌 | 없음 | 없음. 첫 손가락을 뗄 때 1번 |
| 끌었다가 제자리, 이미 끝 값인데 더 바깥으로 | 불림 | 없음 |
| 끄는 중 Escape, `pointercancel` | 시작 값으로 1번 | 없음. 뒤따르는 `lostpointercapture`·`pointerup`에서도 없음 |
| 포인터 캡처만 잃음 | 더 없음 | 그 자리 값으로 1번 |
| 끄는 중 `disabled` | 더 없음 | 그 자리 값으로 1번(effect에서) |
| 끄는 중 `display: none` | 계속 | 놓을 때 1번(Chromium·WebKit에서 캡처가 유지됨) |
| `pointerup`을 놓치고 같은 포인터로 다시 누름 | 새로 시작 | 앞 끌기의 값을 먼저 1번 |
| 끄는 중 언마운트 | 더 없음 | 없음. 정리 단계에서 앱 콜백을 부르지 않는다. 마지막 끌기는 저장되지 않는다(지금 훅과 같음) |
| 화살표, Home, End | 누를 때마다 | 값이 달라진 누름마다 1번 |
| 화살표를 누르고 있기 | 반복마다 | 값이 달라진 반복마다 1번. 끝 값에 닿은 뒤에는 없음 |
| 끄는 중 화살표, Home, End | 누를 때마다 | 바로 부르지 않고 놓을 때 합쳐 1번. Escape면 버림 |
| `onReset`(더블클릭, Enter, Space) | 없음 | 없음. 앱이 `onReset`에서 직접 저장하거나 지운다 |
| 끄는 중 Enter, Space(`onReset`이 있을 때) | 없음 | 끌기를 끝내고 `onReset`만 부른다 |

- **키 반복마다 부르는 이유**: 네이티브 `input[type=range]`의 `change`도 그렇다(Chromium에서 85부터 5씩 다섯 번 누르니 90, 95, 100 세 번). 뗄 때 한 번으로 모으면 `keyup`을 놓쳤을 때 저장이 빠진다. 서버에 저장하는 앱은 스스로 늦춘다.
- **캡처 상실과 `disabled`에서 확정하는 이유**: 기존 계약이 그 자리 값을 남긴다(`resize-handle.test.tsx`의 "캡처를 잃으면", "드래그 중 disabled"). 확정하지 않으면 보이는 폭과 저장한 폭이 달라진다.
- **저장소가 아니라 서버에 저장할 때**: 콜백은 결과를 기다리지 않는다. 실패 안내와 되돌리기는 앱이 한다.
- **제어 값**: 제어 전용은 그대로다. 앱이 `onValueChange` 값을 받아들이지 않아도 확정에는 마지막으로 넘긴 값이 간다. 반올림이나 추가 제한은 `fromDrag`에서 한다.
- **포커스·낭독·터치·모바일 밀도·RTL·고대비**: 바뀌지 않는다. `aria-valuenow`는 계속 `value`를 따르고 live region은 없다. 화살표와 끌기는 지금처럼 물리적 좌우다.
- **IME·폼·SSR**: 글자를 받지 않고 폼 값이 없으며 첫 렌더 결과가 같다.
- **순서**: `onValueCommit`이 소비자의 `onPointerUp`·`onKeyDown`보다 먼저 불린다(내부 처리 다음에 소비자 핸들러를 부르는 지금 순서).

### 기존 계약과의 관계

[2026-10-27 스펙](2026-10-27-resize-handle.md)과 충돌하지 않는다. 취소 복구, 실시간 `onValueChange`, 클릭과 더블클릭 분리, 캡처 해제가 그대로다. 그 스펙에 두 문장을 보탰다.

- 저장은 `onValueCommit`과 `onReset`을 듣는 소비자가 수행한다.
- Enter·Space 초기화는 끄는 중이면 끌기도 끝낸다. 전에는 초기화한 뒤 포인터가 움직이면 다시 끌렸다. `onValueCommit`을 안 쓰는 앱에서도 달라지는 유일한 동작이라 changeset에 적는다.

## 두 편집기에 필요한 것과 확인 결과

"지금"은 dg-studio 훅 그대로, "교체 뒤"는 이 구현과 같은 코드의 시제품과 아래 어댑터다. 둘 다 Chromium 1440px에서 쟀다. 조작은 열 규칙만 옮긴 작은 화면으로, 배치와 모양은 두 편집기의 실제 CSS 파일을 읽힌 화면으로 확인했다.

| 필요한 것 | 지금 | 교체 뒤 | 맡는 쪽 |
| --- | --- | --- | --- |
| 끄는 중 미리보기 | 폭이 바로 바뀜. 화면 렌더 1번 | 같음. 화면 렌더 0번(손잡이만 다시 그림) | `onValueChange` + 앱 |
| 손을 뗄 때만 저장 | 20번 움직이고 저장 1번 | 같음 | **`onValueCommit`** |
| Escape 취소 | **없음.** 폭이 남고 놓을 때 저장됨 | 원래 폭, 저장 없음 | DDS |
| 터치 `pointercancel` | 16.25rem으로 고정. 기본 폭으로는 못 돌아감 | 16.2rem 기본 폭으로 복원, 저장 없음 | DDS + 앱 한 줄 |
| 더블클릭 초기화와 기본 폭 재측정 | 저장 값 삭제, 다시 잼 | 같음 | `onReset` + 앱 |
| 화살표 네 번 반복 | 저장 4번 | 같음 | **`onValueCommit`** |
| End를 두 번 | 저장 2번 | 저장 1번 | **`onValueCommit`** |
| 제자리로 돌아온 끌기 | 16.25rem을 저장해 기본 폭이 풀림 | 저장 없음, 기본 폭 유지 | **`onValueCommit`** |
| 창을 1280px로 줄임(저장 값 없음) | 폭은 따르지만 `aria-valuenow`는 focus 전까지 옛값(16) | 폭과 값이 함께 바뀜(15). 이어서 끌어도 튀지 않음 | 앱(`ResizeObserver`) |
| 캡처 상실 | 끝나지 않고 `pointerup`까지 끌기 상태 유지 | 그 자리에서 끝나고 1번 저장 | DDS + **`onValueCommit`** |
| 끄는 중 비활성화 | 비활성 기능 없음(두 편집기 모두 안 씀) | 그 자리 값으로 1번 | DDS |
| 끄는 중 언마운트 | 저장 안 함 | 같음 | 없음 |
| 패널을 접은 채 창을 줄였다가 펼침 | 폭은 맞고 값은 옛값(16) | 폭과 값이 맞음(14) | 앱(`ResizeObserver`) |
| 64rem 미만에서 숨김, 다시 넓힘 | 숨김 | 같음. 넓히면 다시 잼 | 앱 CSS |
| 저장소 차단 | 이번 화면에는 적용 | 같음 | 앱 |
| 오른쪽 패널 반대 방향, 비율 단위 | 25.5rem, 50 | 같음 | `fromDrag`(이미 있음) |

**콜백만으로 안 되는 것**: 기본 폭 재측정. DDS는 `value`가 CSS에서 왔는지 모른다. 게다가 끌기 시작 값은 마지막 렌더의 `value`라서, 지금 훅처럼 누르는 순간에 다시 재면 이미 늦다. 앱이 기본 폭을 쓰는 동안 `ResizeObserver`로 미리 맞춰 두면 풀리고, 그래서 DDS에 prop을 더하지 않는다.

## 재사용할 기존 코드와 새 코드

경로는 `packages/react/src/resize-handle/` 기준이고 줄 번호는 바꾸기 전 것이다.

| 기존 코드 | 쓰임 |
| --- | --- |
| `use-resize-handle.ts:74-80` 드래그 상태 | `lastValue` 한 칸 추가 |
| `:71-72` `optionsRef` | 최신 콜백 읽기. 그대로 |
| `:83-87` `disabled` effect, `:159-166` 끝내기 | 상태를 비운 뒤 `commitDrag(state)` |
| `:94` 같은 포인터 재시작 | 앞 끌기를 먼저 확정 |
| `:169-177` `cancelDrag` | 고치지 않는다. 확정 없이 끝난다. 끄는 중 Enter·Space도 `releasePointer`만 불러 확정 없이 끝낸다 |
| `:221-238` 키 처리 | 네 군데의 `currentOnValueChange`를 아래 `change`로 바꿈 |

새 코드의 핵심은 둘이다.

```ts
/** 드래그가 남긴 값을 확정한다. 시작 값과 같으면 확정할 것이 없다. */
const commitDrag = React.useCallback((state: typeof dragStateRef.current) => {
  if (state && state.lastValue !== state.startValue) optionsRef.current.onValueCommit?.(state.lastValue);
}, []);
```

```ts
const change = (next: number) => {
  currentOnValueChange(next);
  // 끄는 중의 키 입력은 놓을 때 함께 확정한다 — 바로 확정하면 Escape로 되돌릴 수 없다.
  if (dragStateRef.current) dragStateRef.current.lastValue = next;
  else if (next !== value) onValueCommit?.(next);
};
```

`ResizeHandle.tsx`는 `onValueCommit`을 꺼내 훅에 넘긴다. 빠뜨리면 `div`로 새어 나간다. `commitDrag`는 `releasePointer` 다음에 부른다. 앱 콜백이 예외를 던져도 끌기 상태가 남지 않게 하려는 순서다. react-aria의 `useMove`나 Slider는 쓰지 않는다. 이미 있는 끌기 코드에 몇 줄을 더하는 일이고 `separator` 역할과 맞지 않는다.

## dg-studio 교체 예(npm 발행 뒤 별도 PR)

두 편집기를 모두 바꾼다. 아래 코드는 dg-studio `src` 사본에서 확인했고 저장소에는 아직 넣지 않았다.

훅이 props를 돌려주던 구조를 작은 컴포넌트로 바꾼다. 끄는 동안의 state가 편집기 화면이 아니라 손잡이 안에 있어서 화면 전체를 다시 그리지 않는다.

```tsx
// shared/ui/split-handle.tsx — 핵심만. 전체는 92줄
export function SplitHandle({ target, storageKey, fallback, apply, pane, ...props }: SplitHandleProps) {
  const [natural, setNatural] = useState(fallback);              // CSS 기본값이 만든 폭
  const [custom, setCustom] = useState<number | null>(null);     // 사용자가 정한 폭
  const saved = useRef<number | null>(null);
  // effect 1: localStorage를 읽어 saved·custom에 넣는다
  // effect 2: custom이 바뀌면 apply(target, custom). null이면 CSS 변수를 지운다
  // effect 3: custom이 null인 동안 ResizeObserver로 pane 폭을 재서 natural에 넣는다
  const save = (next: number | null) => { /* saved 갱신, setItem 또는 removeItem, try/catch */ };
  return (
    <ResizeHandle
      {...props}
      value={custom ?? natural}
      // 기본 폭에서 끌다 취소하면 변수까지 지워 다시 창 크기를 따른다.
      onValueChange={(next) => setCustom(saved.current === null && next === natural ? null : next)}
      onValueCommit={save}
      onReset={() => { setCustom(null); save(null); }}
    />
  );
}
```

`apply`와 `pane`은 모듈 상수로 둔다. 렌더마다 새로 만들면 effect가 그때마다 다시 돌고, ref로 감추면 dg-studio의 Biome 규칙(`useExhaustiveDependencies`)에 걸린다.

```tsx
// 이력서: useResumePanelResize() → const rootRef = useRef<HTMLDivElement>(null)
// <hr {...panelResize.left} className="resume-panel-separator" data-side="left" /> 자리
<ResumePanelHandle root={rootRef} side="left" />
// 블로그: useEditorSplit() → const panelsRef = useRef<HTMLDivElement>(null)
// <hr {...split.props} className="hg-editor-separator" /> 자리
<EditorSplitHandle panels={panelsRef} />
```

| | 지금 | 교체 뒤(Biome 정렬 적용) |
| --- | --- | --- |
| 공통 | 훅 160줄 | `split-handle.tsx` 92줄 |
| 두 편집기 설정 | 32 + 52줄 | 39 + 58줄 |
| 합계 | 244줄 | 189줄(55줄 감소) |

`resume-editor.tsx`와 `editor-screen.tsx`는 import, ref, 손잡이 자리만 바뀐다(각각 5줄, 4줄). dg-studio `src` 사본에 이 변경을 넣고 dg-studio의 TypeScript 7·tsconfig 규칙으로 두 화면과 그 import 전체를 검사해 오류 0건, 바꾼 파일의 Biome 검사 0건을 확인했다. `onValueCommit` 타입은 발행 전이라 0.32.0의 `.d.ts`에 한 줄을 더해 썼다.

- **없어지는 것**: 포인터 이벤트 네 개, 캡처, 키 처리, separator ARIA, `aria-valuenow`를 DOM에 직접 쓰는 코드.
- **남는 것**: 저장 키와 예외 처리, 저장 값 검사(와 그 테스트), CSS 변수 쓰기, rem·fr 환산, 기본 폭 측정.
- **패널 DOM**: `.resume-workspace-widgets`(DDS `Tabs.Content`)와 `.resume-inspector`는 화면 폭이나 선택한 위젯이 바뀌어도 새로 만들어지지 않는다(소스 확인). `ResizeObserver`를 다시 걸 일이 없다.
- **공통 CSS**: 64rem 미만 숨김, 격자 자리, 접힘 규칙은 앱에 남는다. 앱 CSS는 레이어 밖이라 `@layer dds`의 모양을 이긴다.
- **이력서 CSS는 두 줄을 더해야 한다.** DDS는 `::before`로 누르는 영역을 양옆 4px씩 넓힌다. 이력서 손잡이는 이미 8px이고 옆에 붙은 위젯 목록은 스크롤되므로, 그대로 두면 목록 스크롤바의 오른쪽 4px과 미리보기 쪽 4px을 손잡이가 가로챈다(Chromium의 `elementFromPoint`로 확인). 파란 띠의 모서리도 4px 둥글어진다.

  ```css
  .resume-panel-separator { border-radius: 0; }
  .resume-panel-separator::before { content: none; }
  ```

- **블로그 CSS**: 색·커서·선 두께·모서리 규칙은 DDS와 같아 지울 수 있다. 격자 자리와 숨김 규칙은 남긴다. 마우스를 올릴 때 나오던 바깥 선은 사라진다. 양옆 4px 확장은 열 사이 빈 곳이라 문제가 없다.
- 두 손잡이의 색이 바뀔 때 DDS의 짧은 전환이 생긴다.
- `hr`가 `div`로 바뀐다. e2e는 역할·이름·클래스·`data-side`로 찾으므로 그대로 통과할 것으로 본다(추정, 실행하지 않음).
- **dg-studio 안의 DDS 문서**: `src/features/dg-design-docs/content/resize-handle/meta.ts`의 API 표에 `onValueCommit`을 더하고 생성 레지스트리를 다시 만든다.

## 하지 않는 것

- 끌기 시작·취소 콜백, 확정 이유 인자, 키를 뗄 때 한 번으로 모으기, 내장 지연
- 비제어 값(`defaultValue`), 저장소 연동, CSS 기본 폭 측정 prop, 패널 묶음 컴포넌트
- `Slider`에 확정 콜백 추가
- RTL에서 화살표·끌기 방향 뒤집기(지금 계약 유지)

## 합격 조건

`resize-handle-commit.test.tsx`(user-event, 캡처 상실·취소·놓친 `pointerup`만 이벤트를 직접 보냄). 새 테스트 17건 가운데 13건이 콜백을 더하기 전 코드에서 실패한다. 나머지 4건은 "부르지 않는다"만 보는 것이라 통과한다. 그중 Escape·`pointercancel`·언마운트 3건은 확정을 잘못 부르게 고친 코드에서 실패한다. 기존 22건은 고치지 않았고 그대로 통과한다.

- [x] 여러 번 움직이고 놓으면 마지막 값으로 1번. 놓기 전에는 0번이다.
- [x] 클릭, 더블클릭, 제자리로 돌아온 끌기, 끝 값에서 바깥으로 끈 경우 0번이다.
- [x] Escape와 `pointercancel`은 시작 값으로 돌리고 0번이다. 뒤이은 `lostpointercapture`와 `pointerup`에서도 0번이다.
- [x] 캡처만 잃으면 1번이고, 정상 `pointerup` 뒤의 `lostpointercapture`는 더하지 않는다.
- [x] 놓을 때 콜백이 예외를 던져도 끌기는 끝나고 다시 확정하지 않는다.
- [x] 85에서 화살표를 5번 반복(step 5, max 100)하면 90, 95, 100으로 3번이다. Home을 두 번 누르면 1번이다.
- [x] 끄는 중 화살표는 놓을 때 합쳐 1번, 이어서 Escape면 0번이다. 끄는 중 Enter와 Space는 `onReset` 1번, 확정 0번이다.
- [x] 두 번째 손가락을 떼도 0번이고 첫 손가락을 뗄 때 1번이다. 움직임이 섞인 더블클릭은 확정이 먼저, `onReset`이 마지막이다.
- [x] 앱이 `onValueChange` 값을 받아들이지 않아도 마지막으로 넘긴 값이 오고, `useResizeHandle`에서도 같다.
- [x] 끄는 중 `disabled`는 1번, 언마운트는 0번, 놓친 `pointerup` 뒤 다시 누르면 앞 값으로 1번이다.
- [x] `FlexSplit` 예제는 끄는 동안 저장하지 않고 놓을 때 1번 저장한다.

Playwright(`tests/resize-handle-commit.spec.ts`, `resizehandle--functional-demo`, 닫힌 상태로 시작). 같은 파일을 소스를 직접 묶은 화면에서 Chromium과 WebKit으로 돌려 통과했다. 터치 2건은 CDP가 필요해 Chromium에서만 돈다.

- [x] 마우스로 끌고 놓기, Escape, 캡처 상실, 끄는 중 `disabled`, 끄는 중 언마운트, 끄는 중 Enter.
- [x] 터치로 끄는 중 두 번째 손가락을 대고 떼기, 브라우저의 터치 취소.

그 밖:

- [x] `skill-src/resize-handle.tsx`: API 표에 한 줄, `FlexSplit`의 저장을 `onValueCommit`으로, 저장 안내 문장 수정.
- [x] [2026-10-27 스펙](2026-10-27-resize-handle.md)의 저장·초기화 문장.
- [x] 시각 기준 변경 0건(CSS와 `State matrix` 스토리 변경 없음).
- [ ] dg-studio(별도 PR, npm 발행 뒤): 기존 e2e `homeground-resume-editor.spec.ts`의 "panel resize" 묶음, `homeground-blog-editor.spec.ts`의 "desktop split", `homeground-resume-a11y.spec.ts`의 포커스 순서가 통과한다. 끄는 중 Escape 뒤 폭과 저장 값이 그대로인지 한 건을 더한다. 위젯 목록의 스크롤바를 끌어도 폭이 바뀌지 않는다.

## 결정

2026-12-24에 `onValueCommit`을 DDS에 넣기로 했다. 아래 둘은 dg-studio를 바꿀 때의 **추천**이고, 바꿀지는 npm 발행 뒤에 정한다.

1. **블로그·이력서 편집기의 폭 조절 손잡이를 둘 다 DDS 것으로 바꾼다(추천).** 끄다가 Escape로 되돌리기와 Enter·Space로 처음 폭 되돌리기가 두 편집기에 생긴다. 코드는 55줄쯤 줄어 이득이 크지 않고, 잘 돌아가는 화면을 다시 확인해야 한다. 바꾸면 dg-studio의 별도 PR에서 한다.
2. **이력서 편집기 손잡이는 지금처럼 평소에 숨긴다(추천).** 마우스를 올리면 파란 띠가 나타난다. DDS 기본인 얇은 회색 선을 쓰면 왼쪽 패널 경계의 회색 선과 두 줄로 보일 수 있다. 앱의 기존 CSS를 남겨서 지킨다. 블로그 손잡이는 이미 DDS와 거의 같은 모양이다.

## 확인하지 못한 것

- dg-studio 실제 화면과 e2e는 돌리지 않았다. 실제 CSS를 읽힌 작은 화면으로 비교했다.
- 새 `parseStoredSplitValue` 테스트는 `clampSplitValue` 단언이 빠진 채로 통과했다. 자르기는 DDS가 맡는다.
- WebKit의 두 번째 손가락과 `pointercancel`은 진짜 마우스 끌기 중에 만든 이벤트를 보내 확인했다. 실제 터치 기기와 Firefox는 확인하지 않았다.
