import { commissionFee, commissionLabel, commissionOf } from "@/lib/commission";
import { DataTable } from "@/components/data-table";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import Link from "next/link";
import { money } from "@/lib/orders";
import { FormSelect } from "@/components/form-select";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string; seller?: string; state?: string }>;
}) {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const q = await searchParams,
    c = ["USD", "EUR", "MLC", "CUP"].find((c) => c === q.currency) || "USD";
  const [lines, sellers] = await Promise.all([
    db.orderItem.findMany({
      where: {
        order: {
          currency: c,
          status: { not: "CANCELLED" },
          ...(q.state === "issued"
            ? { documents: { some: { kind: "FAC" } } }
            : q.state === "pending"
              ? { documents: { none: { kind: "FAC" } } }
              : {}),
        },
        ...(q.seller && /^\d+$/.test(q.seller)
          ? { sellerId: Number(q.seller) }
          : {}),
      },
      include: {
        seller: true,
        order: {
          include: { customer: true, documents: { where: { kind: "FAC" } } },
        },
      },
      orderBy: { orderNumber: "desc" },
    }),
    db.seller.findMany({ orderBy: { name: "asc" } }),
  ]);
  let revenue = 0n,
    fees = 0n,
    profit = 0n,
    valued = 0,
    complete = 0;
  for (const i of lines) {
    if (i.unitPriceMinor === null) continue;
    valued++;
    const sale = i.unitPriceMinor * BigInt(i.quantity),
      fee = commissionFee(commissionOf(i), sale, i.quantity) ?? 0n;
    revenue += sale;
    fees += fee;
    if (i.unitCostMinor !== null) {
      complete++;
      profit += sale - i.unitCostMinor * BigInt(i.quantity) - fee;
    }
  }
  return (
    <>
      <p className="eyebrow">COMERCIAL / REGISTRO</p>
      <h1>Ventas del taller</h1>
      <p className="sub">
        Venta, coste previsto y comisión por partida. La ganancia estimada no
        representa dinero cobrado.
      </p>
      <form className="filters">
        <label>
          Moneda
          <FormSelect name="currency" defaultValue={c}>
            {["USD", "CUP", "EUR", "MLC"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </FormSelect>
        </label>
        <label>
          Vendedor
          <FormSelect name="seller" defaultValue={q.seller || ""}>
            <option value="">Todos</option>
            {sellers.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </FormSelect>
        </label>
        <label>
          Facturación
          <FormSelect name="state" defaultValue={q.state || ""}>
            <option value="">Todas</option>
            <option value="issued">Facturadas</option>
            <option value="pending">Sin facturar</option>
          </FormSelect>
        </label>
        <button>Filtrar</button>
      </form>
      <section className="stats">
        {[
          {
            label: "Venta valorada",
            v: money(revenue, c),
            note: valued + " partidas con precio",
          },
          {
            label: "Comisión calculada",
            v: money(fees, c),
            note: "No implica pago al vendedor",
          },
          {
            label: "Ganancia estimada",
            v: complete ? money(profit, c) : "Coste pendiente",
            note:
              complete + " de " + lines.length + " partidas con coste y precio",
          },
        ].map((k) => (
          <article key={k.label}>
            <small>{k.label}</small>
            <b>{k.v}</b>
            <small>{k.note}</small>
          </article>
        ))}
      </section>
      <DataTable
        title={`Partidas de venta · ${c}`}
        fields={[
          "Pedido / cliente",
          "Trabajo · ancho × alto",
          { label: "Uds.", align: "right" },
          { label: "Venta", align: "right" },
          { label: "Coste", align: "right" },
          "Vendedor",
          { label: "Comisión", align: "right" },
          { label: "Ganancia", align: "right" },
          { label: "Factura", kind: "compact" },
        ]}
        empty="No hay ventas con estos filtros."
        rows={lines.map((i) => {
          const qty = BigInt(i.quantity),
            sale = i.unitPriceMinor === null ? null : i.unitPriceMinor * qty,
            cost = i.unitCostMinor === null ? null : i.unitCostMinor * qty,
            fee = commissionFee(commissionOf(i), sale, i.quantity),
            profit =
              sale === null || cost === null || fee === null
                ? null
                : sale - cost - fee,
            doc = i.order.documents[0];
          return {
            id: i.id,
            cells: [
              {
                value: i.orderNumber,
                search: i.order.customer.name + " #" + i.orderNumber,
                view: (
                  <Link href={"/orders/" + i.orderNumber}>
                    #{i.orderNumber} · {i.order.customer.name}
                  </Link>
                ),
              },
              {
                value: i.name,
                search: `${i.widthMm ?? "—"} × ${i.heightMm ?? "—"}`,
                view: (
                  <>
                    {i.name}
                    <small>
                      {i.widthMm ?? "—"} × {i.heightMm ?? "—"} mm
                    </small>
                  </>
                ),
              },
              i.quantity,
              { value: sale, view: money(sale, c) },
              { value: cost, view: money(cost, c) },
              i.seller?.name || "Directa",
              {
                value: fee,
                view: (
                  <>
                    {money(fee, c)}
                    <small>{commissionLabel(commissionOf(i), c)}</small>
                  </>
                ),
              },
              { value: profit, view: money(profit, c) },
              {
                value: doc?.code ?? "Sin emitir",
                view: doc ? (
                  <a href={"/api/documents/" + doc.id}>{doc.code}</a>
                ) : (
                  <Link href={"/orders/" + i.orderNumber}>Sin emitir</Link>
                ),
              },
            ],
          };
        })}
      />
    </>
  );
}
