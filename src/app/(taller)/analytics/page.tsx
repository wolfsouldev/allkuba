import { AnalyticsCharts } from "@/components/analytics-charts";
import { FormSelect } from "@/components/form-select";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import Link from "next/link";
import { currencies, total, money, today, stateName } from "@/lib/orders";
import { figures } from "@/lib/ledger";
import {
  cashTotals,
  change,
  orderStats,
  previousRange,
  receivableAging,
  withRunningCash,
  type AnalyticsOrder,
} from "@/lib/analytics";
import { z } from "zod";
type Kpi = {
  label: string;
  v: string;
  d?: number | null;
  good?: "up" | "down";
  hint?: string;
};
function Kpis({
  title,
  sub,
  items,
}: {
  title: string;
  sub: string;
  items: Kpi[];
}) {
  return (
    <section className="kpi-block">
      <header>
        <h2>{title}</h2>
        <small>{sub}</small>
      </header>
      <div className="stats">
        {items.map((x) => {
          const up = (x.d ?? 0) > 0,
            ok = x.d == null || x.d === 0 ? null : (x.good === "down") !== up;
          return (
            <article key={x.label}>
              <small>{x.label}</small>
              <b>{x.v}</b>
              {x.d !== undefined && (
                <span
                  className="delta"
                  data-tone={ok === null ? "flat" : ok ? "good" : "bad"}
                >
                  {x.d === null
                    ? "Sin base de comparación"
                    : `${up ? "▲" : x.d < 0 ? "▼" : "■"} ${Math.abs(x.d).toLocaleString("es")} %`}
                </span>
              )}
              {x.hint && (
                <span className="delta" data-tone="flat">
                  {x.hint}
                </span>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; cur?: string }>;
}) {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const q = await searchParams,
    to = q.to || today(),
    from =
      q.from ||
      new Date(Date.parse(today() + "T12:00:00Z") - 89 * 86400000)
        .toISOString()
        .slice(0, 10),
    cur = currencies.find((c) => c === q.cur) || "USD",
    valid =
      z.iso.date().safeParse(from).success &&
      z.iso.date().safeParse(to).success &&
      from <= to &&
      Date.parse(to) - Date.parse(from) <= 3660 * 86400000;
  const prev = previousRange(from, to);
  const [records, previous, orders] = await Promise.all([
    valid
      ? db.financialTransaction.findMany({
          where: { currency: cur, day: { gte: from, lte: to } },
          orderBy: { day: "asc" },
        })
      : [],
    valid
      ? db.financialTransaction.findMany({
          where: { currency: cur, day: { gte: prev.from, lte: prev.to } },
          select: { day: true, kind: true, amountMinor: true },
        })
      : [],
    db.order.findMany({
      where: { status: { not: "CANCELLED" } },
      include: {
        items: { include: { seller: true } },
        movements: true,
        customer: true,
        history: {
          where: { status: "DELIVERED" },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);
  const dayOf = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Havana",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  const curOrders: AnalyticsOrder[] = orders
    .filter((o) => o.currency === cur)
    .map((o) => ({
      number: o.number,
      createdDay: dayOf(o.createdAt),
      status: o.status,
      due: o.due,
      customer: o.customer.name,
      items: o.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        unitCostMinor: i.unitCostMinor,
        commissionBps: i.commissionBps,
        commissionKind: i.commissionKind,
        commissionMinor: i.commissionMinor,
        seller: i.seller?.name ?? null,
      })),
      movements: o.movements,
      deliveredDay: o.history[0] ? dayOf(o.history[0].createdAt) : null,
    }));
  const os = valid ? orderStats(curOrders, from, to) : null;
  const aging = receivableAging(curOrders, today());
  const buckets = new Map<string, { income: bigint; expense: bigint }>(),
    cats = new Map<string, bigint>(),
    methods = new Map<string, bigint>();
  const daily = Date.parse(to) - Date.parse(from) < 45 * 86400000;
  let income = 0n,
    expense = 0n;
  if (valid && records.length) {
    const d = new Date(from + "T12:00:00Z");
    if (!daily) d.setUTCDate(1);
    while (d.toISOString().slice(0, 10) <= to) {
      buckets.set(d.toISOString().slice(0, daily ? 10 : 7), {
        income: 0n,
        expense: 0n,
      });
      if (daily) d.setUTCDate(d.getUTCDate() + 1);
      else d.setUTCMonth(d.getUTCMonth() + 1);
    }
  }
  for (const r of records) {
    const bucket = buckets.get(r.day.slice(0, daily ? 10 : 7))!;
    const n = r.kind === "REFUND" ? -r.amountMinor : r.amountMinor;
    if (r.kind === "EXPENSE") {
      expense += n;
      bucket.expense += n;
      cats.set(r.category, (cats.get(r.category) || 0n) + n);
    } else {
      income += n;
      bucket.income += n;
      methods.set(r.method, (methods.get(r.method) || 0n) + n);
    }
  }
  const slices = (map: Map<string, bigint>) =>
    [...map]
      .map(([label, n]) => ({ label, amount: Number(n) / 100 }))
      .sort((a, b) => b.amount - a.amount);
  const demo = await db.order.count({
    where: { requestKey: { startsWith: "allkuba-demo-v1:" } },
  });
  const alerts = orders.flatMap((o) => {
    const t = total(o.items),
      f = figures(o.movements, t),
      messages = [];
    if (o.status !== "DELIVERED" && o.due && o.due < today())
      messages.push("Entrega retrasada");
    if (o.status === "DELIVERED" && f.balance !== null && f.balance > 0n)
      messages.push("Entregado · pendiente " + money(f.balance, o.currency));
    if (f.profit !== null && f.profit < 0n)
      messages.push("Costes superiores al precio");
    if (o.status === "DELIVERED" && f.cost === 0n)
      messages.push("Sin costes netos registrados");
    return messages.map((text) => ({
      number: o.number,
      name: o.customer.name,
      text,
    }));
  });
  const now = cashTotals(records),
    before = cashTotals(previous);
  const pct = (n: number | null) =>
    n === null ? null : `${n > 0 ? "+" : ""}${n.toLocaleString("es")} %`;
  const topCat = slices(cats)[0],
    insights: string[] = [];
  if (valid && os) {
    const di = pct(change(now.income, before.income));
    if (di)
      insights.push(
        `Los ingresos ${now.income >= before.income ? "subieron" : "bajaron"} ${di.replace(/[+−-]/, "")} frente al período anterior.`,
      );
    if (topCat && expense > 0n)
      insights.push(
        `${topCat.label} es el mayor gasto: ${Math.round((topCat.amount * 10000) / Number(expense))} % del total.`,
      );
    if (os.estimated && os.estimated.margin < 15)
      insights.push(
        `El margen estimado es bajo (${os.estimated.margin} %). Revisa precios o costes unitarios.`,
      );
    if (os.onTime && os.onTime.rate < 80)
      insights.push(
        `Solo ${os.onTime.rate} % de las entregas fue a tiempo; conviene ajustar las fechas prometidas.`,
      );
    const old = aging.buckets[3];
    if (old.amount > 0)
      insights.push(
        `Hay ${old.count} pedido(s) con más de 90 días de deuda: ${money(BigInt(Math.round(old.amount * 100)), cur)}.`,
      );
    if (os.count - os.valued > 0)
      insights.push(
        `${os.count - os.valued} pedido(s) siguen sin valorar y no suman a las ventas.`,
      );
  }
  return (
    <>
      <p className="eyebrow">FINANZAS / ANÁLISIS</p>
      <h1>Estadísticas del taller</h1>
      <p className="sub">
        Compara los flujos por moneda original, sin mezclar divisas.
      </p>
      <div className="range-links">
        {[7, 30, 90, 180].map((days) => {
          const end = today(),
            start = new Date(
              Date.parse(end + "T12:00:00Z") - (days - 1) * 86400000,
            )
              .toISOString()
              .slice(0, 10);
          return (
            <Link
              key={days}
              aria-current={start === from && end === to ? "true" : undefined}
              href={
                "/analytics?" +
                new URLSearchParams({ from: start, to: end, cur })
              }
            >
              Últimos {days} días
            </Link>
          );
        })}
      </div>
      <form className="filters" key={from + to + cur}>
        <label>
          Desde
          <input name="from" type="date" defaultValue={from} />
        </label>
        <label>
          Hasta
          <input name="to" type="date" defaultValue={to} />
        </label>
        <label>
          Moneda
          <FormSelect name="cur" defaultValue={cur}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormSelect>
        </label>
        <button>Aplicar</button>
      </form>
      {demo > 0 && (
        <small className="demo-note">
          Esta base incluye pedidos y movimientos de demostración.
        </small>
      )}
      {!valid || !os ? (
        <p>Elige fechas válidas y un período de hasta diez años.</p>
      ) : (
        <>
          <Kpis
            title={`Caja · ${cur}`}
            sub={`frente a ${prev.from} – ${prev.to}`}
            items={[
              {
                label: "Ingresos netos",
                v: money(now.income, cur),
                d: change(now.income, before.income),
                good: "up",
              },
              {
                label: "Gastos netos",
                v: money(now.expense, cur),
                d: change(now.expense, before.expense),
                good: "down",
              },
              {
                label: "Flujo de caja",
                v: money(now.flow, cur),
                d: change(now.flow, before.flow),
                good: "up",
              },
              { label: "Movimientos", v: String(records.length) },
            ]}
          />
          <Kpis
            title="Pedidos y rentabilidad"
            sub="Pedidos creados en el período"
            items={[
              { label: "Pedidos creados", v: String(os.count) },
              { label: "Ventas valoradas", v: money(os.sales, cur) },
              {
                label: "Ticket medio",
                v: os.average === null ? "—" : money(os.average, cur),
              },
              {
                label: "Margen estimado",
                v: os.estimated ? `${os.estimated.margin} %` : "—",
                hint: os.estimated
                  ? `Ganancia ${money(os.estimated.profit, cur)}`
                  : "Faltan costes unitarios",
              },
              {
                label: "Por cobrar ahora",
                v: money(aging.total, cur),
                hint: "Saldo de todos los pedidos activos",
              },
              {
                label: "Entregas a tiempo",
                v: os.onTime ? `${os.onTime.rate} %` : "—",
                hint: os.onTime
                  ? `${os.onTime.onTime} de ${os.onTime.delivered} entregados`
                  : "Sin entregas con fecha",
              },
              {
                label: "Comisiones",
                v: money(BigInt(Math.round(os.commissions * 100)), cur),
                hint: "Sobre partidas del período",
              },
              {
                label: "Cobrado del período",
                v:
                  now.income > 0n && os.sales > 0n
                    ? `${Math.round(Number((now.income * 100n) / os.sales))} %`
                    : "—",
                hint: "Ingresos frente a ventas",
              },
            ]}
          />
          {insights.length > 0 && (
            <section className="paper edit insights">
              <h2>Lo que dicen los datos</h2>
              <ul>
                {insights.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          )}
          <AnalyticsCharts
            cur={cur}
            trend={withRunningCash(
              [...buckets].map(([label, v]) => ({
                label,
                income: Number(v.income) / 100,
                expense: Number(v.expense) / 100,
              })),
            )}
            sets={[
              {
                index: "02 / PEDIDOS",
                title: "Pedidos por estado",
                note: "Creados en el período · estado actual",
                color: "#3368de",
                data: os.status.map((x) => ({
                  label: stateName(x.key),
                  amount: x.count,
                })),
              },
              {
                index: "03 / COBRANZA",
                title: "Antigüedad de lo que se debe",
                note: `Saldo pendiente actual · ${cur}`,
                color: "#c27641",
                data: aging.buckets.filter((b) => b.amount > 0),
              },
              {
                index: "04 / VENDEDORES",
                title: "Ventas por vendedor",
                note: `Partidas valoradas · ${cur}`,
                color: "#397b86",
                data: os.sellers,
              },
              {
                index: "05 / PRODUCTOS",
                title: "Trabajos que más venden",
                note: `Por importe · ${cur}`,
                color: "#3368de",
                data: os.products,
              },
              {
                index: "06 / CLIENTES",
                title: "Mejores clientes",
                note: `Por importe de pedidos · ${cur}`,
                color: "#2f8f5b",
                data: os.customers,
              },
              {
                index: "07 / COMPRAS",
                title: "Gasto por categoría",
                note: `Importe neto · ${cur}`,
                color: "#c27641",
                data: slices(cats),
              },
              {
                index: "08 / COBROS",
                title: "Ingresos por forma de pago",
                note: `Importe neto · ${cur}`,
                color: "#397b86",
                data: slices(methods),
              },
            ]}
          />
        </>
      )}
      <section className="paper edit">
        <h2>Trabajos que requieren atención</h2>
        <small>Situación actual, independiente del período financiero.</small>
        {alerts.length ? (
          alerts.map((a) => (
            <Link
              className="row"
              key={a.number + a.text}
              href={"/orders/" + a.number}
            >
              <b>
                #{a.number} · {a.name}
              </b>
              {a.text}
            </Link>
          ))
        ) : (
          <p>No hay avisos con los datos registrados.</p>
        )}
      </section>
    </>
  );
}
