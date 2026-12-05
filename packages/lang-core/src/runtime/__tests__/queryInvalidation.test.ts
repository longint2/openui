import { describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode } from "../queryManager";

const node = (statementId: string): QueryNode => ({
  statementId,
  toolName: "load",
  args: {},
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

describe("shared query invalidation", () => {
  it("queues a refresh requested by a non-initiating consumer", async () => {
    const request = deferred();
    const callTool = vi.fn().mockReturnValueOnce(request.promise).mockResolvedValue("fresh");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first"), node("second")]);
    manager.invalidate(["second"]);
    expect(callTool).toHaveBeenCalledTimes(1);
    request.resolve("old");
    await flush();
    expect(callTool).toHaveBeenCalledTimes(2);
    expect(manager.getResult("second")).toBe("fresh");
  });
  it("keeps the queued refresh after the initiating consumer is removed", async () => {
    const request = deferred();
    const callTool = vi.fn().mockReturnValueOnce(request.promise).mockResolvedValue("fresh");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first"), node("second")]);
    manager.invalidate(["first"]);
    manager.evaluateQueries([node("second")]);
    request.resolve("old");
    await flush();
    expect(callTool).toHaveBeenCalledTimes(2);
    expect(manager.getResult("second")).toBe("fresh");
  });
  it("deduplicates repeated IDs within one invalidation", async () => {
    const callTool = vi.fn().mockResolvedValue("value");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first")]);
    await flush();
    manager.invalidate(["first", "first"]);
    await flush();
    expect(callTool).toHaveBeenCalledTimes(2);
  });
  it("refreshes shared cached queries only once per invalidation", async () => {
    const callTool = vi.fn().mockResolvedValue("value");
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first"), node("second")]);
    await flush();
    manager.invalidate();
    await flush();
    manager.invalidate();
    await flush();
    expect(callTool).toHaveBeenCalledTimes(3);
  });
  it("does not refresh after disposal", async () => {
    const request = deferred();
    const callTool = vi.fn().mockReturnValue(request.promise);
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([node("first")]);
    manager.invalidate();
    manager.dispose();
    request.resolve("old");
    await flush();
    expect(callTool).toHaveBeenCalledTimes(1);
  });
});
