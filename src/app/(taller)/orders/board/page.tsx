import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { today, stateName } from "@/lib/orders";
import Link from "next/link";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await currentUser();
  const t = today(),
    q = await searchParams,
    month = /^(?:19|20)\d{2}-(0[1-9]|1[012])$/.test(q.month || "")
      ? q.month!
      : t.slice(0, 7),
    first = new Date(month + "-01T12:00:00Z"),
    year = first.getUTCFullYear(),
    m = first.getUTCMonth(),
    date = (offset: number, day = 1) =>
      new Date(Date.UTC(year, m + offset, day, 12)),
    iso = (d: Date) => d.toISOString().slice(0, 10),
    end = iso(date(1)),
    days = date(1, 0).getUTCDate(),
    orders = await db.order.findMany({
      where: {
        status: { not: "CANCELLED" },
        OR: [
          { due: null },
          { due: { gte: month + "-01", lt: end } },
          { installationDate: { gte: month + "-01", lt: end } },
        ],
      },
      select: {
        number: true,
        due: true,
        installationDate: true,
        status: true,
        customer: { select: { name: true } },
      },
      orderBy: { number: "asc" },
    });
  return (
    <>
      <p className="eyebrow">OPERACIONES / AGENDA</p>
      <h1>Calendario del taller</h1>
      <p className="sub">Entregas e instalaciones por fecha prevista.</p>
      <section className="register">
        <div className="sectionhead">
          <Link href={"?month=" + iso(date(-1)).slice(0, 7)}>← Anterior</Link>
          <h2>
            {first.toLocaleString("es", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </h2>
          <Link href={"?month=" + end.slice(0, 7)}>Siguiente →</Link>
        </div>
        <Link href="/orders/board">Ir al mes actual</Link>
        {!orders.some(
          (o) =>
            o.due?.startsWith(month) || o.installationDate?.startsWith(month),
        ) && (
          <p className="agenda-empty">
            No hay entregas ni instalaciones previstas este mes.
          </p>
        )}
        <div className="agenda">
          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((v) => (
            <b key={v} className="weekday">
              {v}
            </b>
          ))}
          {Array.from({ length: (first.getUTCDay() + 6) % 7 }, (_, n) => (
            <div className="pad" key={"pad" + n} />
          ))}
          {Array.from({ length: days }, (_, n) => {
            const day = iso(date(0, n + 1)),
              events = orders.filter(
                (o) => o.due === day || o.installationDate === day,
              );
            return (
              <article
                key={day}
                className={
                  (events.length ? "booked " : "") + (t === day ? "now" : "")
                }
              >
                <time dateTime={day}>
                  {n + 1}
                  <small>
                    {date(0, n + 1).toLocaleDateString("es", {
                      weekday: "short",
                      timeZone: "UTC",
                    })}
                  </small>
                </time>
                {events.map((o) => (
                  <Link href={"/orders/" + o.number} key={o.number}>
                    <b>
                      #{o.number} · {o.customer.name}
                    </b>
                    <small>
                      {o.due === day ? "Entrega" : ""}
                      {o.due === day && o.installationDate === day ? " + " : ""}
                      {o.installationDate === day ? "Instalación" : ""} ·{" "}
                      {stateName(o.status)}
                    </small>
                  </Link>
                ))}
              </article>
            );
          })}
        </div>
      </section>
      <section className="register">
        <h2>Sin fecha de entrega</h2>
        {orders
          .filter((o) => !o.due)
          .map((o) => (
            <Link className="row" key={o.number} href={"/orders/" + o.number}>
              #{o.number} · {o.customer.name}
            </Link>
          ))}
        {orders.every((o) => o.due) && <p>No hay pedidos sin fecha.</p>}
      </section>
    </>
  );
}
