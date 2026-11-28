import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { supplyOptions, catalogOptions, priceInput } from "@/lib/catalog";
import { currentUser } from "@/lib/auth";
import { isCommissionKind } from "@/lib/commission";
import { OrderForm } from "../../new/order-form";
export async function EditOrderScreen({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const { number } = await params;
  if (!/^\d{1,9}$/.test(number)) notFound();
  const [r, u, products] = await Promise.all([
    db.order.findUnique({
      where: { number: Number(number) },
      include: {
        documents: { where: { kind: "FAC" }, select: { id: true } },
        customer: true,
        items: { include: { supplies: true }, orderBy: { id: "asc" } },
      },
    }),
    currentUser(),
    catalogOptions(),
  ]);
  if (!r || r.documents.length || r.status === "CANCELLED") notFound();
  return (
    <>
      <p className="eyebrow">OPERACIONES / PEDIDO #{r.number}</p>
      <h1>Editar pedido</h1>
      <OrderForm
        {...await supplyOptions(u.role === "ADMIN")}
        reserved={(
          await db.inventoryMove.groupBy({
            by: ["accessoryId"],
            where: { orderNumber: r.number },
            _sum: { delta: true },
          })
        ).map((g) => ({ accessoryId: g.accessoryId, qty: -(g._sum.delta ?? 0) }))}
        products={products}
        customers={[r.customer]}
        admin={u.role === "ADMIN"}
        initial={{
          number: r.number,
          revision: r.revision,
          customerId: r.customerId,
          currency: r.currency,
          due: r.due,
          notes: r.notes,
          installationDate: r.installationDate,
          installed: r.installed,
          items: r.items.map((i) => ({
            id: i.id,
            widthMm: i.widthMm,
            heightMm: i.heightMm,
            cost: u.role === "ADMIN" ? priceInput(i.unitCostMinor) : "",
            sellerId: u.role === "ADMIN" ? i.sellerId : null,
            commissionBps: u.role === "ADMIN" ? i.commissionBps : 0,
            commissionKind:
              u.role === "ADMIN" && isCommissionKind(i.commissionKind)
                ? i.commissionKind
                : "PERCENT",
            commissionFixed:
              u.role === "ADMIN" && i.commissionKind !== "PERCENT"
                ? priceInput(i.commissionMinor)
                : "",
            supplies: i.supplies.map(({ accessoryId, perUnit }) => ({
              accessoryId,
              perUnit,
            })),
            name: i.name,
            productId: i.productId,
            quantity: String(i.quantity),
            price: priceInput(i.unitPriceMinor),
          })),
        }}
      />
    </>
  );
}
