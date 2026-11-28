import { WorkModal } from "@/components/work-modal";
import { DataTable } from "@/components/data-table";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { money } from "@/lib/orders";
import { priceInput } from "@/lib/catalog";
import { ProductForm } from "./form";
export default async function Page() {
  const u = await currentUser(),
    admin = u.role === "ADMIN",
    rows = await db.product.findMany({
      where: admin ? {} : { active: true },
      orderBy: { name: "asc" },
      include: {
        supplies: {
          include: { accessory: { select: { name: true } } },
          orderBy: { accessory: { name: "asc" } },
        },
      },
    }),
    accessories = admin
      ? await db.accessory.findMany({
          select: { id: true, name: true, stock: true },
          orderBy: { name: "asc" },
        })
      : [];
  return (
    <>
      <p className="eyebrow">OPERACIONES / CATÁLOGO</p>
      <h1>Productos</h1>
      <p className="sub">Trabajos frecuentes y sus precios de referencia.</p>
      {admin && (
        <WorkModal title="Añadir producto" primary>
          <ProductForm accessories={accessories} />
        </WorkModal>
      )}
      <DataTable
        title="Catálogo de productos"
        fields={[
          "Producto",
          "Categoría",
          "Descripción",
          { label: "Accesorios", sort: false },
          { label: "Moneda", kind: "compact" },
          { label: "Precio", sort: false, align: "right" },
          "Estado",
          ...(admin
            ? [
                {
                  label: "Acciones",
                  kind: "actions" as const,
                  sort: false,
                  search: false,
                },
              ]
            : []),
        ]}
        rows={rows.map((p) => ({
          id: p.id,
          cells: [
            p.name,
            p.category || null,
            p.description || null,
            {
              value: p.supplies.length,
              view: p.supplies.length ? (
                <ul className="supply-chips">
                  {p.supplies.slice(0, 3).map((s) => (
                    <li key={s.accessoryId}>
                      {s.accessory.name} <b>×{s.perUnit}</b>
                    </li>
                  ))}
                  {p.supplies.length > 3 && (
                    <li>+{p.supplies.length - 3} más</li>
                  )}
                </ul>
              ) : (
                "—"
              ),
              search: p.supplies.map((s) => s.accessory.name).join(" "),
            },
            p.currency,
            {
              value: p.unitPriceMinor,
              view: money(p.unitPriceMinor, p.currency),
              search: money(p.unitPriceMinor, p.currency),
            },
            p.active ? "Activo" : "Archivado",
            ...(admin
              ? [
                  {
                    value: null,
                    view: (
                      <WorkModal title={"Editar " + p.name} label="Editar">
                        <ProductForm
                          accessories={accessories}
                          p={{
                            supplies: p.supplies.map((s) => ({
                              accessoryId: s.accessoryId,
                              perUnit: s.perUnit,
                            })),
                            id: p.id,
                            name: p.name,
                            description: p.description,
                            category: p.category,
                            currency: p.currency,
                            price: priceInput(p.unitPriceMinor),
                            active: p.active,
                          }}
                        />
                      </WorkModal>
                    ),
                  },
                ]
              : []),
          ],
        }))}
      />
    </>
  );
}
