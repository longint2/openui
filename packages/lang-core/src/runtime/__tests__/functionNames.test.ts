import { describe, expect, it } from "vitest";
import { z } from "zod/v4";
import { createLibrary, defineComponent, defineFunction } from "../../library";
import { isReservedCall } from "../../parser/builtins";
import { parseExpression } from "../../parser/expressions";
import { tokenize } from "../../parser/lexer";
import { evaluate } from "../evaluator";

describe("custom function names", () => {
  it.each(["toString", "constructor", "hasOwnProperty", "__proto__"])(
    "registers, describes and evaluates %s",
    (name) => {
      expect(isReservedCall(name)).toBe(false);
      const fn = defineFunction({
        name,
        description: "Echo",
        params: z.object({ value: z.string() }),
        fn: ({ value }) => value,
      });
      const lib = createLibrary({
        root: "Text",
        components: [
          defineComponent({
            name: "Text",
            description: "",
            props: z.object({ value: z.any() }),
            component: null,
          }),
        ],
        functions: [fn],
      });
      expect(Object.hasOwn(lib.functions, name)).toBe(true);
      expect(Object.hasOwn(lib.toSpec().functions!, name)).toBe(true);
      const schema = lib.toJSONSchema();
      expect(Object.hasOwn(schema.functions!, name)).toBe(true);
      const functions = Object.fromEntries([[name, { ...schema.functions![name]!, fn: fn.fn }]]);
      expect(
        evaluate(parseExpression(tokenize(`@${name}("hello")`)), {
          getState: () => undefined,
          resolveRef: () => undefined,
          functions,
        }),
      ).toBe("hello");
    },
  );
  it("keeps statement calls reserved", () => {
    expect(isReservedCall("Query")).toBe(true);
    expect(isReservedCall("Mutation")).toBe(true);
  });
});
