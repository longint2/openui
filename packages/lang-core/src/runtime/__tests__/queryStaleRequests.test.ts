import { describe, expect, it, vi } from "vitest";
import { createQueryManager, type QueryNode } from "../queryManager";

const query: QueryNode = {
  statementId: "q",
  toolName: "lookup",
  args: {},
  deps: null,
  defaults: null,
  complete: true,
};

describe("evicted query requests", () => {
  it.each(["resolve", "reject"])(
    "ignores an evicted request's %s while a replacement is loading",
    async (outcome) => {
      let resolveOld!: (data: unknown) => void;
      let rejectOld!: (error: Error) => void;
      let resolveNew!: (data: unknown) => void;
      const old = new Promise((resolve, reject) => {
        resolveOld = resolve;
        rejectOld = reject;
      });
      const next = new Promise((resolve) => {
        resolveNew = resolve;
      });
      const manager = createQueryManager({
        callTool: vi.fn().mockReturnValueOnce(old).mockReturnValueOnce(next),
      });
      const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        manager.evaluateQueries([query]);
        manager.evaluateQueries([]);
        manager.evaluateQueries([query]);
        if (outcome === "resolve") resolveOld("old");
        else rejectOld(new Error("old failure"));
        await Promise.resolve();
        await Promise.resolve();
        expect(manager.isLoading("q")).toBe(true);
        expect(manager.getResult("q")).toBeNull();
        expect(manager.getSnapshot().__openui_errors).toEqual([]);
        expect(manager.getSnapshot().__openui_refetching).toEqual([]);
        resolveNew("new");
        await Promise.resolve();
        expect(manager.getResult("q")).toBe("new");
        expect(manager.isLoading("q")).toBe(false);
      } finally {
        manager.dispose();
        errorLog.mockRestore();
      }
    },
  );
});
