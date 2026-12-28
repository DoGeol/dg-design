import "./icon-swap.css";

import * as React from "react";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * `name`이 바뀌면 앞의 아이콘이 옅어지고 새 아이콘이 튀어나온다. 처음 그릴 때는 움직이지 않는다.
 * 움직임은 아이콘을 감싼 상자에 건다. 아이콘에 바로 걸면 Spinner의 회전을 덮어 멈춘 채로 보인다.
 */
export function IconSwap({ name, children }: { name: string; children: React.ReactNode }) {
  const [shown, setShown] = React.useState<{
    name: string;
    old?: { name: string; icon: React.ReactNode };
    swapped?: boolean;
  }>({ name });
  const lastRef = React.useRef(children);
  if (name !== shown.name) setShown({ name, old: { name: shown.name, icon: lastRef.current }, swapped: true });
  React.useEffect(() => {
    lastRef.current = children;
  });

  const { old, swapped } = shown;
  const oldRef = React.useRef<HTMLSpanElement>(null);
  useIsomorphicLayoutEffect(() => {
    if (!old) return;
    let stale = false;
    const clear = () => {
      if (!stale) setShown((now) => ({ ...now, old: undefined }));
    };
    // CSS가 없거나 jsdom이면 기다릴 움직임이 없다.
    const running = oldRef.current?.getAnimations?.() ?? [];
    if (running.length) void Promise.allSettled(running.map((animation) => animation.finished)).then(clear);
    else clear();
    return () => {
      stale = true;
    };
  }, [old]);

  return (
    <span data-dds-icon-swap="">
      {old ? (
        <span key={old.name} ref={oldRef} data-leaving="">
          {old.icon}
        </span>
      ) : null}
      <span key={name} data-entering={swapped ? "" : undefined}>
        {children}
      </span>
    </span>
  );
}
