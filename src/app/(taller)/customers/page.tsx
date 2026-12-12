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
                  wide
                  title={"Pedidos de " + c.name}
                  label={c.orders.length + " pedidos"}
                >
                  <ul className="customer-orders">
                    {c.orders.map((o) => {
                      const sum = total(o.items);
                      const paid = o.movements.reduce(
                        (a, m) =>
                          m.orderMinor === null
                            ? a
                            : m.kind === "REFUND"
                              ? a - m.orderMinor
                              : m.kind === "PAYMENT"
                                ? a + m.orderMinor
                                : a,
                        0n,
                      );
                      return (
                        <li key={o.number}>
                          <div className="co-head">
                            <Link href={"/orders/" + o.number}>
                              Pedido #{o.number}
                            </Link>
                            <span className={"badge " + o.status}>
                              {stateName(o.status)}
                            </span>
                          </div>
                          <p className="co-items">
                            {o.items
                              .slice(0, 4)
                              .map((i) => i.quantity + " × " + i.name)
                              .join(" · ")}
                            {o.items.length > 4 &&
                              " · +" + (o.items.length - 4) + " más"}
                          </p>
                          <dl className="co-figures">
                            <div>
                              <dt>Creado</dt>
                              <dd>
                                {o.createdAt.toISOString().slice(0, 10)}
                              </dd>
                            </div>
                            <div>
                              <dt>Entrega</dt>
                              <dd>{o.due ?? "Sin fecha"}</dd>
                            </div>
                            <div>
                              <dt>Total</dt>
                              <dd>{money(sum, o.currency)}</dd>
                            </div>
                            <div>
                              <dt>Cobrado</dt>
                              <dd>{money(paid, o.currency)}</dd>
                            </div>
                            <div>
                              <dt>Pendiente</dt>
                              <dd>
                                {sum === null
                                  ? "Por valorar"
                                  : money(sum > paid ? sum - paid : 0n, o.currency)}
                              </dd>
                            </div>
                          </dl>
                        </li>
                      );
                    })}
                  </ul>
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
