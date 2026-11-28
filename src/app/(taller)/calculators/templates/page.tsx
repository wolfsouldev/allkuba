import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { Editor, UseTemplate } from "./editor";
export default async function Page() {
  const u = await currentUser(),
    [rows, orders, notes] = await Promise.all([
      db.manufacturingTemplate.findMany({
        include: { parts: { orderBy: { id: "asc" } } },
      }),
      db.order.findMany({
        include: { customer: true },
        orderBy: { number: "desc" },
      }),
      db.calculation.findMany({
        where: { orderNumber: null },
        orderBy: { id: "desc" },
      }),
    ]);
  return (
    <>
      <p className="eyebrow">UTILIDADES / FABRICACIÓN</p>
      <h1>Plantillas y despieces</h1>
      <p className="sub">
        Usa las fórmulas comprobadas por el taller. La lista no optimiza la
        distribución de cortes.
      </p>
      {u.role === "ADMIN" && (
        <section className="paper edit">
          <Editor />
        </section>
      )}
      {!rows.length && (
        <p>
          No hay plantillas. Antes de fabricar, carga y comprueba los descuentos
          reales.
        </p>
      )}
      {rows.map((t) => (
        <section className="paper edit" key={t.id}>
          <h2>{t.name}</h2>
          {t.verified ? (
            <UseTemplate
              t={t}
              orders={orders.map((o) => ({
                number: o.number,
                name: o.customer.name,
              }))}
            />
          ) : (
            <small>Borrador · pendiente de comprobación</small>
          )}
          {u.role === "ADMIN" && <Editor t={t} />}
        </section>
      ))}
      {!!notes.length && (
        <section className="paper edit">
          <h2>Notas de cálculo</h2>
          {notes.map((n) => (
            <p style={{ whiteSpace: "pre-line" }} key={n.id}>
              {n.note}
            </p>
          ))}
        </section>
      )}
    </>
  );
}
