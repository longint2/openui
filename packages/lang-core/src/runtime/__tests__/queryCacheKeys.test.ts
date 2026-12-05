import { describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode } from "../queryManager";

function query(statementId: string, args: unknown, deps: unknown = null): QueryNode {
  return { statementId, toolName: "lookup", args, deps, defaults: null, complete: true };
}

describe("query cache keys", () => {
  it.each([
    [undefined, "__undefined__"],
    [NaN, "__NaN__"],
    [Infinity, "__Inf__"],
    [-Infinity, "__-Inf__"],
  ])("distinguishes %s from the string %s in args and dependencies", async (value, text) => {
    const callTool = vi.fn().mockResolvedValueOnce("first").mockResolvedValueOnce("second");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([query("a", { nested: [value] }), query("b", { nested: [text] })]);
    await Promise.resolve();
    expect(callTool).toHaveBeenCalledTimes(2);
    expect(manager.getResult("a")).toBe("first");
    expect(manager.getResult("b")).toBe("second");
    manager.evaluateQueries([query("c", {}, { value }), query("d", {}, { value: text })]);
    expect(callTool).toHaveBeenCalledTimes(4);
    manager.dispose();
  });

  it("keeps an own __proto__ key in the cache identity", async () => {
    const callTool = vi.fn().mockResolvedValueOnce("plain").mockResolvedValueOnce("with key");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([query("a", {}), query("b", JSON.parse('{"__proto__":{"id":1}}'))]);
    await Promise.resolve();
    expect(callTool).toHaveBeenCalledTimes(2);
    expect(manager.getResult("b")).toBe("with key");
    manager.dispose();
  });

  it("still deduplicates nested objects with different property order", async () => {
    const callTool = vi.fn().mockResolvedValue("shared");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([
      query("a", { nested: { x: "__undefined__", y: 2 } }),
      query("b", { nested: { y: 2, x: "__undefined__" } }),
    ]);
    await Promise.resolve();
    expect(callTool).toHaveBeenCalledTimes(1);
    expect(manager.getResult("b")).toBe("shared");
    manager.dispose();
  });
});
