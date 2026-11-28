import { it, expect } from "vitest";
import { equivalent, figures } from "../src/lib/ledger";
it("convierte por tasa histórica exacta y redondea una vez", () => {
  expect(equivalent(5000000n, "400")).toBe(12500n);
  expect(equivalent(1n, "2")).toBe(1n);
  expect(equivalent(500n, "")).toBeNull();
  expect(() => equivalent(1n, "0")).toThrow();
});
it("deriva caja y margen sin confundirlos; la reversión compensa al original", () => {
  const rows = [
    { kind: "PAYMENT", orderMinor: 65000n },
    { kind: "EXPENSE", orderMinor: 50000n },
  ];
  expect(figures(rows, 100000n)).toEqual({
    paid: 65000n,
    cost: 50000n,
    balance: 35000n,
    profit: 50000n,
    cash: 15000n,
  });
  expect(
    figures([...rows, { kind: "PAYMENT", orderMinor: -65000n }], 100000n)
      .balance,
  ).toBe(100000n);
  expect(figures(rows, 50000n).balance).toBe(-15000n);
});
