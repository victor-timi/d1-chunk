import { chunk, rowsPerStatement } from "d1-chunk";
import { describe, expect, it } from "vitest";

describe("chunk", () => {
  it("splits into consecutive groups with a shorter last group", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("returns one group when the size covers every item", () => {
    expect(chunk([1, 2, 3], 3)).toEqual([[1, 2, 3]]);
  });

  it("returns no groups for an empty list", () => {
    expect(chunk([], 10)).toEqual([]);
  });

  it("rejects sizes that are not positive integers", () => {
    expect(() => chunk([1], 0)).toThrow(RangeError);
    expect(() => chunk([1], -1)).toThrow(RangeError);
    expect(() => chunk([1], 1.5)).toThrow(RangeError);
    expect(() => chunk([1], Number.NaN)).toThrow(RangeError);
  });
});

describe("rowsPerStatement", () => {
  it("divides the parameter budget by the row width", () => {
    expect(rowsPerStatement(3)).toBe(33);
    expect(rowsPerStatement(100)).toBe(1);
    expect(rowsPerStatement(4, 90)).toBe(22);
  });

  it("rejects a row wider than the budget", () => {
    expect(() => rowsPerStatement(101)).toThrow(RangeError);
  });
});
