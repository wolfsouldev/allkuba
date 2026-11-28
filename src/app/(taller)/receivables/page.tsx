import { DataTable } from "@/components/data-table";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { money, total } from "@/lib/orders";
import { figures } from "@/lib/ledger";
import Link from "next/link";
export default async function Page() {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const rows = await db.order.findMany({
    include: { items: true, customer: true, movements: true },
  });
  return (
    <>
      <p className="eyebrow">FINANZAS / SALDOS</p>
      <h1>Cuentas por cobrar</h1>
      <p className="sub">
        Saldo por pedido en su propia moneda. Los saldos a favor se muestran por
        separado.
      </p>
      <DataTable
        title="Saldos por pedido"
        fields={[
          { label: "Pedido", kind: "compact" },
          "Cliente",
          { label: "Moneda", kind: "compact" },
          "Situación",
          { label: "Saldo", align: "right", sort: false },
        ]}
        rows={rows.map((o) => {
          const f = figures(o.movements, total(o.items)),
            b = o.status === "CANCELLED" ? -f.paid : f.balance;
          return {
            id: o.number,
            cells: [
              {
                value: o.number,
                view: <Link href={"/orders/" + o.number}>#{o.number}</Link>,
              },
              o.customer.name,
              o.currency,
              b === null
                ? "Por valorar"
                : b === 0n
                  ? "Sin deuda"
                  : b < 0n
                    ? "A favor"
                    : "Pendiente",
              {
                value: b,
                view: b === null ? "—" : money(b < 0n ? -b : b, o.currency),
              },
            ],
          };
        })}
      />
    </>
  );
}
