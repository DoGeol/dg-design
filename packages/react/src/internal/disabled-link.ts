import type * as React from "react";

export function block(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * 링크에는 네이티브 disabled가 없다. 자식 자신의 onClick까지 멈춰야 해서 캡처 단계에서 막고,
 * 가운데 클릭은 click이 아니라 auxclick으로 새 탭을 열어 함께 막는다.
 */
export const disabledChildProps = {
  "aria-disabled": true,
  "data-disabled": "",
  onClickCapture: block,
  onAuxClickCapture: block,
};
