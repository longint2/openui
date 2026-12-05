import { describe, expect, it, vi } from "vitest";
import { createStore } from "../store";

describe("store value equality", () => {
  it.each([
    [new Date(0), new Date(1)],
    [new Map([["id", 1]]), new Map([["id", 2]])],
    [new Set([1]), new Set([2])],
    [{ a: undefined }, { b: undefined }],
  ])("publishes changes from %j to %j", (previous, next) => {
    const store = createStore();
    store.set("$value", previous);
    const listener = vi.fn();
    store.subscribe(listener);
    store.set("$value", next);
    expect(store.get("$value")).toBe(next);
    expect(store.getSnapshot().$value).toBe(next);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("records an explicitly set undefined value instead of treating it as absent", () => {
    const store = createStore();
    store.set("$value", undefined);
    expect(Object.hasOwn(store.getSnapshot(), "$value")).toBe(true);
    store.initialize({ $value: "default" }, {});
    expect(store.get("$value")).toBeUndefined();
  });

  it("still suppresses shallow-equal plain form objects", () => {
    const store = createStore();
    const form = { name: "Ada", extra: undefined };
    store.set("$form", form);
    const listener = vi.fn();
    store.subscribe(listener);
    store.set("$form", { extra: undefined, name: "Ada" });
    expect(store.get("$form")).toBe(form);
    expect(listener).not.toHaveBeenCalled();
  });
});
