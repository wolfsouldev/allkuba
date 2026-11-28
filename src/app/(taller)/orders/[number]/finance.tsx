import Link from "next/link";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { money } from "@/lib/orders";
import { figures } from "@/lib/ledger";
export async function OrderFinance({
  number,
  currency,
  sale,
  cancelled,
}: {
  number: number;
  currency: string;
  sale: bigint | null;
  cancelled: boolean;
}) {
  if ((await currentUser()).role !== "ADMIN") return null;
  const f = figures(
      await db.financialTransaction.findMany({
        where: { orderNumber: number },
      }),
      sale,
    ),
    balance = cancelled ? -f.paid : f.balance;
  return (
    <section className="paper edit">
      <h2>Cobros y costes</h2>
      <div className="row">
        Cobrado neto <b>{money(f.paid, currency)}</b>
      </div>
      <div className="row">
        {balance !== null && balance < 0n
          ? "Saldo a favor"
          : "Pendiente de cobrar"}{" "}
        <b>
          {money(
            balance !== null && balance < 0n ? -balance : balance,
            currency,
          )}
        </b>
      </div>
      <div className="row">
        Costes registrados <b>{money(f.cost, currency)}</b>
      </div>
      {!cancelled && (
        <div className="row">
          Beneficio directo estimado <b>{money(f.profit, currency)}</b>
        </div>
      )}
      <div className="row">
        Flujo de caja <b>{money(f.cash, currency)}</b>
      </div>
      {!cancelled && sale !== null && sale > 0n && f.profit !== null && (
        <small>
          Margen directo sobre costes registrados:{" "}
          {(Number((f.profit * 1000n) / sale) / 10).toLocaleString("es")} %
        </small>
      )}
      <Link href={"/finances?order=" + number}>Registrar movimiento →</Link>
    </section>
  );
}
