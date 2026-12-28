/** `from`에 있던 것을 `to`로 옮긴 새 배열. 원래 배열은 그대로 둔다. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from in next && to in next) next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
