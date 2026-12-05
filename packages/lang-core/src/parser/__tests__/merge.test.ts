import { describe, expect, it } from "vitest";
import { mergeStatements } from "../merge";
import { parse } from "../parser";
import type { ParamMap } from "../types";

const schema: ParamMap = new Map([["Title", { params: [{ name: "text", required: true }] }]]);

describe("mergeStatements state dependencies", () => {
  it.each(["root", "app"])("keeps transitive state initializers with the %s root", (root) => {
    const source = `seed = "Ada"\nalias = seed\n$name = alias\nunused = "drop"\n${root} = Title($name)`;
    expect(parse(source, schema).stateDeclarations.$name).toBe("Ada");
    const merged = mergeStatements(source, `${root} = Title("updated")`, root);
    expect(merged).toContain('seed = "Ada"');
    expect(merged).toContain("alias = seed");
    expect(merged).toContain("$name = alias");
    expect(merged).not.toContain("unused");
    expect(parse(merged, schema).stateDeclarations.$name).toBe("Ada");
  });

  it("collects dependencies made unreachable by a changed state initializer", () => {
    const source = 'seed = "old"\n$name = seed\nroot = Title($name)';
    const merged = mergeStatements(source, '$name = "new"');
    expect(merged).not.toContain("seed");
    expect(parse(merged, schema).stateDeclarations.$name).toBe("new");
  });
});
