import { describe, expect, it } from "vitest";
import { decideHandleRestoreAction } from "../../src/fileStore/restorePermission";

describe("decideHandleRestoreAction", () => {
  it("opens immediately when permission already granted", () => {
    expect(decideHandleRestoreAction("granted")).toBe("ready");
  });

  it("keeps the handle and waits for a click when permission is prompt", () => {
    expect(decideHandleRestoreAction("prompt")).toBe("needs-gesture");
  });

  it("forgets the handle when permission is denied", () => {
    expect(decideHandleRestoreAction("denied")).toBe("forget");
  });

  it("treats missing permission API as ready (same as open/save path)", () => {
    expect(decideHandleRestoreAction("unknown")).toBe("ready");
  });
});
