import { DataTable } from "@/components/data-table";
import { currentUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Share } from "./buttons";
import { NewBudget } from "./new-budget";
export default async function Page() {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const rows = await db.document.findMany({ orderBy: { issuedAt: "desc" } });
  return (
    <>
      <p className="eyebrow">UTILIDADES / ARCHIVO</p>
      <h1>Documentos emitidos</h1>
      <p className="sub">
        Cada PDF conserva los datos y el importe del momento de emisión.
      </p>
      <NewBudget />
      <DataTable
        title="Archivo de documentos"
        fields={[
          { label: "Documento", kind: "compact" },
          "Tipo",
          "Cliente",
          { label: "Pedido", kind: "compact" },
          { label: "Fecha", kind: "compact" },
          { label: "Acciones", kind: "actions", sort: false, search: false },
        ]}
        rows={rows.map((d) => ({
          id: d.id,
          cells: [
            d.code,
            (
              { FAC: "Factura", PRE: "Presupuesto", REC: "Recibo" } as Record<
                string,
                string
              >
            )[d.kind] ?? d.kind,
            JSON.parse(d.snapshot).client ?? null,
            {
              value: d.orderNumber,
              view: d.orderNumber ? (
                <a href={"/orders/" + d.orderNumber}>#{d.orderNumber}</a>
              ) : (
                "—"
              ),
            },
            {
              value: d.issuedAt.toISOString(),
              view: d.issuedAt.toLocaleDateString("es", {
                timeZone: "America/Havana",
              }),
            },
            {
              value: null,
              view: (
                <div className="grid-row-actions">
                  <a href={"/api/documents/" + d.id} download>
                    Descargar PDF
                  </a>
                  <Share id={d.id} code={d.code} />
                </div>
              ),
            },
          ],
        }))}
      />
    </>
  );
}
