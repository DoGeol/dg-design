import * as React from "react";

const THEME = "data-dds-theme";

/**
 * 떠 있는 동안만 body 직속 portal 컨테이너를 둔다. 스택의 inert 판정이 body 자식 단위라
 * 오버레이마다 하나씩 있어야 한다.
 *
 * `anchorRef`(트리거)를 주면 그 요소가 속한 중첩 테마를 이어받는다 — body 직속이라 상속이 끊긴다.
 */
export function usePortalContainer(
  present: boolean,
  anchorRef?: React.RefObject<Element | null>,
): HTMLElement | null {
  const [container, setContainer] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    if (!present) return;
    const element = document.createElement("div");
    document.body.appendChild(element);
    const scope = anchorRef?.current?.closest(`[${THEME}]`);
    // html·body의 테마는 그대로 상속된다. 복사하면 열린 채 앱이 테마를 바꿔도 따라가지 못한다.
    if (scope && !scope.contains(element)) element.setAttribute(THEME, scope.getAttribute(THEME) ?? "");
    setContainer(element);
    return () => {
      element.remove();
      setContainer(null);
    };
  }, [present, anchorRef]);
  return container;
}
