/** 기본 문구에 앱이 준 것만 덮어쓴다. `undefined`까지 펼치면 기본 문구가 지워진다. */
export const mergeMessages = <T extends object>(base: T, custom: Partial<T> | undefined): T => ({
  ...base,
  ...Object.fromEntries(Object.entries(custom ?? {}).filter(([, value]) => value !== undefined)),
});
