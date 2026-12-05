import { describe, expect, it } from "vitest";
import { parseExpression } from "../../parser/expressions";
import { tokenize } from "../../parser/lexer";
import { evaluate } from "../evaluator";

const run = (source: string) =>
  evaluate(parseExpression(tokenize(source)), {
    getState: () => undefined,
    resolveRef: () => undefined,
  });

describe("nested Each scopes", () => {
  it.each(['"item"', "item"])("allows an inner loop to shadow %s", (declaration) => {
    expect(run(`@Each([1, 2], ${declaration}, @Each([10, 20], ${declaration}, item))`)).toEqual([
      [10, 20],
      [10, 20],
    ]);
  });
  it("reads the inner input array in the outer scope", () => {
    expect(run('@Each([[1, 2], [3]], "item", @Each(item, "item", item * 2))')).toEqual([
      [2, 4],
      [6],
    ]);
  });
  it("captures inner loop values in deferred actions", () => {
    expect(run('@Each([1], "item", @Each([2], "item", @Set($selected, item)))')).toEqual([
      [{ steps: [{ type: "set", target: "$selected", valueAST: { k: "Num", v: 2 } }] }],
    ]);
  });
  it("still captures differently named outer variables", () => {
    expect(run('@Each([1, 2], "outer", @Each([10], "inner", outer + inner))')).toEqual([
      [11],
      [12],
    ]);
  });
});
