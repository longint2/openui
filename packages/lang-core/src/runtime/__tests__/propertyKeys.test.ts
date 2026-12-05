import { describe, expect, it } from "vitest";
import type { Library } from "../../library";
import type { ASTNode } from "../../parser/ast";
import type { ElementNode } from "../../parser/types";
import { evaluateElementProps } from "../evaluate-tree";
import { evaluate } from "../evaluator";

const library = { components: {} } as Library;
const ref: ASTNode = { k: "StateRef", n: "$value" };
const element = (props: Record<string, unknown>): ElementNode => ({
  type: "element",
  typeName: "Box",
  props,
  partial: false,
});
const ctx = { getState: () => 7, resolveRef: () => undefined };
function check(record: Record<string, unknown>, expected: unknown) {
  expect(Object.hasOwn(record, "__proto__")).toBe(true);
  expect(record["__proto__"]).toEqual(expected);
  expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
}

describe("runtime property keys", () => {
  it("preserves prototype-like keys in nested data objects", () => {
    const data = Object.fromEntries([["__proto__", { value: ref }]]);
    const result = evaluateElementProps(element({ data }), { ctx, library, store: null });
    check(result.props.data as Record<string, unknown>, { value: 7 });
  });
  it("preserves prototype-like component props during tree evaluation", () => {
    const input = element(Object.fromEntries([["__proto__", ref]]));
    const result = evaluateElementProps(input, { ctx, library, store: null });
    check(result.props, 7);
  });
  it("preserves prototype-like component props during inline evaluation", () => {
    const child = element(Object.fromEntries([["__proto__", ref]]));
    const result = evaluate(
      {
        k: "Comp",
        name: "Box",
        args: [],
        mappedProps: { child: { k: "Ref", n: "child" } },
      },
      { ...ctx, resolveRef: () => child },
      { library },
    ) as ElementNode;
    check((result.props.child as ElementNode).props, 7);
  });
  it("preserves mapped AST prop names", () => {
    const result = evaluate(
      {
        k: "Comp",
        name: "Box",
        args: [],
        mappedProps: Object.fromEntries([["__proto__", ref]]),
      },
      ctx,
      { library },
    ) as ElementNode;
    check(result.props, 7);
  });
});
