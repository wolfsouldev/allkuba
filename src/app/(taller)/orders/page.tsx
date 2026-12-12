import { DataTable } from "@/components/data-table";
import { FormSelect } from "@/components/form-select";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { states, stateName, money, total, today, currencies } from "@/lib/orders";
import { SellerExport } from "@/components/seller-export";

import Link from "next/link";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const u = await currentUser();
  const { q = "", status = "" } = await searchParams;
  const rows = await db.order.findMany({
    where: {
      ...(Object.hasOwn(states, status) ? { status } : {}),
      OR: [
        { customer: { name: { contains: q } } },
        { items: { some: { name: { contains: q } } } },
      ],
    },
    include: { customer: true, items: true },
    orderBy: { number: "desc" },
  });
  return (
    <>
      <p className="eyebrow">OPERACIONES / PEDIDOS</p>
      <h1>Pedidos del taller</h1>
      <p className="sub">
        Busca un cliente o un trabajo y consulta sus detalles.
      </p>
      <form className="filters">
        <input
          aria-label="Buscar pedido"
          name="q"
          placeholder="Cliente o trabajo"
          defaultValue={q}
        />
        <FormSelect aria-label="Estado" name="status" defaultValue={status}>
          <option value="">Todos los estados</option>
          {Object.entries(states).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </FormSelect>
        <button>Buscar</button>
      </form>
      <DataTable
        title="Registro de pedidos"
        fields={[
          { label: "N.º", kind: "compact" },
          "Cliente",
          "Trabajos",
          "Estado",
          { label: "Entrega prevista", kind: "compact" },
          { label: "Moneda", kind: "compact" },
          { label: "Importe", align: "right", sort: false },
        ]}
        rows={rows.map((o) => {
          const sum = total(o.items);
          return {
            id: o.number,
            cells: [
              {
                value: o.number,
                view: <Link href={"/orders/" + o.number}>#{o.number}</Link>,
              },
              o.customer.name,
              o.items.map((i) => i.name).join(" · "),
              {
                value: stateName(o.status),
                view: (
                  <span className={"badge " + o.status}>
                    {stateName(o.status)}
                  </span>
                ),
              },
              o.due,
              o.currency,
              {
                value: sum,
                view: money(sum, o.currency),
                search: money(sum, o.currency),
              },
            ],
          };
        })}
        actions={
          <>
            {u.role === "ADMIN" && (
              <>
                <SellerExport
                  from={today().slice(0, 8) + "01"}
                  to={today()}
                  currencies={[...currencies]}
                />
                <a href="/api/exports/pedidos" download>
                  Exportar a Excel
                </a>
              </>
            )}
            <Link href="/orders/board">Ver calendario →</Link>
          </>
        }
      />
    </>
  );
}
