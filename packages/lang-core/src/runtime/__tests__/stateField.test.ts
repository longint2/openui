import { describe, expect, it, vi } from "vitest";
import { resolveStateField } from "../state-field";
import { createStore } from "../store";

describe("state field values", () => {
  it("keeps a field cleared to null instead of restoring its initial binding", () => {
    const store = createStore();
    const read = () => store.get("date");
    const write = (_name: string, value: unknown) => store.set("date", value);
    const field = () => resolveStateField("date", "2026-01-01", null, null, read, write);
    expect(field().value).toBe("2026-01-01");
    field().setValue(null);
    expect(field().value).toBeNull();
    expect(field().isReactive).toBe(false);
  });
  it.each([false, 0, ""])("keeps an explicit %j value", (value) => {
    expect(resolveStateField("field", "initial", null, null, () => value, vi.fn()).value).toBe(
      value,
    );
  });
  it("uses the binding when the field has not been set", () => {
    expect(resolveStateField("field", "initial", null, null, () => undefined, vi.fn()).value).toBe(
      "initial",
    );
  });
});
