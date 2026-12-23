# Avatar.Group 스펙

## 메타

- 상태: **구현 완료(2026-12-24)**
- 유형: 기존 compound(`Avatar`)에 부품 2개 추가(`Group`·`Count`). 새 의존성·새 토큰·새 하위 경로 없음
- 규모: 작음 — 소스 약 50줄, 테스트·예제 별도
- 판별: [구성 규칙](../decisions/2026-09-05-component-composition-rules.md) 1번(사람 목록과 문구는 앱 소유)·2번·3번(공유 상태 없음) → context 없는 껍데기. [2026-08-28 스펙](../specs/archive/2026-08-28-priority-components-batch.md)에서 `Avatar.Stack`으로 보류했던 항목이다
- 기준 코드: 작업 트리의 `Avatar.tsx`·`avatar.css`(다른 작업이 고치는 중). 착수 전에 줄 번호를 다시 확인한다

## 문제

- 참여자 여럿을 겹쳐 보이는 부품이 없어 시안이 겹침 폭·분리선·`+n`을 손으로 만든다: `apps/storybook/src/mockups/f-display/Avatar.stories.tsx:58-70`. 크기마다 음수 여백 표가 필요하고 분리선이 `bg-layer-default`로 고정이라, 다크의 떠 있는 패널이나 hover된 행 위에서는 다른 색 테두리로 보인다.
- `+12`를 `Avatar.Fallback`에 넣으면 작은 크기에서 양옆이 잘려 다른 숫자로 읽힌다(`avatar.css:60-70`의 `overflow: hidden`).

## 가장 작은 API

```tsx
<Avatar.Group aria-label="참여자 15명">
  {people.slice(0, 3).map((p) => (
    <Avatar.Root key={p.id} size="small" aria-label={p.name}>
      <Avatar.Image src={p.photo} alt="" />
      <Avatar.Fallback>{p.name[0]}</Avatar.Fallback>
    </Avatar.Root>
  ))}
  <Avatar.Count size="small" aria-label="외 12명">+12</Avatar.Count>
</Avatar.Group>
```

| 부품 | prop | 기본값 | 메모 |
| --- | --- | --- | --- |
| `Avatar.Group` | `aria-label` 또는 `aria-labelledby` | 하나 필수(타입) | `role="group"` 고정. 그 밖은 `div` 속성 |
| `Avatar.Count` | `size` | `medium` | `Avatar.Root`와 같은 값. 한 그룹에는 한 크기만 쓴다 |
| | children, `div` 속성 | — | `+12`처럼 앱이 만든 글자. 원보다 길면 알약으로 늘어난다 |

- named export는 `AvatarGroup`·`AvatarCount`, 타입은 `AvatarGroupProps`·`AvatarCountProps`.
- **`Group`에 `size`를 두지 않는다.** 겹침은 각 아바타의 크기 변수로 계산되고, 크기를 적는 곳은 `map` 안과 `Count` 두 군데뿐이다. `Root`가 context를 읽게 바꿀 필요가 없다. 나중에 더해도 기존 코드가 깨지지 않는다. shadcn의 `AvatarGroup`에도 크기 prop이 없다.
- **`max`를 두지 않는다.** 목록 API는 보통 앞의 몇 명과 전체 수만 주므로 자식 수로는 `+n`을 알 수 없고, 낭독 문구("외 n명")는 앱 소유다(구성 규칙 1번).

## 동작 계약

- **겹침**: 지름의 1/4(20·24·36·48·64에서 5·6·9·12·16px). "결정" 1번.
- **이니셜**: 그룹 안에서는 **크기와 관계없이 한 글자**로 안내한다. 두 글자는 `xlarge`에서도 끝이 잘린다. `xsmall`·`small`은 한 글자도 끝 획이 조금 잘리므로 사진 위주일 때 쓰라고 적는다. 단독 아바타의 안내(`medium`부터 두 글자)와 다르므로 스킬 문서에 따로 적는다.
- **쌓는 순서**: 뒤에 오는 아바타가 위다(DOM 순서 그대로). `Avatar.Root`의 `isolation: isolate`(`avatar.css:5`)가 안쪽 z-index를 이미 가둔다.
- **분리선**: 아래쪽 아바타를 다음 원보다 2px 크게 `mask`로 파낸다. 틈으로 실제 표면이 비쳐 라이트·다크·패널·hover 행에서 색을 맞출 필요가 없고, 색을 넘기는 공개 변수도 없다. Chromium·WebKit에서 LTR·RTL과 다섯 크기를 확인했다. `mask` 미지원 브라우저는 틈 없이 겹치고 원의 1px 테두리가 남는다.
- **RTL**: 여백은 `margin-inline-start`라 자동이다. 파내는 쪽은 묶음 자신이나 조상의 `[dir="rtl"]` 규칙으로 뒤집고, RTL 안의 `[dir="ltr"]` 구역에서는 되돌린다. `:dir()`은 앱 번들러가 바꿔 쓰지 않는다(`slider.css:26-28`). `Count` 글자는 `<bdi>`로 감싸 `12+`로 뒤집히지 않게 한다.
- **접근성**: 그룹 이름에 전체 인원을 적는다. 읽는 순서는 "참여자 15명, 김하늘, 이서준, …, 외 12명"이다. `Count`는 이름이 있으면 `Avatar.Root`처럼 `role="img"`가 되어 라벨로 읽히고, 없으면 글자가 읽힌다. 이름이 옆에 글로 다 있으면 그룹에 `aria-hidden`을 준다.
- **조작**: 그룹도 아바타도 버튼이 아니다. 키보드·포커스·IME·제어/비제어는 해당 없음. 명단 보기는 옆에 `Button`을 둔다.
- **직계 자식만 겹친다**. `div`나 링크로 감싸면 겹치지 않는다.
- **빈·로딩·오류**: 이미지 로딩·실패는 각 `Avatar.Root`가 처리한다. 0명이면 앱이 그룹을 렌더하지 않는다. 남는 사람이 없으면 `Count`를 빼며 그때 마지막 아바타는 파이지 않는다.
- **`Avatar.Badge`**: 다음 원에 가려지고 `mask`가 원 밖을 잘라낸다. 그룹 안에서는 쓰지 않는다고 안내한다.
- **좁은 폭**: 줄바꿈하지 않고 줄지도 않는다(`flex: none`). 보일 수는 앱이 정한다. 밀도에 따라 달라지는 것은 없다.
- **글자 확대**: `Count` 글자는 이니셜처럼 px 기준이라 글자 크기 설정만 키워서는 커지지 않는다(페이지 확대는 따른다).
- **SSR**: 효과·측정 없음. 서버와 클라이언트 출력이 같다.

## 재사용할 기존 코드

- 크기 클래스와 cva: `packages/react/src/avatar/Avatar.tsx:40-51`. `Count`가 같은 `root` cva를 쓴다.
- 라벨이 있을 때만 `role="img"`: `Avatar.tsx:81`과 같은 식.
- 크기 값: `avatar.css:16-20`. 각 크기 클래스에 `--dds-avatar-size`를 한 번 선언하고 `width`·`height`·겹침·mask가 읽는다. 계산값은 지금과 같다.
- 글자 크기: `avatar.css:74-78`의 선택자에 `.dds-avatar__count`를 더한다. `Count`의 `<bdi>`가 이 클래스를 갖는다.
- 이름 필수 타입: `packages/react/src/property-field/PropertyField.tsx:9-11`. ButtonGroup까지 세 곳이 쓰므로 `internal/named-group-props.ts`의 `NamedGroupProps` 하나로 뽑았다.

## 새로 쓰는 코드

```css
.dds-avatar-group { display: inline-flex; }
.dds-avatar-group > .dds-avatar + .dds-avatar { margin-inline-start: calc(var(--dds-avatar-size) / -4); }
/* 다음 원의 중심은 시작 변에서 지름의 5/4(1 − 1/4 + 1/2), RTL은 왼쪽 밖 1/4 */
.dds-avatar-group > .dds-avatar:has(+ .dds-avatar) {
  --dds-avatar-next: calc(var(--dds-avatar-size) * 5 / 4);
  mask: radial-gradient(circle at var(--dds-avatar-next) 50%,
    transparent calc(var(--dds-avatar-size) / 2 + 1.5px), #000 calc(var(--dds-avatar-size) / 2 + 2px)) border-box;
}
```

- `Avatar.tsx`: `Group`(div), `Count`(div + `<bdi>`). `Root`·`Image`·`Fallback`은 고치지 않는다.
- `Count`는 `width: auto; min-width: var(--dds-avatar-size)`에 좌우 여백 4. 배경·글자색은 Fallback과 같다.
- `src/index.ts` export(감독이 직결), `skill-src/avatar.tsx` 표·예제 + `build:skill`, `Avatar.stories.tsx`에 크기·다크·RTL 그룹 스토리(StateMatrix는 그대로 둬 VR 기준을 바꾸지 않는다), 시안의 손수 만든 `Group`과 수치 표 교체, changeset(minor).

## 하지 않는 것

- 겹침 폭·분리선 색 prop, 쌓는 순서 반전, 펼치기 애니메이션, hover로 벌어지기.
- 명단 팝오버 내장. `Popover`·`HoverCard`와 앱이 조합한다.
- 그룹 안 `Avatar.Badge` 지원.

## 합격 조건

1. `getByRole("group", { name: "참여자 15명" })` 안에서 `img` 이름이 사람 순서대로 나오고 마지막이 "외 12명"이다. 이름 없는 `Avatar.Group`은 타입 오류다.
2. `Count`의 높이가 다섯 크기에서 같은 `size`의 `Root`와 같다.
3. 이웃한 아바타의 겹침이 지름의 1/4이다(LTR·RTL, 다섯 크기, Playwright 좌표).
4. 배경이 다른 세 면(페이지, 다크 floating, hover 행)에서 두 원 사이 픽셀이 그 면의 색이다.
5. `Count`의 `+12`·`+128`이 xsmall에서도 잘리지 않는다(`scrollWidth <= clientWidth`). RTL에서 `+`가 숫자 왼쪽에 있다.
6. `Count`를 빼면 마지막 아바타의 `mask-image`가 `none`이다.
7. `renderToString`과 hydrate 사이에 경고가 없다. 기존 Avatar 테스트와 VR 기준이 바뀌지 않는다.

## 결정 (사용자, 2026-12-24)

1. **지름의 1/4씩 겹친다**(medium 36px에서 9px). 시안과 같은 촘촘함이다. 대신 `xsmall`·`small`은 한 글자 이니셜도 끝이 조금 잘리고 두 글자는 모든 크기에서 잘린다. 그래서 그룹의 이니셜은 한 글자로 안내한다.
