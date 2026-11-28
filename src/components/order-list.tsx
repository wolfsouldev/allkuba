import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { money, total, stateName } from "@/lib/orders";
type Row = {
  number: number;
  customer: { name: string };
  items: { name: string; quantity: number; unitPriceMinor: bigint | null }[];
  status: string;
  currency: string;
  due: string | null;
};
export function List({ rows }: { rows: Row[] }) {
  return rows.length ? (
    <div>
      {rows.map((r) => (
        <Link className="row" href={"/orders/" + r.number} key={r.number}>
          <span className="nr">#{String(r.number).padStart(4, "0")}</span>
          <span className="grow">
            <b>{r.items[0]?.name}</b>
            <small>{r.customer.name}</small>
          </span>
          <span className={"badge " + r.status}>{stateName(r.status)}</span>
          <span className="amount">{money(total(r.items), r.currency)}</span>
          <ChevronRight size={15} />
        </Link>
      ))}
    </div>
  ) : (
    <div className="empty">
      <ClipboardList />
      <b>No hay pedidos para mostrar</b>
      <span>Los trabajos registrados aparecerán aquí.</span>
    </div>
  );
}
