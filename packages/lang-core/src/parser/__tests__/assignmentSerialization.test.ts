import { describe, expect, it } from "vitest";
import { parseExpression } from "../expressions";
import { tokenize } from "../lexer";
import { serializeASTNode } from "../serialize";

describe("binding assignment serialization", () => {
  it.each([
    "($value = 1) + 2",
    "($value = true) ? 1 : 2",
    "($value = { field: 1 }).field",
    "($value = [1, 2])[0]",
    "1 + ($value = 2)",
    "$value = 1 + 2",
  ])("preserves the grouping of %s", (source) => {
    const before = parseExpression(tokenize(source));
    const serialized = serializeASTNode(before, new Map());
    const after = parseExpression(tokenize(serialized));
    expect(after).toEqual(before);
  });
});
