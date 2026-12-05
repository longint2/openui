import { describe, expect, it, vi } from "vitest";
import { createQueryManager } from "../queryManager";

describe("pending mutation replacement", () => {
  it.each(["resolve", "reject"])("ignores an old tool's %s after replacement", async (outcome) => {
    let resolve!: (value: unknown) => void;
    let reject!: (error: Error) => void;
    const pending = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    const callTool = vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce("new result");
    const manager = createQueryManager({ callTool });
    manager.registerMutations([{ statementId: "save", toolName: "old_save" }]);
    const oldRequest = manager.fireMutation("save", {});
    manager.registerMutations([{ statementId: "save", toolName: "new_save" }]);
    expect(await manager.fireMutation("save", {})).toBe(true);
    if (outcome === "resolve") resolve("old result");
    else reject(new Error("old failure"));

    expect(await oldRequest).toBe(false);
    expect(manager.getMutationResult("save")).toEqual({ status: "success", data: "new result" });
    expect(manager.getSnapshot().__openui_errors).toEqual([]);
    manager.dispose();
  });

  it("does not refresh queries after a removed mutation completes", async () => {
    let resolve!: (value: unknown) => void;
    const callTool = vi.fn().mockImplementation((name: string) =>
      name === "save"
        ? new Promise((res) => {
            resolve = res;
          })
        : Promise.resolve("data"),
    );
    const manager = createQueryManager({ callTool });
    manager.evaluateQueries([
      {
        statementId: "data",
        toolName: "load",
        args: {},
        defaults: null,
        deps: null,
        complete: true,
      },
    ]);
    await Promise.resolve();
    manager.registerMutations([{ statementId: "save", toolName: "save" }]);
    const request = manager.fireMutation("save", {}, ["data"]);
    manager.registerMutations([]);
    resolve("saved");
    expect(await request).toBe(false);
    expect(callTool).toHaveBeenCalledTimes(2);
    expect(manager.getMutationResult("save")).toBeNull();
    manager.dispose();
  });
});
