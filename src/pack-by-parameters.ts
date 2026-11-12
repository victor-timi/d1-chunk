/**
 * Groups items, in order, so the parameter counts in each group add up to at most
 * `maxParameters`. Throws when a single item needs more than the limit on its own.
 */
export function packByParameters<T>(
  items: readonly T[],
  countParameters: (item: T) => number,
  maxParameters: number,
): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];
  let used = 0;
  items.forEach((item, index) => {
    const needed = countParameters(item);
    if (needed > maxParameters) {
      throw new RangeError(
        `Row ${String(index)} binds ${String(needed)} parameters, more than the limit of ${String(maxParameters)} for one statement.`,
      );
    }
    if (used + needed > maxParameters && current.length > 0) {
      groups.push(current);
      current = [];
      used = 0;
    }
    current.push(item);
    used += needed;
  });
  if (current.length > 0) {
    groups.push(current);
  }
  return groups;
}
