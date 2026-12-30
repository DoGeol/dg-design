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
 * - "발행 | ▾"처럼 주 행동과 그 변형을 한 덩어리로 붙일 때는 `ButtonGroup`.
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
 * | `size` | `xsmall` · `small` · `medium`(기본) · `large` | 높이 28·32·40·48. 입력·칸 고르기와 이름이 같으면 높이도 같다. 모바일 밀도에서는 `small` 36, `medium` 44, `large` 52이고 입력은 `small`도 44다. `xsmall`은 표 행·툴바·본문 안의 작은 행동, `large`는 모바일 주 행동 |
 * | `iconOnly` | boolean | 정사각. `aria-label` 필수 |
 * | `loading` | boolean | 스피너 + `aria-disabled` + `aria-busy`. 누르기와 폼 제출을 막고, 포커스와 폭은 그대로 |
 * | `asChild` | boolean | 자식 요소(링크 등)에 Button 모양을 입힌다. `loading`과 함께 못 씀. `disabled`면 링크 이동도 막는다 |
 *
 * - 폼 안의 보조 행동에는 `type="button"`을 적는다. 적지 않으면 HTML 기본값대로 폼을 제출한다.
 * - 부모보다 긴 라벨은 줄바꿈한다. 버튼을 나란히 두는 줄에는 `flexWrap: "wrap"`을 준다. `asChild`는 줄바꿈하지 않으니 라벨을 짧게 쓴다.
 *
 * ## ButtonGroup
 *
 * `aria-label`(또는 `aria-labelledby`)이 필수인 `role="group"` 묶음이다. `intent`·`variant`·`size`는 버튼마다 적고, 한 묶음에는 같은 `variant`·`size`를 쓴다.
 *
 * | 필요한 것 | 쓰는 것 |
 * | --- | --- |
 * | 누르면 실행되는 행동 여러 개를 한 덩어리로 | `ButtonGroup` |
 * | 켜고 끄는 보기 옵션(굵게·기울임) | `ToggleGroup` |
 * | 폼 값 하나 고르기(일·주·월) | `RadioGroup variant="segmented"` |
 * | 서로 다른 버튼을 나란히 | flex + `gap` |
 *
 * - **폼 안에서는 메뉴 버튼에 `type="button"`을 반드시 적는다.** 없으면 메뉴를 열 때 폼이 제출된다.
 * - 묶음은 버튼을 자동으로 잠그지 않는다. 실행 중에 메뉴도 막으려면 주 버튼에 `loading`, 메뉴 버튼에 `disabled`를 함께 준다.
 * - `xsmall`·`small` 아이콘 버튼은 세 개 이상 붙이지 않는다. 가운데 버튼은 모바일 조작 영역을 옆으로 넓힐 자리가 없다.
 *
 * ## 접근성
 *
 * - 아이콘만 있는 버튼은 `aria-label`(또는 `aria-labelledby`)을 준다(없으면 개발 환경에서 콘솔 경고).
 * - 묶음의 메뉴 버튼 이름은 "더 보기"가 아니라 무엇의 변형인지 적는다("다른 발행 방법").
 * - 비활성 이유가 중요하면 버튼을 끄지 말고 누를 때 이유를 알린다 — `disabled` 버튼은 초점을 받지 못한다.
 */
import { Button, ButtonGroup } from "@dg-design/react/button";
import { DropdownMenu } from "@dg-design/react/dropdown-menu";
import { ChevronDownIcon } from "@dg-design/react/icon";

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

/** 나눠진 버튼 — 주 행동과 그 변형. 메뉴 버튼의 type="button"을 빼면 메뉴를 열 때 폼이 제출된다 */
export function SplitButton() {
  return (
    <ButtonGroup aria-label="발행">
      <Button type="submit">발행</Button>
      <DropdownMenu.Root placement="bottom-end">
        <DropdownMenu.Trigger asChild>
          <Button type="button" iconOnly aria-label="다른 발행 방법">
            <ChevronDownIcon size={16} />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item onSelect={() => {}}>예약 발행</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => {}}>초안으로 저장</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </ButtonGroup>
  );
}
