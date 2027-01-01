import * as React from "react";

/** 서버에서는 `useLayoutEffect`가 아무 일도 하지 않으면서 경고만 남긴다. */
export const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;
