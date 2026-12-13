/** Throws a `RangeError` naming `label` unless `value` is a whole number of at least 1. */
export function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${label} must be a positive integer, received ${String(value)}.`);
  }
}
