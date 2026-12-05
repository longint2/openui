import { describe, expect, it } from "vitest";
import { z } from "zod/v4";
import { createLibrary, defineComponent } from "../../library";
import { createParser } from "../parser";
import { jsonToOpenUI } from "../serialize";

const library = createLibrary({
  root: "Box",
  components: [
    defineComponent({
      name: "Box",
      description: "",
      props: z.object({ value: z.any() }),
      component: null,
    }),
  ],
});
const parser = createParser(library.toJSONSchema(), "Box");

describe("components referenced by serialized state defaults", () => {
  it.each(["label", "[label]", "{ item: label }"])(
    "includes the component declaration for %s",
    (value) => {
      const original = parser.parse(`root = Box([])\n$selected = ${value}\nlabel = Box("label")`);
      expect(original.meta.errors).toEqual([]);
      const serialized = jsonToOpenUI(original.root!, library, {
        stateDeclarations: original.stateDeclarations,
      });
      expect(serialized).toContain('label = Box("label")');
      const restored = parser.parse(serialized);
      expect(restored.meta.errors).toEqual([]);
      expect(restored.stateDeclarations).toEqual(original.stateDeclarations);
    },
  );
  it("deduplicates components referenced by both root and state", () => {
    const original = parser.parse('root = Box(label)\nlabel = Box("label")\n$selected = label');
    const serialized = jsonToOpenUI(original.root!, library, {
      stateDeclarations: original.stateDeclarations,
    });
    expect(serialized.match(/label = Box/g)).toHaveLength(1);
    expect(parser.parse(serialized).stateDeclarations).toEqual(original.stateDeclarations);
  });
});
