import { describe, it, expect } from "vitest";
import { minor, total, money, orderSchema } from "../src/lib/orders";
describe("Importes de venta", () => {
  it("no confunde pendiente con gratuito", () => {
    expect(minor("")).toBeNull();
    expect(minor("0")).toBe(0n);
    expect(
      total([
        { quantity: 1, unitPriceMinor: 0n },
        { quantity: 3, unitPriceMinor: null },
      ]),
    ).toBeNull();
  });
  it("suma varias líneas sin coma flotante", () => {
    expect(
      money(
        total([
          { quantity: 2, unitPriceMinor: minor("150,10") },
          { quantity: 1, unitPriceMinor: minor("350.01") },
        ]),
        "USD",
      ),
    ).toBe("650,21 USD");
  });
  it("admite solo datos imprescindibles", () => {
    const x = {
      key: crypto.randomUUID(),
      customerId: null,
      name: "Ana",
      phone: "",
      currency: "CUP",
      due: "",
      notes: "",
      items: [{ name: "Marco", quantity: 1, price: "" }],
    };
    expect(orderSchema.safeParse(x).success).toBe(true);
    for (const patch of [
      { name: " " },
      { currency: "ABC" },
      { due: "2026-02-31" },
      { items: [{ name: "A", quantity: 1, price: "-1" }] },
      { items: [] },
    ])
      expect(orderSchema.safeParse({ ...x, ...patch }).success).toBe(false);
  });
});
