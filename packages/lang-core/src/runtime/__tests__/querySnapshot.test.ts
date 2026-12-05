import { describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode } from "../queryManager";

const node = (defaults: unknown): QueryNode => ({
  statementId: "data",
  toolName: "load",
  args: {},
  deps: null,
  defaults,
  complete: true,
});

describe("query snapshots preserve value changes", () => {
  it("keeps equivalent JSON defaults stable across evaluations", () => {
    const manager = createQueryManager(null);
    manager.evaluateQueries([node({ items: [1, { label: "same" }] })]);
    const snapshot = manager.getSnapshot();
    manager.evaluateQueries([node({ items: [1, { label: "same" }] })]);
    expect(manager.getSnapshot()).toBe(snapshot);
  });
  it("detects a changed value inside cyclic data", () => {
    const before: Record<string, unknown> = { value: 1 };
    const after: Record<string, unknown> = { value: 2 };
    before.self = before;
    after.self = after;
    const manager = createQueryManager(null);
    manager.evaluateQueries([node(before)]);
    manager.evaluateQueries([node(after)]);
    expect(manager.getSnapshot().data).toBe(after);
  });
  it("distinguishes sparse array lengths", () => {
    const manager = createQueryManager(null);
    manager.evaluateQueries([node(Array(1))]);
    const after = Array(2);
    manager.evaluateQueries([node(after)]);
    expect(manager.getSnapshot().data).toBe(after);
  });
  it.each([
    [null, NaN],
    [0, -0],
    [{ value: undefined }, {}],
  ])("publishes a default change from %j to %j", (before, after) => {
    const manager = createQueryManager(null);
    manager.evaluateQueries([node(before)]);
    const listener = vi.fn();
    manager.subscribe(listener);
    const snapshot = manager.getSnapshot();
    manager.evaluateQueries([node(after)]);
    expect(manager.getSnapshot().data).toBe(after);
    expect(manager.getSnapshot()).not.toBe(snapshot);
    expect(listener).toHaveBeenCalledTimes(1);
  });
  it("keeps a stable snapshot for unchanged cyclic data", () => {
    const value: Record<string, unknown> = {};
    value.self = value;
    const manager = createQueryManager(null);
    manager.evaluateQueries([node(value)]);
    const snapshot = manager.getSnapshot();
    const listener = vi.fn();
    manager.subscribe(listener);
    manager.evaluateQueries([node(value)]);
    expect(manager.getSnapshot()).toBe(snapshot);
    expect(listener).not.toHaveBeenCalled();
  });
  it("keeps a stable snapshot for unchanged bigint data", () => {
    const manager = createQueryManager(null);
    manager.evaluateQueries([node(1n)]);
    const snapshot = manager.getSnapshot();
    manager.evaluateQueries([node(1n)]);
    expect(manager.getSnapshot()).toBe(snapshot);
  });
});
