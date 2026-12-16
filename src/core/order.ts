// Moving items in a list, as the drag handle does.

export function moved<T>(list: T[], from: number, to: number): T[] {
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

/** Moves an item and numbers the list again; returns only the records that changed. */
export function reordered<T extends { order: number }>(list: T[], from: number, to: number): T[] {
  return moved(list, from, to)
    .map((item, order) => (item.order === order ? item : { ...item, order }))
    .filter((item) => !list.includes(item));
}
