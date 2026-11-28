import { commissionFee, commissionLabel, commissionOf } from "@/lib/commission";
import { WorkModal } from "@/components/work-modal";
import { RouteModal } from "@/components/route-modal";
import { Emit } from "../../documents/buttons";
import { OrderFinance } from "./finance";
import { Upload } from "./upload";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  FilePlus2,
  MessageCircle,
  Paperclip,
  Pencil,
  RefreshCcw,
  Wallet,
  Hammer,
  Phone,
} from "lucide-react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { stateName, money, total, today, states } from "@/lib/orders";
import { figures } from "@/lib/ledger";
import { StatusForm } from "./status";
import { EditOrderScreen } from "./edit/screen";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ editar?: string | string[] }>;
}) {
  const { number } = await params;
  if (!/^\d{1,9}$/.test(number)) notFound();
  const [u, r] = await Promise.all([
    currentUser(),
    db.order.findUnique({
      where: { number: Number(number) },
      include: {
        attachments: true,
        calculations: true,
        customer: true,
        items: {
          include: {
            seller: { select: { name: true } },
            supplies: { include: { accessory: true } },
          },
        },
        documents: { where: { kind: "FAC" } },
        history: {
          include: { user: { select: { name: true } } },
          orderBy: { id: "desc" },
        },
      },
    }),
  ]);
  if (!r) notFound();
  const admin = u.role === "ADMIN";
  const sale = total(r.items);
  const money_ = admin
    ? figures(
        await db.financialTransaction.findMany({
          where: { orderNumber: r.number },
        }),
        sale,
      )
    : null;
  const cancelled = r.status === "CANCELLED";
  const balance = money_ ? (cancelled ? -money_.paid : money_.balance) : null;
  const flow = ["PENDING", "IN_PRODUCTION", "READY", "DELIVERED"] as const;
  const step = flow.indexOf(r.status as (typeof flow)[number]);
  const late =
    !!r.due && r.due < today() && r.status !== "DELIVERED" && !cancelled;
  const day = (d: string | null) =>
    d ? d.split("-").reverse().join("/") : null;
  const taken = new Map(
    (
      await db.inventoryMove.groupBy({
        by: ["accessoryId"],
        where: { orderNumber: r.number },
        _sum: { delta: true },
      })
    ).map((g) => [g.accessoryId, -(g._sum.delta ?? 0)]),
  );
  const orderPath = "/orders/" + r.number;
  const canEdit = !r.documents.length && r.status !== "CANCELLED";
  const showEdit = canEdit && (await searchParams).editar === "1";
  const demand = new Map<
    number,
    { name: string; stock: number; qty: number }
  >();
  for (const i of r.items)
    for (const a of i.supplies)
      demand.set(a.accessoryId, {
        name: a.accessory.name,
        stock: a.accessory.stock,
        qty: (demand.get(a.accessoryId)?.qty ?? 0) + a.perUnit * i.quantity,
      });
  const shortage = [...demand.values()].filter((a) => a.qty > a.stock).length;
  const whatsapp =
    "https://wa.me/?text=" +
    encodeURIComponent(
      "Hola, " +
        r.customer.name +
        ". Tu pedido #" +
        r.number +
        " de Allkuba Ruiz está en estado: " +
        stateName(r.status) +
        ". Importe: " +
        money(sale, r.currency) +
        ".",
    );
  return (
    <>
      <header className="od-head">
        <Link href="/orders" className="order-breadcrumb">
          <ArrowLeft size={16} aria-hidden /> Pedidos
        </Link>
        <div className="od-title">
          <div>
            <p className="eyebrow">OPERACIONES / PEDIDO #{r.number}</p>
            <h1>{r.customer.name}</h1>
            <p className="od-meta">
              {r.customer.phone && (
                <span>
                  <Phone size={14} aria-hidden /> {r.customer.phone}
                </span>
              )}
              <span data-late={late || undefined}>
                <CalendarDays size={14} aria-hidden />{" "}
                {r.due
                  ? `Entrega ${day(r.due)}${late ? " · retrasada" : ""}`
                  : "Sin fecha de entrega"}
              </span>
              {(r.installed || r.installationDate) && (
                <span>
                  <Hammer size={14} aria-hidden />{" "}
                  {r.installed
                    ? "Instalado"
                    : `Instalación ${day(r.installationDate)}`}
                </span>
              )}
            </p>
          </div>
          <span className="od-status" data-status={r.status}>
            {stateName(r.status)}
          </span>
        </div>
        {!cancelled && (
          <ol className="od-steps" aria-label="Progreso del pedido">
            {flow.map((k, n) => (
              <li
                key={k}
                data-done={n < step || undefined}
                data-current={n === step || undefined}
              >
                <i aria-hidden>{n < step ? "✓" : n + 1}</i>
                {states[k]}
              </li>
            ))}
          </ol>
        )}
        <div className="od-actions" role="toolbar" aria-label="Acciones del pedido">
          <WorkModal
            title="Estado de fabricación"
            trigger={
              <button type="button" className="primary od-action">
                <RefreshCcw size={16} aria-hidden /> Cambiar estado
              </button>
            }
          >
            <StatusForm
              status={r.status}
              number={r.number}
              admin={admin && !r.documents.length}
            />
          </WorkModal>
          {canEdit && (
            <Link
              className="od-action"
              href={orderPath + "?editar=1"}
              replace
              scroll={false}
              prefetch={false}
            >
              <Pencil size={16} aria-hidden /> Editar pedido
            </Link>
          )}
          {admin && !cancelled && (
            <Link className="od-action" href={"/finances?order=" + r.number}>
              <Wallet size={16} aria-hidden /> Registrar cobro
            </Link>
          )}
          <WorkModal
            title="Adjuntar fotos o planos"
            trigger={
              <button type="button" className="od-action">
                <Paperclip size={16} aria-hidden /> Adjuntar archivo
              </button>
            }
          >
            <Upload number={r.number} />
          </WorkModal>
          <a className="od-action" target="_blank" rel="noreferrer" href={whatsapp}>
            <MessageCircle size={16} aria-hidden /> WhatsApp
          </a>
          {admin && (
            <>
              <div className="od-emit">
                <FilePlus2 size={16} aria-hidden />
                <Emit order={r.number} />
              </div>
              {r.documents[0] ? (
                <a className="od-action" href={"/api/documents/" + r.documents[0].id}>
                  Factura {r.documents[0].code}
                </a>
              ) : (
                !cancelled && (
                  <div className="od-emit">
                    <FilePlus2 size={16} aria-hidden />
                    <Emit order={r.number} invoice />
                  </div>
                )
              )}
            </>
          )}
        </div>
        {showEdit && (
          <RouteModal title="Editar pedido" dismissHref={orderPath}>
            <EditOrderScreen params={params} />
          </RouteModal>
        )}
      </header>

      <section className="od-kpis" aria-label="Resumen del pedido">
        <article>
          <small>Total del pedido</small>
          <b>{money(sale, r.currency)}</b>
          <span>
            {r.items.length} partida{r.items.length === 1 ? "" : "s"} ·{" "}
            {r.items.reduce((a, i) => a + i.quantity, 0)} ud.
          </span>
        </article>
        {money_ && (
          <>
            <article>
              <small>Cobrado</small>
              <b>{money(money_.paid, r.currency)}</b>
              <span>Neto de devoluciones</span>
            </article>
            <article data-tone={balance !== null && balance > 0n ? "warn" : undefined}>
              <small>
                {balance !== null && balance < 0n
                  ? "Saldo a favor"
                  : "Pendiente de cobrar"}
              </small>
              <b>
                {money(
                  balance !== null && balance < 0n ? -balance : balance,
                  r.currency,
                )}
              </b>
              <span>
                {sale !== null && sale > 0n && !cancelled
                  ? `${Math.min(100, Math.max(0, Number((money_.paid * 100n) / sale)))} % cobrado`
                  : " "}
              </span>
            </article>
            <article>
              <small>Beneficio estimado</small>
              <b>{cancelled ? "—" : money(money_.profit, r.currency)}</b>
              <span>Costes: {money(money_.cost, r.currency)}</span>
            </article>
          </>
        )}
        {!money_ && (
          <article>
            <small>Accesorios</small>
            <b>{demand.size}</b>
            <span>{shortage ? `${shortage} con faltante` : "Sin faltantes"}</span>
          </article>
        )}
      </section>

      <div className="od-layout">
        <div className="od-main">
          <section className="paper od-card">
            <h2>Trabajos del pedido</h2>
            <ul className="od-items">
              {r.items.map((i) => (
                <li key={i.id}>
                  <div className="od-item-main">
                    <b>{i.name}</b>
                    {(i.widthMm || i.heightMm) && (
                      <small>
                        {i.widthMm ?? "—"} × {i.heightMm ?? "—"} mm · ancho × alto
                      </small>
                    )}
                    {i.supplies.length > 0 && (
                      <ul className="supply-chips">
                        {i.supplies.map((a) => (
                          <li key={a.accessoryId}>
                            {a.accessory.name} <b>×{a.perUnit * i.quantity}</b>
                          </li>
                        ))}
                      </ul>
                    )}
                    {admin && (
                      <small className="od-item-admin">
                        {i.seller?.name || "Venta directa"} · comisión{" "}
                        {commissionLabel(commissionOf(i), r.currency)} · coste{" "}
                        {money(i.unitCostMinor, r.currency)} /ud.
                      </small>
                    )}
                  </div>
                  <div className="od-item-price">
                    <small>
                      {i.quantity} × {money(i.unitPriceMinor, r.currency)}
                    </small>
                    <b>
                      {i.unitPriceMinor === null
                        ? "Por valorar"
                        : money(i.unitPriceMinor * BigInt(i.quantity), r.currency)}
                    </b>
                  </div>
                </li>
              ))}
            </ul>
            <p className="od-total">
              Total <b>{money(sale, r.currency)}</b>
            </p>
            {r.notes && (
              <p className="od-notes">
                <b>Notas</b>
                {r.notes}
              </p>
            )}
          </section>

          {!!demand.size && (
            <section className="paper od-card order-demand">
              <h2>Accesorios del pedido</h2>
              <table>
                <thead>
                  <tr>
                    <th>Referencia</th>
                    <th>Necesarios</th>
                    <th>Descontados</th>
                    <th>Almacén ahora</th>
                  </tr>
                </thead>
                <tbody>
                  {[...demand].map(([id, a]) => {
                    const done = taken.get(id) ?? 0;
                    return (
                      <tr key={id} data-short={done < a.qty || undefined}>
                        <td>{a.name}</td>
                        <td>{a.qty}</td>
                        <td>
                          {done >= a.qty
                            ? `✓ ${done}`
                            : `${done} · faltan ${a.qty - done}`}
                        </td>
                        <td>{a.stock}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <small>
                Los accesorios se descuentan al guardar el pedido y se devuelven
                si se cancela.
              </small>
            </section>
          )}

          {r.calculations.length > 0 && (
            <section className="paper od-card">
              <h2>Lista de piezas</h2>
              {r.calculations.map((n) => (
                <p key={n.id} style={{ whiteSpace: "pre-line" }}>
                  {n.note}
                </p>
              ))}
            </section>
          )}
        </div>

        <aside className="od-side">
          <OrderFinance
            number={r.number}
            currency={r.currency}
            sale={sale}
            cancelled={cancelled}
          />
          <section className="paper od-card">
            <h2>Fotos y planos</h2>
            {r.attachments.length ? (
              <ul className="od-files">
                {r.attachments.map((a) => (
                  <li key={a.id}>
                    <a href={"/api/uploads/" + a.id} download>
                      <Paperclip size={14} aria-hidden /> {a.filename}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="od-empty">Todavía no hay archivos adjuntos.</p>
            )}
          </section>
          <section className="paper od-card">
            <h2>Actividad</h2>
            <ol className="od-timeline">
              {r.history.map((h) => (
                <li key={h.id}>
                  <b>{stateName(h.status)}</b>
                  <span>{h.user.name}</span>
                  <small>
                    {h.createdAt.toLocaleString("es", {
                      timeZone: "America/Havana",
                    })}
                  </small>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}
