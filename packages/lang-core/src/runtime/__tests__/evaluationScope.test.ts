import { describe, expect, it, vi } from "vitest";
import { evaluate } from "../evaluator";

describe("evaluation scope bindings", () => {
  it.each([null, undefined, false, 0, ""])("preserves the local binding %j", (value) => {
    const getState = vi.fn().mockReturnValue("stored value");
    const context = { getState, resolveRef: () => null, extraScope: { $value: value } };
    expect(evaluate({ k: "StateRef", n: "$value" }, context)).toBe(value);
    expect(getState).not.toHaveBeenCalled();
  });

  it("falls back to state when the scope does not bind the variable", () => {
    const getState = vi.fn().mockReturnValue("stored value");
    expect(
      evaluate(
        { k: "StateRef", n: "$name" },
        {
          getState,
          resolveRef: () => null,
          extraScope: { $value: null },
        },
      ),
    ).toBe("stored value");
    expect(getState).toHaveBeenCalledWith("$name");
  });
});
