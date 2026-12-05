import { describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode } from "../queryManager";

const node = (statementId: string, args = {}): QueryNode => ({
  statementId,
  toolName: "load",
  args,
  deps: null,
  defaults: null,
  complete: true,
});
function deferred() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise<unknown>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function flush() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe("query loading follows the current cache entry", () => {
  it("reports every consumer of a shared pending request", async () => {
    const request = deferred();
    const callTool = vi.fn().mockReturnValue(request.promise);
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first"), node("second")]);
    expect(callTool).toHaveBeenCalledTimes(1);
    expect(manager.isLoading("second")).toBe(true);
    expect(manager.getSnapshot().__openui_loading).toEqual(["first", "second"]);
    request.resolve("done");
    await flush();
    expect(manager.getSnapshot().__openui_loading).toEqual([]);
  });
  it("keeps loading when the initiating consumer is removed", () => {
    const manager = createQueryManager({ callTool: () => new Promise(() => {}) });
    manager.evaluateQueries([node("first"), node("second")]);
    manager.evaluateQueries([node("second")]);
    expect(manager.isAnyLoading()).toBe(true);
    expect(manager.isLoading("second")).toBe(true);
    manager.dispose();
    expect(manager.isAnyLoading()).toBe(false);
    expect(manager.isLoading("second")).toBe(false);
  });
  it("stops loading when a query switches to an already cached key", async () => {
    const callTool = vi
      .fn()
      .mockResolvedValueOnce("cached")
      .mockReturnValue(new Promise(() => {}));
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("cache", { id: 1 })]);
    await flush();
    manager.evaluateQueries([node("cache", { id: 1 }), node("changing", { id: 2 })]);
    expect(manager.isLoading("changing")).toBe(true);
    manager.evaluateQueries([node("cache", { id: 1 }), node("changing", { id: 1 })]);
    expect(manager.isLoading("changing")).toBe(false);
    expect(manager.isAnyLoading()).toBe(false);
  });
  it("reports refetching for all consumers with shared cached data", async () => {
    const callTool = vi
      .fn()
      .mockResolvedValueOnce("cached")
      .mockReturnValue(new Promise(() => {}));
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first"), node("second")]);
    await flush();
    manager.invalidate(["first"]);
    expect(manager.getSnapshot().__openui_refetching).toEqual(["first", "second"]);
  });
});
