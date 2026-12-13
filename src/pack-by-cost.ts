/** What one item adds to a statement: bound parameters and bytes of SQL text. */
export interface Cost {
  parameters: number;
  bytes: number;
}

/**
 * Groups items, in order, so each group stays within both budgets, counting
 * `separatorBytes` between items. Throws when one item is over a budget on its own.
 */
export function packByCost<T>(
  items: readonly T[],
  cost: (item: T) => Cost,
  budget: Cost,
  separatorBytes: number,
): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];
  let used: Cost = { parameters: 0, bytes: 0 };
  items.forEach((item, index) => {
    const needed = cost(item);
    assertFits(needed, budget, index);
    if (current.length > 0 && !fitsAfter(used, needed, budget, separatorBytes)) {
      groups.push(current);
      current = [];
      used = { parameters: 0, bytes: 0 };
    }
    const gap = current.length > 0 ? separatorBytes : 0;
    used = { parameters: used.parameters + needed.parameters, bytes: used.bytes + gap + needed.bytes };
    current.push(item);
  });
  if (current.length > 0) {
    groups.push(current);
  }
  return groups;
}

function fitsAfter(used: Cost, needed: Cost, budget: Cost, separatorBytes: number): boolean {
  return (
    used.parameters + needed.parameters <= budget.parameters &&
    used.bytes + separatorBytes + needed.bytes <= budget.bytes
  );
}

function assertFits(needed: Cost, budget: Cost, index: number): void {
  if (needed.parameters > budget.parameters) {
    throw new RangeError(
      `Row ${String(index)} binds ${String(needed.parameters)} parameters, more than the limit of ${String(budget.parameters)} for one statement.`,
    );
  }
  if (needed.bytes > budget.bytes) {
    throw new RangeError(
      `Row ${String(index)} needs ${String(needed.bytes)} bytes of SQL, more than the ${String(budget.bytes)} left in one statement.`,
    );
  }
}
