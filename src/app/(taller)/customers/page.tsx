import { WorkModal } from "@/components/work-modal";
import { DataTable } from "@/components/data-table";
import { CustomerForm } from "./form";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, total, stateName } from "@/lib/orders";
import Link from "next/link";
export default async function Page() {
  await currentUser();
  const rows = await db.customer.findMany({
    orderBy: { name: "asc" },
    include: {
      orders: {
        orderBy: { number: "desc" },
        select: {
          number: true,
          status: true,
          due: true,
          currency: true,
          createdAt: true,
          items: { select: { name: true, quantity: true, unitPriceMinor: true } },
          movements: { select: { kind: true, orderMinor: true } },
        },
      },
    },
  });
  return (
    <>
      <p className="eyebrow">OPERACIONES / CONTACTOS</p>
      <h1>Clientes</h1>
      <p className="sub">El directorio se actualiza al registrar pedidos.</p>
      <DataTable
        title="Directorio de clientes"
        actions={<CustomerForm />}
        fields={[
          "Cliente",
          "Teléfono",
          "Dirección",
          "Notas",
          "Pedidos",
          { label: "Acciones", kind: "actions", sort: false, search: false },
        ]}
        rows={rows.map((c) => ({
          id: c.id,
          cells: [
            c.name,
            c.phone || null,
            c.address || null,
            c.notes || null,
            {
              value: c.orders.length,
              search: c.orders.map((o) => "#" + o.number).join(" "),
              view: c.orders.length ? (
                <WorkModal
                  title={"Pedidos de " + c.name}
                  label={c.orders.length + " pedidos"}
                >
                  <div className="modal-order-links">
                    {c.orders.map((o) => (
                      <Link key={o.number} href={"/orders/" + o.number}>
                        #{o.number}　
                      </Link>
                    ))}
                  </div>
                </WorkModal>
              ) : (
                "—"
              ),
            },
            { value: null, view: <CustomerForm c={c} /> },
          ],
        }))}
      />
    </>
  );
}
