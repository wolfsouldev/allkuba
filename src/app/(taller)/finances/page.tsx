import { WorkModal } from "@/components/work-modal";
import { DataTable } from "@/components/data-table";
import { Emit } from "../documents/buttons";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { today, money } from "@/lib/orders";
import { kinds } from "@/lib/ledger";
import { MovementForm, Undo } from "./form";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const [orders, rows, { order }] = await Promise.all([
    db.order.findMany({
      include: { customer: true },
      orderBy: { number: "desc" },
    }),
    db.financialTransaction.findMany({
      include: { correction: { select: { id: true } } },
      orderBy: [{ day: "desc" }, { id: "desc" }],
    }),
    searchParams,
  ]);
  let income = 0n,
    cost = 0n,
    pending = 0;
  for (const r of rows) {
    if (r.baseMinor === null) {
      pending++;
      continue;
    }
    if (r.kind === "EXPENSE") cost += r.baseMinor;
    else income += r.kind === "REFUND" ? -r.baseMinor : r.baseMinor;
  }
  return (
    <>
      <p className="eyebrow">FINANZAS / CAJA</p>
      <h1>Movimientos del taller</h1>
      <p className="sub">Todo el historial · Referencia USD</p>
      <div className="stats">
        {[
          ["Ingresos menos reembolsos", income],
          ["Gastos", cost],
          ["Flujo neto", income - cost],
        ].map(([k, n]) => (
          <article key={String(k)}>
            <small>{k}</small>
            <b>{money(n as bigint, "USD")}</b>
          </article>
        ))}
      </div>
      {pending > 0 && (
        <p>{pending} movimiento(s) sin conversión excluidos del resumen USD.</p>
      )}
      <WorkModal
        title="Registrar movimiento"
        primary
        defaultOpen={Boolean(order)}
      >
        <MovementForm
          orders={orders.map((o) => ({
            number: o.number,
            name: o.customer.name,
            currency: o.currency,
          }))}
          day={today()}
          selected={order || ""}
          categories={rows.map((r) => r.category).filter(Boolean)}
        />
      </WorkModal>
      <DataTable
        title="Historial de movimientos"
        fields={[
          { label: "Fecha", kind: "compact" },
          "Movimiento",
          "Detalle",
          { label: "Pedido", kind: "compact" },
          { label: "Moneda", kind: "compact" },
          { label: "Importe", align: "right", sort: false },
          { label: "Acciones", kind: "actions", sort: false, search: false },
        ]}
        actions={
          <a href="/api/exports/movimientos" download>
            Exportar a Excel
          </a>
        }
        rows={rows.map((r) => ({
          id: r.id,
          cells: [
            r.day,
            (r.reversalOf ? "Anulación · " : "") +
              kinds[r.kind as keyof typeof kinds],
            r.description || r.category || r.method,
            {
              value: r.orderNumber,
              view: r.orderNumber ? (
                <a href={"/orders/" + r.orderNumber}>#{r.orderNumber}</a>
              ) : (
                "—"
              ),
            },
            r.currency,
            {
              value: r.amountMinor,
              view: money(r.amountMinor, r.currency),
              search: money(r.amountMinor, r.currency),
            },
            {
              value: null,
              view:
                r.reversalOf || r.correction ? (
                  "—"
                ) : (
                  <div className="grid-row-actions">
                    {r.kind === "PAYMENT" && <Emit payment={r.id} />}
                    <Undo id={r.id} />
                  </div>
                ),
            },
          ],
        }))}
      />
    </>
  );
}
