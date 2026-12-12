import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { currencies, today } from "@/lib/orders";
import { sellerSheet } from "@/lib/seller-sheet";

const day = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Havana",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
const isDay = (s: string | null): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export async function GET(req: Request) {
  const u = (await getSession(req.headers))?.user;
  if (u?.role !== "ADMIN") return new Response(null, { status: 403 });
  const q = new URL(req.url).searchParams;
  const from = isDay(q.get("desde")) ? q.get("desde")! : "0000-01-01";
  const to = isDay(q.get("hasta")) ? q.get("hasta")! : "9999-12-31";
  const currency = (currencies as readonly string[]).includes(q.get("moneda") ?? "")
    ? q.get("moneda")!
    : "USD";
  const perElement = Math.max(0, Math.min(100000, Number(q.get("pago")) || 8));

  const orders = (
    await db.order.findMany({
      where: { currency, status: { not: "CANCELLED" } },
      include: {
        customer: { select: { name: true } },
        items: { include: { seller: { select: { id: true, name: true } } } },
        movements: {
          select: { kind: true, method: true, amountMinor: true, currency: true },
        },
      },
      orderBy: { number: "asc" },
    })
  ).filter((o) => day(o.createdAt) >= from && day(o.createdAt) <= to);

  const buffer = await sellerSheet({
    currency,
    from: from.startsWith("0000") ? null : from,
    to: to.startsWith("9999") ? null : to,
    perElement,
    orders: orders.map((o) => ({
      number: o.number,
      customer: o.customer.name,
      items: o.items.map((i) => ({
        seller: i.seller?.name ?? null,
        name: i.name,
        quantity: i.quantity,
        widthMm: i.widthMm,
        heightMm: i.heightMm,
        unitPriceMinor: i.unitPriceMinor,
        commissionKind: i.commissionKind,
        commissionBps: i.commissionBps,
        commissionMinor: i.commissionMinor,
      })),
      movements: o.movements,
    })),
  });
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="allkuba-vendedores-' + today() + '.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
}
