import { commissionFee, commissionOf } from "./commission";
/** Cálculos puros de Estadísticas: sin base de datos, para poder probarlos. */
const DAY = 86400000;
const ms = (d: string) => Date.parse(d + "T12:00:00Z");
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Período inmediatamente anterior y de la misma duración. */
export function previousRange(from: string, to: string) {
  const days = Math.round((ms(to) - ms(from)) / DAY) + 1;
  const prevTo = iso(ms(from) - DAY);
  return { from: iso(ms(prevTo) - (days - 1) * DAY), to: prevTo, days };
}

/** Variación porcentual; null si no hay base de comparación. */
export function change(now: bigint, before: bigint) {
  if (before === 0n) return null;
  return (
    Number(((now - before) * 10000n) / (before < 0n ? -before : before)) / 100
  );
}

export type Movement = {
  day: string;
  kind: string;
  amountMinor: bigint;
};
export function cashTotals(rows: Movement[]) {
  let income = 0n,
    expense = 0n;
  for (const r of rows) {
    const n = r.kind === "REFUND" ? -r.amountMinor : r.amountMinor;
    if (r.kind === "EXPENSE") expense += n;
    else income += n;
  }
  return { income, expense, flow: income - expense };
}

export type AnalyticsOrder = {
  number: number;
  createdDay: string;
  status: string;
  due: string | null;
  customer: string;
  items: {
    name: string;
    quantity: number;
    unitPriceMinor: bigint | null;
    unitCostMinor: bigint | null;
    commissionBps: number;
    commissionKind?: string;
    commissionMinor?: bigint;
    seller: string | null;
  }[];
  movements: { kind: string; orderMinor: bigint | null }[];
  deliveredDay: string | null;
};

const lineSale = (i: AnalyticsOrder["items"][number]) =>
  i.unitPriceMinor === null ? null : BigInt(i.quantity) * i.unitPriceMinor;
const orderTotal = (o: AnalyticsOrder) => {
  let t = 0n;
  for (const i of o.items) {
    const s = lineSale(i);
    if (s === null) return null;
    t += s;
  }
  return t;
};
const paid = (o: AnalyticsOrder) =>
  o.movements.reduce(
    (a, m) =>
      m.kind === "PAYMENT"
        ? a + (m.orderMinor ?? 0n)
        : m.kind === "REFUND"
          ? a - (m.orderMinor ?? 0n)
          : a,
    0n,
  );

const rank = (m: Map<string, bigint>, top = 6) =>
  [...m]
    .map(([label, n]) => ({ label, amount: Number(n) / 100 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, top);
const add = (m: Map<string, bigint>, k: string, n: bigint) =>
  m.set(k, (m.get(k) || 0n) + n);

/** Pedidos creados dentro del rango (excluye cancelados). */
export function orderStats(orders: AnalyticsOrder[], from: string, to: string) {
  const inRange = orders.filter(
    (o) =>
      o.status !== "CANCELLED" && o.createdDay >= from && o.createdDay <= to,
  );
  const status = new Map<string, number>(),
    products = new Map<string, bigint>(),
    customers = new Map<string, bigint>(),
    sellers = new Map<string, bigint>(),
    commissionBySeller = new Map<string, bigint>();
  let sales = 0n,
    valued = 0,
    knownSale = 0n,
    knownCost = 0n,
    knownCommission = 0n,
    delivered = 0,
    onTime = 0;
  for (const o of inRange) {
    status.set(o.status, (status.get(o.status) || 0) + 1);
    const t = orderTotal(o);
    if (t !== null) {
      sales += t;
      valued++;
      add(customers, o.customer, t);
    }
    for (const i of o.items) {
      const s = lineSale(i);
      if (s === null) continue;
      add(products, i.name, s);
      add(sellers, i.seller ?? "Sin vendedor", s);
      const fee =
        commissionFee(
          commissionOf({
            commissionKind: i.commissionKind ?? "PERCENT",
            commissionBps: i.commissionBps,
            commissionMinor: i.commissionMinor ?? 0n,
          }),
          s,
          i.quantity,
        ) ?? 0n;
      if (i.seller) add(commissionBySeller, i.seller, fee);
      if (i.unitCostMinor !== null) {
        knownSale += s;
        knownCost += BigInt(i.quantity) * i.unitCostMinor;
        knownCommission += fee;
      }
    }
    if (o.status === "DELIVERED" && o.due && o.deliveredDay) {
      delivered++;
      if (o.deliveredDay <= o.due) onTime++;
    }
  }
  const profit = knownSale - knownCost - knownCommission;
  return {
    count: inRange.length,
    valued,
    sales,
    average: valued ? sales / BigInt(valued) : null,
    status: [...status].map(([key, count]) => ({ key, count })),
    products: rank(products),
    customers: rank(customers),
    sellers: rank(sellers),
    commissions:
      Number([...commissionBySeller.values()].reduce((a, b) => a + b, 0n)) /
      100,
    estimated: knownSale
      ? {
          sale: knownSale,
          profit,
          margin: Number((profit * 10000n) / knownSale) / 100,
        }
      : null,
    onTime: delivered
      ? { delivered, onTime, rate: Math.round((onTime / delivered) * 100) }
      : null,
  };
}

/** Saldo pendiente actual agrupado por antigüedad del pedido. */
export function receivableAging(orders: AnalyticsOrder[], today: string) {
  const buckets = [
    { label: "0–30 días", max: 30, amount: 0n, count: 0 },
    { label: "31–60 días", max: 60, amount: 0n, count: 0 },
    { label: "61–90 días", max: 90, amount: 0n, count: 0 },
    { label: "Más de 90", max: Infinity, amount: 0n, count: 0 },
  ];
  let total = 0n;
  for (const o of orders) {
    if (o.status === "CANCELLED") continue;
    const t = orderTotal(o);
    if (t === null) continue;
    const balance = t - paid(o);
    if (balance <= 0n) continue;
    const age = Math.max(0, Math.round((ms(today) - ms(o.createdDay)) / DAY));
    const b = buckets.find((x) => age <= x.max)!;
    b.amount += balance;
    b.count++;
    total += balance;
  }
  return {
    total,
    buckets: buckets.map((b) => ({
      label: b.label,
      amount: Number(b.amount) / 100,
      count: b.count,
    })),
  };
}

/** Acumula el flujo de caja sobre las series ya agrupadas. */
export function withRunningCash<T extends { income: number; expense: number }>(
  points: T[],
) {
  let acc = 0;
  return points.map((p) => ({
    ...p,
    cash: Math.round((acc += p.income - p.expense) * 100) / 100,
  }));
}
