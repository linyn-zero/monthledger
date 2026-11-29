import { describe, expect, it } from "vitest";
import { WebService } from "../../src/adapter/webService";
import { yuanToCents } from "../../src/domain/money";

describe("WebService.saveSetupFields", () => {
  it("updates start month, opening cash, and opening debt with undo", () => {
    const svc = new WebService();
    svc.setup({
      startMonth: "2026-09",
      openingCashCents: yuanToCents(4300),
      openingDebtCents: 0,
      largeThresholdCents: yuanToCents(500)
    });

    svc.saveSetupFields({
      startMonth: "2026-10",
      openingCashCents: yuanToCents(5000),
      openingDebtCents: 0
    });

    const meta = svc.getMeta();
    expect(meta.startMonth).toBe("2026-10");
    expect(meta.openingCashCents).toBe(yuanToCents(5000));
    expect(meta.openingDebtCents).toBe(0);

    expect(svc.undo()).toBe(true);
    const reverted = svc.getMeta();
    expect(reverted.startMonth).toBe("2026-09");
    expect(reverted.openingCashCents).toBe(yuanToCents(4300));
  });

  it("rejects invalid start month", () => {
    const svc = new WebService();
    svc.setup({
      startMonth: "2026-09",
      openingCashCents: yuanToCents(100),
      openingDebtCents: 0
    });
    expect(() =>
      svc.saveSetupFields({
        startMonth: "2026/09",
        openingCashCents: yuanToCents(100),
        openingDebtCents: 0
      })
    ).toThrow(/起始月/);
  });
});
