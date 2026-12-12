import { CashSummary } from "@/components/summary";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { List } from "@/components/order-list";
import Link from "next/link";
import {
  ClipboardList,
  Hammer,
  PackageCheck,
  CalendarClock,
  ArrowUpRight,
} from "lucide-react";
import { today, currencies } from "@/lib/orders";
import { SellerExport } from "@/components/seller-export";
export default async function Home() {
  const user = await currentUser();
  const [counts, late, rows, upcoming] = await Promise.all([
    db.order.groupBy({ by: ["status"], _count: true }),
    db.order.count({
      where: {
        status: { in: ["PENDING", "IN_PRODUCTION", "READY"] },
        due: { lt: today() },
      },
    }),
    db.order.findMany({
      take: 6,
      orderBy: { number: "desc" },
      include: { customer: true, items: true },
    }),
    db.order.findMany({
      where: {
        status: { in: ["PENDING", "IN_PRODUCTION", "READY"] },
        due: { gte: today() },
      },
      orderBy: [{ due: "asc" }, { number: "asc" }],
      take: 5,
      select: { number: true, due: true, customer: { select: { name: true } } },
    }),
  ]);
  const get = (k: string) => counts.find((x) => x.status === k)?._count || 0;
  return (
    <>
      <p className="eyebrow">OPERACIONES / INICIO</p>
      <h1>Resumen del taller</h1>
      <p className="sub">Tus trabajos y entregas, de un vistazo.</p>
      {user.role === "ADMIN" && (
        <div className="home-actions">
          <SellerExport
            from={today().slice(0, 8) + "01"}
            to={today()}
            currencies={[...currencies]}
          />
        </div>
      )}
      <section className="stats">
        {[
          {
            name: "Pedidos activos",
            n: get("PENDING") + get("IN_PRODUCTION") + get("READY"),
            icon: ClipboardList,
          },
          { name: "En fabricación", n: get("IN_PRODUCTION"), icon: Hammer },
          { name: "Listos para entregar", n: get("READY"), icon: PackageCheck },
          { name: "Entregas retrasadas", n: late, icon: CalendarClock },
        ].map(({ name, n, icon: Icon }) => (
          <article key={name}>
            <Icon size={19} />
            <small>{name}</small>
            <strong>{n}</strong>
          </article>
        ))}
      </section>
      <CashSummary />
      <section className="paper">
        <div className="sectionhead">
          <h2>Próximas entregas</h2>
        </div>
        {upcoming.length ? (
          upcoming.map((o) => (
            <Link key={o.number} href={"/orders/" + o.number} className="row">
              <b className="grow">
                #{o.number} · {o.customer.name}
              </b>
              <span>{o.due === today() ? "Hoy" : o.due}</span>
            </Link>
          ))
        ) : (
          <p className="row">No hay entregas próximas con fecha prevista.</p>
        )}
      </section>
      <section className="paper">
        <div className="sectionhead">
          <h2>Pedidos recientes</h2>
          <Link href="/orders">Ver pedidos →</Link>
        </div>
        <List rows={rows} />
      </section>
      <Link className="toolbanner" href="/calculators">
        <span>
          <small>HERRAMIENTAS DEL TALLER</small>
          <b>Calculadora de medidas</b>Convertir longitudes y estimar
          superficies
        </span>
        <ArrowUpRight />
      </Link>
    </>
  );
}
