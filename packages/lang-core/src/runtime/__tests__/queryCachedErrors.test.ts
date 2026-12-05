import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode } from "../queryManager";

const node = (statementId: string, id = 1): QueryNode => ({
  statementId,
  toolName: "load",
  args: { id },
  deps: null,
  defaults: null,
  complete: true,
});
async function flush() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe("cached query error attribution", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shares a cached failure with a consumer registered after the request settles", async () => {
    const callTool = vi.fn().mockRejectedValue(new Error("offline"));
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first")]);
    await flush();
    manager.evaluateQueries([node("first"), node("second")]);
    expect(callTool).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot().__openui_errors.map((e) => e.statementId)).toEqual([
      "first",
      "second",
    ]);
  });
  it("does not display an old argument's error while loading new arguments", async () => {
    const callTool = vi
      .fn()
      .mockRejectedValueOnce(new Error("missing item"))
      .mockReturnValue(new Promise(() => {}));
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("item", 1)]);
    await flush();
    expect(manager.getSnapshot().__openui_errors).toHaveLength(1);
    manager.evaluateQueries([node("item", 2)]);
    expect(manager.isLoading("item")).toBe(true);
    expect(manager.getSnapshot().__openui_errors).toEqual([]);
  });
  it("restores the cached failure when switching from a successful key", async () => {
    const callTool = vi
      .fn()
      .mockRejectedValueOnce(new Error("missing item"))
      .mockResolvedValue("found");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("failed", 1), node("item", 2)]);
    await flush();
    manager.evaluateQueries([node("failed", 1), node("item", 1)]);
    expect(callTool).toHaveBeenCalledTimes(2);
    expect(manager.getSnapshot().__openui_errors).toEqual([
      expect.objectContaining({
        statementId: "failed",
        message: 'Query "load" failed: missing item',
      }),
      expect.objectContaining({
        statementId: "item",
        message: 'Query "load" failed: missing item',
      }),
    ]);
  });
});
