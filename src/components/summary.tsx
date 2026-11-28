import { currentUser } from "@/lib/auth";
import { today, money } from "@/lib/orders";
import { db } from "@/lib/db";
import Link from "next/link";
export async function CashSummary() {
  if ((await currentUser()).role !== "ADMIN") return null;
  const day = today(),
    rows = await db.financialTransaction.findMany({
      where: { day: { gte: day.slice(0, 8) + "01", lte: day } },
      select: { kind: true, baseMinor: true },
    });
  let income = 0n,
    cost = 0n,
    unknown = 0;
  for (const x of rows) {
    if (x.baseMinor === null) {
      unknown++;
      continue;
    }
    if (x.kind === "EXPENSE") cost += x.baseMinor;
    else income += x.kind === "REFUND" ? -x.baseMinor : x.baseMinor;
  }
  return (
    <section className="paper edit">
      <div className="sectionhead">
        <div>
          <small>ESTE MES · REFERENCIA USD</small>
          <h2>Caja del taller</h2>
        </div>
        <Link href="/finances">Registrar movimiento →</Link>
      </div>
      <div className="cash">
        {[
          ["Ingresos netos", income],
          ["Gastos registrados", cost],
          ["Flujo de caja", income - cost],
        ].map(([k, n]) => (
          <div key={String(k)}>
            <small>{k}</small>
            <b>{money(n as bigint, "USD")}</b>
          </div>
        ))}
      </div>
      {unknown > 0 && (
        <small>{unknown} movimiento(s) sin conversión no incluidos.</small>
      )}
    </section>
  );
}
