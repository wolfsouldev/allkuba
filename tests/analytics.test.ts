import { describe, expect, it } from "vitest";
import {
  cashTotals,
  change,
  orderStats,
  previousRange,
  receivableAging,
  withRunningCash,
  type AnalyticsOrder,
} from "../src/lib/analytics";

const order = (o: Partial<AnalyticsOrder>): AnalyticsOrder => ({
  number: 1,
  createdDay: "2026-11-10",
  status: "PENDING",
  due: null,
  customer: "Ana",
  items: [
    {
      name: "Ventana",
      quantity: 2,
      unitPriceMinor: 10000n,
      unitCostMinor: 6000n,
      commissionBps: 500,
      seller: "Luis",
    },
  ],
  movements: [],
  deliveredDay: null,
  ...o,
});

describe("analytics", () => {
  it("builds the previous period of equal length", () => {
    expect(previousRange("2026-11-01", "2026-11-10")).toEqual({
      from: "2026-10-22",
      to: "2026-10-31",
      days: 10,
    });
  });
  it("computes percentage change", () => {
    expect(change(12000n, 10000n)).toBe(20);
    expect(change(5000n, 10000n)).toBe(-50);
    expect(change(100n, 0n)).toBeNull();
  });
  it("nets refunds and splits income from expense", () => {
    const t = cashTotals([
      { day: "d", kind: "PAYMENT", amountMinor: 10000n },
      { day: "d", kind: "REFUND", amountMinor: 1000n },
      { day: "d", kind: "EXPENSE", amountMinor: 4000n },
    ]);
    expect(t).toEqual({ income: 9000n, expense: 4000n, flow: 5000n });
  });
  it("summarises orders, estimated margin and on-time delivery", () => {
    const s = orderStats(
      [
        order({
          status: "DELIVERED",
          due: "2026-11-12",
          deliveredDay: "2026-11-11",
        }),
        order({
          number: 2,
          status: "DELIVERED",
          due: "2026-11-12",
          deliveredDay: "2026-11-14",
        }),
        order({ number: 3, status: "CANCELLED" }),
        order({ number: 4, createdDay: "2026-09-01" }),
      ],
      "2026-11-01",
      "2026-11-30",
    );
    expect(s.count).toBe(2);
    expect(s.sales).toBe(40000n);
    expect(s.average).toBe(20000n);
    // venta 400 − coste 240 − comisión 20 = 140
    expect(s.estimated?.margin).toBe(35);
    expect(s.onTime).toEqual({ delivered: 2, onTime: 1, rate: 50 });
    expect(s.sellers[0]).toEqual({ label: "Luis", amount: 400 });
    expect(s.commissions).toBe(20);
  });
  it("ages open balances", () => {
    const a = receivableAging(
      [
        order({
          createdDay: "2026-11-20",
          movements: [{ kind: "PAYMENT", orderMinor: 5000n }],
        }),
        order({ number: 2, createdDay: "2026-07-01" }),
        order({
          number: 3,
          createdDay: "2026-11-01",
          movements: [{ kind: "PAYMENT", orderMinor: 20000n }],
        }),
      ],
      "2026-11-27",
    );
    expect(a.total).toBe(35000n);
    expect(a.buckets[0].amount).toBe(150);
    expect(a.buckets[3].amount).toBe(200);
  });
  it("accumulates cash", () => {
    expect(
      withRunningCash([
        { income: 10, expense: 4 },
        { income: 0, expense: 6 },
      ]).map((p) => p.cash),
    ).toEqual([6, 0]);
  });
});
