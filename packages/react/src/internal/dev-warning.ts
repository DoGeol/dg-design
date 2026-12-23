declare const process: { env: { NODE_ENV?: string } };

/**
 * 개발 환경에서만 콘솔에 경고한다.
 * `typeof process` 가드는 쓰지 않는다 — 번들러는 `process.env.NODE_ENV`만 치환하고 `process`는 남겨 두어,
 * 개발 서버의 브라우저에서도 경고가 꺼진다. 치환하는 번들러가 없으면 던지므로 잡고 조용히 넘어간다.
 */
export function devWarn(message: string) {
  try {
    if (process.env.NODE_ENV !== "production") console.warn(message);
  } catch {}
}
