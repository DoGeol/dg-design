/**
 * 누르고 있는 동안 글자가 선택되지 않게 한다. pointerdown에서 부르면 놓을 때 저절로 풀린다.
 * 끄는 요소에 `user-select: none`이 있어도 Safari는 거기서 끌기 시작하면 지나가는 다른 글자를 선택한다.
 */
export function holdSelection(): void {
  const listeners = [
    ["selectstart", (event: Event) => event.preventDefault()],
    // 창 밖에서 놓으면 pointerup이 오지 않는다. 다음에 누를 때 푼다.
    ...["pointerup", "pointercancel", "pointerdown"].map((type) => [type, release] as const),
  ] as const;
  function release() {
    for (const [type, listener] of listeners) window.removeEventListener(type, listener, true);
  }
  for (const [type, listener] of listeners) window.addEventListener(type, listener, true);
}
