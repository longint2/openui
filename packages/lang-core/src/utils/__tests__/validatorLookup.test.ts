import { describe, expect, it, vi } from "vitest";
import { validate } from "../validation";

describe("validation rule lookup", () => {
  it.each(["toString", "constructor", "hasOwnProperty", "__proto__"])(
    "treats the inherited name %s as an unknown rule",
    (type) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        expect(validate("value", [{ type }])).toBeUndefined();
        expect(validate("value", [{ type }], {})).toBeUndefined();
        expect(warn).toHaveBeenCalledTimes(2);
      } finally {
        warn.mockRestore();
      }
    },
  );

  it("allows an explicitly defined custom rule with a prototype-like name", () => {
    const validator = vi.fn().mockReturnValue("custom failure");
    expect(validate("value", [{ type: "toString" }], { toString: validator })).toBe(
      "custom failure",
    );
    expect(validator).toHaveBeenCalledWith("value", undefined);
  });

  it("keeps custom overrides and ordinary built-in validation", () => {
    expect(validate("", [{ type: "required" }], {})).toBe("This field is required");
    expect(validate("", [{ type: "required" }], { required: () => "override" })).toBe("override");
  });
});
