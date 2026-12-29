import type { SortablePosition } from "./use-sortable-group";

/** `from`에 있던 것을 `to`로 옮긴 새 배열. 원래 배열은 그대로 둔다. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  if (from in next && to in next) next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** 한 목록에서 빼서 다른 목록에 넣은 새 묶음. 원래 것은 그대로 둔다. 같은 목록이면 `moveItem`과 같다. */
export function moveBetween<K extends string, T>(
  lists: Readonly<Record<K, readonly T[]>>,
  from: SortablePosition,
  to: SortablePosition,
): Record<K, T[]> {
  const next = Object.fromEntries(Object.entries<readonly T[]>(lists).map(([id, items]) => [id, [...items]])) as Record<K, T[]>;
  const [source, target] = [next[from.list as K], next[to.list as K]];
  if (source && target && from.index in source) target.splice(to.index, 0, ...source.splice(from.index, 1));
  return next;
}
