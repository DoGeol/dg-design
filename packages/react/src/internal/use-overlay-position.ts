import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide,
  offset,
  shift,
  size,
  type Placement,
  type ReferenceElement,
} from "@floating-ui/dom";
import * as React from "react";

/** 트리거와 패널 사이 간격(px). dimension-x1과 같은 값이지만 계산은 JS에서 하므로 상수다. */
const GAP = 4;
/** 뷰포트 가장자리에서 유지할 여백(px). shift가 밀어붙일 때의 하한. */
const VIEWPORT_PADDING = 8;
/** 위아래 모두 이보다 좁으면 트리거를 덮어서라도 확보하는 높이(px). 옵션 두세 개가 보이는 최소치다. */
const MIN_HEIGHT = 120;
/** 패널이 화면 안에서 쓸 수 있는 높이. 긴 패널의 CSS가 max-height에 쓴다. */
const AVAILABLE_HEIGHT = "--dds-overlay-available-height";

/** placement의 side를 마주보는 변 — arrow를 그 변에 절반만 걸쳐 패널 테두리에 붙인다. */
const STATIC_SIDE: Record<string, string> = { top: "bottom", right: "left", bottom: "top", left: "right" };

/**
 * 이미 줄어든 높이로 비교하면 검색을 지워 목록이 다시 길어져도 좁은 쪽에 남는다.
 * 줄어서 가려진 만큼을 여백에 더해 원래 높이로 위아래를 고르게 한다.
 */
function flipPadding(floating: HTMLElement) {
  const limit = Number.parseFloat(floating.style.getPropertyValue(AVAILABLE_HEIGHT));
  // 검색형 목록은 검색칸을 고정하고 안쪽 listbox만 스크롤한다.
  const scroller = floating.querySelector<HTMLElement>(':scope > [role="listbox"]') ?? floating;
  const hidden = floating.offsetHeight >= Math.floor(limit) ? scroller.scrollHeight - scroller.clientHeight : 0;
  return { top: VIEWPORT_PADDING + hidden, bottom: VIEWPORT_PADDING + hidden };
}

/**
 * 좌우로 여는 패널(하위 메뉴)이 양옆 어디에도 들어가지 않으면 트리거 아래로 연다. flip의 대체 순서에
 * 위아래를 더하면 화면보다 긴 목록은 거기서도 넘친 것으로 계산돼 화면 밖인 옆자리를 다시 고른다.
 */
function sideOrBelow(placement: Placement, reference: ReferenceElement, floating: HTMLElement): Placement {
  if (!placement.startsWith("left") && !placement.startsWith("right")) return placement;
  const { left, right } = reference.getBoundingClientRect();
  const room = Math.max(left, document.documentElement.clientWidth - right) - GAP - VIEWPORT_PADDING;
  return floating.offsetWidth > room ? "bottom-start" : placement;
}

/**
 * 열린 패널과 그 배치를 다시 계산하는 함수. 패널이 가려지면 그 안에서 연 패널도 함께 가려야 하는데,
 * 안쪽 패널의 계산은 바깥 패널의 clip-path를 보지 못하고 바깥보다 먼저 끝날 수도 있다.
 */
const openPanels = new Map<HTMLElement, () => void>();

function isInCoveredPanel(reference: ReferenceElement) {
  if (!(reference instanceof Element)) return false;
  return Array.from(openPanels.keys()).some((panel) => panel.style.clipPath && panel.contains(reference));
}

/**
 * 트리거 기준으로 패널을 배치하고 스크롤·리사이즈를 따라간다.
 * strategy는 fixed — portal 컨테이너가 body 직속이라 문서 스크롤 오프셋을 다시 더할 필요가 없다.
 *
 * `matchTriggerWidth`는 Select용이다. 패널이 트리거보다 좁으면 선택지가 잘려 보이므로
 * min-width만 끌어올린다(고정 width가 아니라 긴 옵션은 여전히 넓어진다). 패널 CSS가
 * `--dds-overlay-min-width`를 주면 트리거보다 좁은 쪽만 그 값까지 넓힌다(Select 칩 트리거).
 *
 * 남은 높이는 항상 `--dds-overlay-available-height`로 내보내고, 줄일지는 패널 CSS가 정한다.
 * 화살표가 있는 패널은 줄이면 화살표가 잘리므로 배치 기준도 그대로 둔다.
 *
 * 트리거가 스크롤 영역에 가려지면 패널도 가린다 — 남겨 두면 어느 행의 메뉴인지 알 수 없다.
 *
 * `arrowElement`가 있으면(Popover) 같은 계산 한 번으로 arrow 미들웨어까지 얹는다 — 별도
 * computePosition을 또 돌리면 리스너가 두 배가 된다.
 *
 * reference는 floating-ui의 `ReferenceElement`(= `Element | VirtualElement`)다 —
 * ContextMenu가 트리거가 아니라 커서 좌표를 기준으로 열기 때문에 가상 요소를 받는다.
 */
export function useOverlayPosition(
  reference: ReferenceElement | null,
  floating: HTMLElement | null,
  enabled: boolean,
  placement: Placement,
  matchTriggerWidth = false,
  arrowElement: HTMLElement | null = null,
): void {
  React.useEffect(() => {
    if (!enabled || !reference || !floating) return;

    let positioned = false;

    const update = () => {
      /** MIN_HEIGHT를 지키느라 트리거 쪽으로 밀어 넣을 거리. */
      let overlap = 0;

      void computePosition(reference, floating, {
        strategy: "fixed",
        // 화살표가 있는 패널은 여는 쪽을 앱이 정한 것이라 그대로 둔다.
        placement: arrowElement ? placement : sideOrBelow(placement, reference, floating),
        middleware: [
          offset(GAP),
          arrowElement ? flip() : flip(() => ({ padding: flipPadding(floating) })),
          shift({ padding: VIEWPORT_PADDING }),
          size({
            padding: VIEWPORT_PADDING,
            apply({ rects, availableHeight }) {
              const height = arrowElement ? availableHeight : Math.max(availableHeight, MIN_HEIGHT);
              overlap = Math.max(0, Math.min(rects.floating.height, height) - availableHeight);
              floating.style.setProperty(AVAILABLE_HEIGHT, `${height}px`);
              if (matchTriggerWidth) {
                floating.style.minWidth = `max(${rects.reference.width}px, var(--dds-overlay-min-width, 0px))`;
              }
            },
          }),
          ...(arrowElement ? [arrow({ element: arrowElement })] : []),
          // 화면 밖으로 나간 것은 치지 않는다 — 모바일 키보드가 화면을 줄이면 입력 중인 패널이 사라진다.
          hide({ rootBoundary: "document" }),
        ],
      }).then(({ x, y, placement: finalPlacement, middlewareData }) => {
        // 크기 없는 커서 기준점은 영역 모서리에 닿기만 해도 가려진 것으로 나온다.
        const { left, top, width, height } = reference.getBoundingClientRect();
        const covered =
          (width > 0 && height > 0 && middlewareData.hide?.referenceHidden) || isInCoveredPanel(reference);
        const coveredChanged = covered !== Boolean(floating.style.clipPath);
        // visibility로 숨기면 브라우저가 안쪽 포커스를 버려, 되돌아와도 키보드 위치가 사라진다.
        floating.style.clipPath = covered ? "inset(100%)" : "";
        if (coveredChanged) openPanels.forEach((updatePanel, panel) => panel !== floating && updatePanel());
        floating.style.left = `${x}px`;
        floating.style.top = `${y + (finalPlacement.startsWith("top") ? overlap : -overlap)}px`;

        // 누른 자리에서 펼쳐진다(overlay-motion.css의 확대 기준점).
        const side = finalPlacement.split("-")[0]!;
        const far = side === "top" || side === "left" ? "100%" : "0%";
        floating.style.transformOrigin =
          side === "left" || side === "right" ? `${far} ${top + height / 2 - y}px` : `${left + width / 2 - x}px ${far}`;

        // 열릴 때의 포커스·활성 표시는 높이를 줄이기 전에 스크롤됐다 — 줄어든 목록 안으로 다시 맞춘다.
        if (!positioned) {
          positioned = true;
          // 검색 입력이 포커스를 갖는 목록에서는 입력이 아니라 활성 옵션이 보여야 한다.
          const target = floating.querySelector(".dds-select__option[data-active]") ?? floating.querySelector(":focus");
          target?.scrollIntoView?.({ block: "nearest" });
        }

        if (!arrowElement || !middlewareData.arrow) return;
        const { x: arrowX, y: arrowY } = middlewareData.arrow;
        const staticSide = STATIC_SIDE[side]!;
        // flip 이후의 최종 side. CSS가 패널 밖으로 나온 두 변에만 테두리를 그린다.
        arrowElement.dataset.side = side;
        // absolute 기준은 패널 padding box다 — 테두리 폭만큼 더 내보내야 화살표 중심이 바깥 테두리선에 걸린다.
        const border = floating.clientTop;
        Object.assign(arrowElement.style, {
          left: arrowX != null ? `${arrowX}px` : "",
          top: arrowY != null ? `${arrowY}px` : "",
          right: "",
          bottom: "",
          [staticSide]: `${-arrowElement.offsetWidth / 2 - border}px`,
        });
      });
    };

    openPanels.set(floating, update);
    const stop = autoUpdate(reference, floating, update);
    return () => {
      stop();
      openPanels.delete(floating);
    };
  }, [reference, floating, enabled, placement, matchTriggerWidth, arrowElement]);
}
