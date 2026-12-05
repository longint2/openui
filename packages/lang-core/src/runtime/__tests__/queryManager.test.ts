import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode, type ToolProvider } from "../queryManager";

function node(statementId: string, refreshInterval = 0): QueryNode {
  return {
    statementId,
    toolName: "get_data",
    args: {},
    defaults: {},
    deps: null,
    refreshInterval,
    complete: true,
  };
}

/** Flush pending microtasks so in-flight fetches settle, without advancing fake timers. */
async function flushMicrotasks() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

function deferredResult() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise<unknown>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("QueryManager shared results", () => {
  it.each(["removed", "changed"])(
    "keeps a shared result when the initiating query is %s",
    async (change) => {
      const first = deferredResult();
      const second = deferredResult();
      const callTool = vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const qm = createQueryManager({ callTool });
      const q1 = node("q1");
      const q2 = node("q2");

      qm.evaluateQueries([q1, q2]);
      expect(callTool).toHaveBeenCalledTimes(1);

      const changed = { ...q1, args: { page: 2 } };
      qm.evaluateQueries(change === "removed" ? [q2] : [changed, q2]);
      first.resolve({ page: 1 });
      await flushMicrotasks();

      expect(qm.getResult("q2")).toEqual({ page: 1 });
      expect(qm.getSnapshot().q2).toEqual({ page: 1 });
      expect(qm.isLoading("q2")).toBe(false);
      if (change === "changed") {
        expect(qm.isLoading("q1")).toBe(true);
        second.resolve({ page: 2 });
        await flushMicrotasks();
        expect(qm.getResult("q1")).toEqual({ page: 2 });
        expect(qm.getResult("q2")).toEqual({ page: 1 });
      }
      qm.dispose();
    },
  );

  it("does not publish a result after its only query changes arguments", async () => {
    const first = deferredResult();
    const second = deferredResult();
    const callTool = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const qm = createQueryManager({ callTool });
    const q = node("q");
    qm.evaluateQueries([q]);
    qm.evaluateQueries([{ ...q, args: { page: 2 } }]);
    first.resolve({ page: 1 });
    await flushMicrotasks();
    expect(qm.getResult("q")).toEqual({});
    expect(qm.isLoading("q")).toBe(true);

    second.resolve({ page: 2 });
    await flushMicrotasks();
    expect(qm.getResult("q")).toEqual({ page: 2 });
    qm.dispose();
  });

  it("does not attach an evicted response to a new query with the same key", async () => {
    const first = deferredResult();
    const second = deferredResult();
    const callTool = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const qm = createQueryManager({ callTool });
    qm.evaluateQueries([node("q1")]);
    qm.evaluateQueries([]);
    qm.evaluateQueries([node("q2")]);
    expect(callTool).toHaveBeenCalledTimes(2);

    first.resolve({ old: true });
    await flushMicrotasks();
    expect(qm.getResult("q2")).toEqual({});
    expect(qm.getSnapshot().__openui_loading).toEqual(["q2"]);
    expect(qm.getSnapshot().__openui_refetching).toEqual([]);

    second.resolve({ fresh: true });
    await flushMicrotasks();
    expect(qm.getResult("q2")).toEqual({ fresh: true });
    qm.dispose();
  });
});

describe("QueryManager refresh interval lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("fires the refresh timer periodically on a steady mount", async () => {
    const callTool = vi.fn().mockResolvedValue({ ok: true });
    const qm = createQueryManager({ callTool } as ToolProvider);

    qm.evaluateQueries([node("q1", 5)]);
    await flushMicrotasks();
    const afterMount = callTool.mock.calls.length;

    await vi.advanceTimersByTimeAsync(5_000);
    await flushMicrotasks();
    expect(callTool.mock.calls.length).toBeGreaterThan(afterMount);

    const afterFirstTick = callTool.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5_000);
    await flushMicrotasks();
    expect(callTool.mock.calls.length).toBeGreaterThan(afterFirstTick);
  });

  it("re-creates the refresh timer after dispose() + re-evaluate (StrictMode re-attach)", async () => {
    const callTool = vi.fn().mockResolvedValue({ ok: true });
    const qm = createQueryManager({ callTool } as ToolProvider);

    // Mount 1
    qm.evaluateQueries([node("q1", 5)]);
    await flushMicrotasks();

    // StrictMode cleanup
    qm.dispose();

    // StrictMode re-attach
    qm.activate();
    qm.evaluateQueries([node("q1", 5)]);
    await flushMicrotasks();

    const before = callTool.mock.calls.length;

    // Advance one interval. Before the fix this was a no-op because the
    // guard `newInterval !== q.refreshInterval` stayed false after dispose
    // (which cleared the timer but left refreshInterval at 5), so no new
    // timer was ever set up. After the fix, the timer ticks again.
    await vi.advanceTimersByTimeAsync(5_000);
    await flushMicrotasks();

    expect(callTool.mock.calls.length).toBeGreaterThan(before);
  });

  it("clears the timer when the interval is removed", async () => {
    const callTool = vi.fn().mockResolvedValue({ ok: true });
    const qm = createQueryManager({ callTool } as ToolProvider);

    qm.evaluateQueries([node("q1", 5)]);
    await flushMicrotasks();

    // Drop the refresh interval
    qm.evaluateQueries([node("q1", 0)]);
    await flushMicrotasks();

    const before = callTool.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30_000);
    await flushMicrotasks();
    expect(callTool.mock.calls.length).toBe(before);
  });
});
