import { describe, expect, it } from "vitest";
import { buildMessage, parseMessage } from "../message";

describe("message attribute round trips", () => {
  it.each(["\uD800", "\uDC00", "a\uD800b", "\uD800\uD800\uDC00", "😀"])(
    "encodes UTF-16 input %j like URLSearchParams",
    (value) => {
      const attributes = { [value]: value };
      const params = new URLSearchParams(attributes);
      const message = buildMessage({ content: "hello", attributes });
      expect(message.split("\n")[0]).toBe(`]]>openui:content?${params}`);
      expect(parseMessage(message).attributes).toEqual(Object.fromEntries(params));
    },
  );
  it("preserves prototype-like keys as own attributes", () => {
    const attributes = Object.fromEntries([
      ["__proto__", "text"],
      ["constructor", "value"],
    ]);
    const result = parseMessage(buildMessage({ content: "hello", attributes })).attributes;
    expect(Object.hasOwn(result, "__proto__")).toBe(true);
    expect(result).toEqual(attributes);
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
  });
  it("keeps the last value of a repeated attribute", () => {
    const result = parseMessage("]]>openui:content?__proto__=first&__proto__=last\nhello");
    expect(Object.hasOwn(result.attributes, "__proto__")).toBe(true);
    expect(result.attributes["__proto__"]).toBe("last");
  });
});
