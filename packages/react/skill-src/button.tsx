/**
 * @title Button
 * @summary 누르면 바로 실행되는 행동 하나. 주 행동은 brand solid, 나머지는 neutral weak·outline·ghost.
 *
 * ## 언제 쓰나
 *
 * - 폼 제출, 저장, 삭제처럼 이 화면에서 바로 일어나는 행동.
 * - 한 화면(또는 한 Dialog)의 주 행동은 `intent="brand" variant="solid"` 하나만 둔다. 나머지는 `neutral`의 `weak`·`outline`·`ghost`.
 * - `weak` 버튼은 같은 색의 표면(`StatePanel`, neutral `Alert`·`Toast`) 위에서 묻힌다 — 그 위에서는 `outline`.
 * - 되돌릴 수 없는 행동은 `intent="critical"`.
 *
 * ## 쓰지 말 때
 *
 * - 다른 페이지로 이동 — 링크(`<a>`, 라우터 Link)를 쓰고 모양만 필요하면 `asChild`로 입힌다.
 * - 켜고 끄는 상태 — `Switch`(설정)나 `FilterChip`(필터).
 * - 여러 행동 중 하나 고르기 — `DropdownMenu`.
 *
 * ## 핵심 API
 *
 * | prop | 값 | 메모 |
 * | --- | --- | --- |
 * | `intent` | `brand`(기본) · `neutral` · `critical` | 의미 |
 * | `variant` | `solid`(기본) · `weak` · `outline` · `ghost` | 강조 단계. `outline`은 배경 없이 테두리만 그린다 |
 * | `size` | `xsmall` · `small` · `medium`(기본) · `large` | `xsmall`(28)은 표 행·툴바·본문 안의 작은 행동, `large`는 모바일 주 행동 |
 * | `iconOnly` | boolean | 정사각. `aria-label` 필수 |
 * | `loading` | boolean | 스피너 + `aria-disabled` + `aria-busy`. 누르기와 폼 제출을 막고, 포커스와 폭은 그대로 |
 * | `asChild` | boolean | 자식 요소(링크 등)에 Button 모양을 입힌다. `loading`과 함께 못 씀. `disabled`면 링크 이동도 막는다 |
 *
 * - 폼 안의 보조 행동에는 `type="button"`을 적는다. 적지 않으면 HTML 기본값대로 폼을 제출한다.
 * - 부모보다 긴 라벨은 줄바꿈한다. 버튼을 나란히 두는 줄에는 `flexWrap: "wrap"`을 준다. `asChild`는 줄바꿈하지 않으니 라벨을 짧게 쓴다.
 *
 * ## 접근성
 *
 * - 아이콘만 있는 버튼은 `aria-label`(또는 `aria-labelledby`)을 준다(없으면 콘솔 경고 — 개발·운영 구분 없이 항상).
 * - 비활성 이유가 중요하면 버튼을 끄지 말고 누를 때 이유를 알린다 — `disabled` 버튼은 초점을 받지 못한다.
 */
import { Button } from "@dg-design/react/button";

/** 주 행동 하나 + 보조 행동 */
export function PrimaryAndSecondary() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--dds-dimension-x2)", justifyContent: "flex-end" }}>
      <Button type="button" intent="neutral" variant="weak">
        취소
      </Button>
      <Button type="submit">저장</Button>
    </div>
  );
}

/** 중성 표면 위의 보조 행동 — weak는 배경에 묻히므로 outline */
export function OnNeutralSurface() {
  return (
    <div style={{ padding: "var(--dds-dimension-x4)", background: "var(--dds-color-bg-neutral-weak)" }}>
      <Button intent="neutral" variant="outline">
        다시 시도
      </Button>
    </div>
  );
}

/** 되돌릴 수 없는 행동, 진행 중 상태 */
export function DestructiveAndLoading({ deleting = false }: { deleting?: boolean }) {
  return (
    <Button intent="critical" loading={deleting}>
      삭제
    </Button>
  );
}

/** 아이콘만 있는 버튼 — 접근 이름 필수 */
export function IconOnly() {
  return (
    <Button intent="neutral" variant="ghost" size="small" iconOnly aria-label="닫기">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </Button>
  );
}

/** 표 행·툴바 안의 작은 행동 — xsmall. 모바일 밀도에서는 보이는 크기 그대로 조작 영역만 44 */
export function Compact() {
  return (
    <div style={{ display: "flex", gap: "var(--dds-dimension-x1)" }}>
      <Button size="xsmall" intent="neutral" variant="weak">
        편집
      </Button>
      <Button size="xsmall" intent="neutral" variant="ghost">
        복제
      </Button>
    </div>
  );
}

/** 링크에 Button 모양 입히기 */
export function LinkAsButton() {
  return (
    <Button asChild intent="neutral" variant="weak">
      <a href="/docs">문서 보기</a>
    </Button>
  );
}
