import { WorkModal } from "@/components/work-modal";
import { DataTable } from "@/components/data-table";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { Control } from "../inventory/control";
import { CommissionFields } from "./commission-fields";
import { commissionOf, commissionSummary, isCommissionKind } from "@/lib/commission";
import { priceInput } from "@/lib/catalog";
function Fields({
  s,
}: {
  s?: {
    name: string;
    contact: string;
    bps: number;
    commissionKind: string;
    commissionMinor: bigint;
    active: boolean;
  };
}) {
  return (
    <>
      <label>
        Nombre
        <input required name="name" defaultValue={s?.name} />
      </label>
      <label>
        Contacto online
        <input
          name="contact"
          defaultValue={s?.contact}
          placeholder="Teléfono o perfil"
        />
      </label>
      <CommissionFields
        kind={s && isCommissionKind(s.commissionKind) ? s.commissionKind : "PERCENT"}
        pct={String((s?.bps ?? 0) / 100)}
        fixed={s ? priceInput(s.commissionMinor) : ""}
      />
      {s && (
        <label className="check">
          <input type="checkbox" name="active" defaultChecked={s.active} />
          Activo
        </label>
      )}
    </>
  );
}
export default async function Page() {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const rows = await db.seller.findMany({ orderBy: { name: "asc" } });
  return (
    <>
      <p className="eyebrow">VENTAS / EQUIPO ONLINE</p>
      <h1>Vendedores</h1>
      <p className="sub">
        La comisión habitual se copia a la partida al seleccionar el vendedor.
        Cambiarla aquí no modifica ventas anteriores.
      </p>
      <WorkModal title="Nuevo vendedor" primary>
        <Control op="seller" label="Crear vendedor">
          <Fields />
        </Control>
      </WorkModal>
      <DataTable
        title="Directorio de vendedores"
        fields={[
          "Vendedor",
          "Contacto",
          { label: "Comisión habitual", align: "right" },
          "Estado",
          { label: "Gestión", kind: "actions", sort: false, search: false },
        ]}
        rows={rows.map((s) => ({
          id: s.id,
          cells: [
            s.name,
            s.contact || null,
            {
              value: s.commissionKind === "PERCENT" ? s.bps : Number(s.commissionMinor),
              view: commissionSummary(commissionOf(s)),
              search: commissionSummary(commissionOf(s)),
            },
            s.active ? "Activo" : "Archivado",
            {
              value: null,
              view: (
                <WorkModal
                  title={"Gestionar vendedor · " + s.name}
                  label="Gestionar"
                >
                  <Control op="seller" id={s.id} label="Guardar cambios">
                    <Fields s={s} />
                  </Control>
                  <Control
                    op="removeSeller"
                    id={s.id}
                    label="Retirar vendedor"
                  />
                </WorkModal>
              ),
            },
          ],
        }))}
      />
    </>
  );
}
