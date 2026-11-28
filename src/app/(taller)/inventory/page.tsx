import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Boxes,
  Bell,
  Package,
  TriangleAlert,
} from "lucide-react";
import { WorkModal } from "@/components/work-modal";
import { DataTable } from "@/components/data-table";
import { FormSelect } from "@/components/form-select";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { hasStockAlert, moveLabel } from "@/lib/inventory";
import { Control } from "./control";
import { InventoryMovement } from "./movement-form";
import { MovementChart } from "./movement-chart";
import { StockAlertForm } from "./stock-alert-form";

const tz = "America/Havana";
const dayStamp = new Intl.DateTimeFormat("en-CA", {
  timeZone: tz,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dateLabel = new Intl.DateTimeFormat("es", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
});
const when = new Intl.DateTimeFormat("es", {
  timeZone: tz,
  dateStyle: "short",
  timeStyle: "short",
});
const formatUnits = new Intl.NumberFormat("es");
const ranges = [7, 30, 90, 365] as const;
const dayMs = 86400000;

export default async function Inventory({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; days?: string; accessory?: string }>;
}) {
  const [user, q, assets] = await Promise.all([
    currentUser(),
    searchParams,
    db.accessory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, stock: true, stockAlertAt: true },
    }),
  ]);
  const admin = user.role === "ADMIN",
    history = q.tab === "movimientos";
  const days = ranges.find((d) => String(d) === q.days) ?? 30;
  const chosen = assets.find((a) => String(a.id) === q.accessory);
  const today = dayStamp.format(new Date()),
    end = Date.parse(today + "T12:00:00Z"),
    start = end - (days - 1) * dayMs;
  const firstDay = new Date(start).toISOString().slice(0, 10);
  const moves = history
    ? (
        await db.inventoryMove.findMany({
          where: {
            ...(chosen ? { accessoryId: chosen.id } : {}),
            createdAt: { gte: new Date(start - dayMs), lte: new Date() },
          },
          select: {
            id: true,
            kind: true,
            delta: true,
            stockAfter: true,
            reason: true,
            createdAt: true,
            accessory: { select: { name: true } },
            documentId: true,
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        })
      ).filter((m) => {
        const day = dayStamp.format(m.createdAt);
        return day >= firstDay && day <= today;
      })
    : [];
  const step = days > 90 ? 30 : days > 30 ? 7 : 1;
  const points = history
    ? Array.from({ length: Math.ceil(days / step) }, (_, i) => ({
        label: dateLabel.format(start + i * step * dayMs),
        entries: 0,
        exits: 0,
      }))
    : [];
  let entries = 0,
    exits = 0,
    loss = 0;
  for (const m of moves) {
    const i = Math.floor(
      (Date.parse(dayStamp.format(m.createdAt) + "T12:00:00Z") - start) /
        dayMs /
        step,
    );
    if (m.delta > 0) {
      entries += m.delta;
      points[i].entries += m.delta;
    }
    if (m.delta < 0) {
      exits -= m.delta;
      points[i].exits -= m.delta;
      if (m.kind === "LOSS" || m.kind === "WRITE_OFF") loss -= m.delta;
    }
  }
  return (
    <>
      <p className="eyebrow">TALLER / EXISTENCIAS</p>
      <h1>Almacén de accesorios</h1>
      <p className="sub">
        Controla las existencias, las salidas por factura y los cambios de
        inventario.
      </p>
      <nav className="inventory-tabs" aria-label="Vistas del almacén">
        <Link href="/inventory" aria-current={!history ? "page" : undefined}>
          <Package size={17} aria-hidden /> Almacén
        </Link>
        <Link
          href="/inventory?tab=movimientos"
          aria-current={history ? "page" : undefined}
        >
          <ArrowLeftRight size={17} aria-hidden /> Movimientos
        </Link>
      </nav>
      {!history && chosen && (
        <div className="inventory-reference">
          <span>
            Referencia: <b>{chosen.name}</b>
          </span>
          <Link href="/inventory">Volver a todas las existencias</Link>
        </div>
      )}
      {!history ? (
        <>
          <div className="inventory-kpis" aria-label="Resumen de existencias">
            <Metric
              icon={<Boxes size={18} />}
              label="Referencias"
              value={assets.length}
            />
            <Metric
              icon={<Bell size={18} />}
              label="Alertas activas"
              value={assets.filter(hasStockAlert).length}
            />
            <Metric
              icon={<TriangleAlert size={18} />}
              label="Sin existencias"
              value={assets.filter((a) => a.stock === 0).length}
            />
          </div>
          <DataTable
            key={"stock:" + (chosen?.id ?? "")}
            title={
              chosen ? "Existencias del accesorio" : "Existencias actuales"
            }
            empty="Aún no hay accesorios en el almacén."
            actions={
              admin && !chosen ? (
                <WorkModal
                  title="Dar de alta un accesorio"
                  label="Nuevo accesorio"
                  primary
                >
                  <Control op="new" label="Crear accesorio">
                    <label>
                      Nombre
                      <input
                        name="name"
                        required
                        maxLength={100}
                        placeholder="Escuadra de marco"
                      />
                    </label>
                    <label>
                      Unidades iniciales
                      <input
                        name="qty"
                        defaultValue="0"
                        type="number"
                        min="0"
                        max="1000000"
                        required
                      />
                    </label>
                    <label>
                      Mínimo para alerta (opcional)
                      <input
                        name="stockAlertAt"
                        type="number"
                        min="0"
                        max="1000000"
                        step="1"
                        placeholder="Sin alerta"
                      />
                      <small>
                        Se avisa al llegar al mínimo. Deja el campo vacío para
                        no activar el aviso.
                      </small>
                    </label>
                  </Control>
                </WorkModal>
              ) : undefined
            }
            fields={[
              "Accesorio",
              { label: "Disponible", align: "right" },
              ...(admin
                ? [
                    {
                      label: "Acciones",
                      kind: "actions" as const,
                      sort: false,
                      search: false,
                    },
                  ]
                : []),
            ]}
            rows={(chosen ? [chosen] : assets).map((a) => ({
              id: a.id,
              cells: [
                a.name,
                {
                  value: a.stock,
                  search: hasStockAlert(a)
                    ? (a.stock ? "Stock bajo" : "Sin existencias") +
                      " · Alerta activa"
                    : a.stock
                      ? "Disponible"
                      : "Sin existencias",
                  view: (
                    <>
                      <b>{formatUnits.format(a.stock)} ud.</b>
                      {hasStockAlert(a) ? (
                        <small className="stock-alert-text">
                          {a.stock === 0 ? "Agotado" : "Stock bajo"} · mínimo{" "}
                          {formatUnits.format(a.stockAlertAt!)} ud.
                        </small>
                      ) : a.stockAlertAt !== null ? (
                        <small>
                          Mínimo: {formatUnits.format(a.stockAlertAt)} ud.
                        </small>
                      ) : a.stock === 0 ? (
                        <small>Sin existencias</small>
                      ) : null}
                    </>
                  ),
                },
                ...(admin
                  ? [
                      {
                        value: null,
                        view: (
                          <div className="inventory-row-controls">
                            <WorkModal
                              title={"Alerta de stock · " + a.name}
                              label="Alerta"
                            >
                              <StockAlertForm
                                id={a.id}
                                stock={a.stock}
                                threshold={a.stockAlertAt}
                              />
                            </WorkModal>
                            <WorkModal
                              title={a.name}
                              label="Registrar"
                              description="Registra una entrada o salida sin perder el historial."
                            >
                              <InventoryMovement id={a.id} stock={a.stock} />
                            </WorkModal>
                          </div>
                        ),
                      },
                    ]
                  : []),
              ],
            }))}
          />
        </>
      ) : (
        <>
          <form
            className="inventory-filters"
            key={"filters:" + days + ":" + (chosen?.id ?? "")}
            action="/inventory"
          >
            <input type="hidden" name="tab" value="movimientos" />
            <label>
              Período
              <FormSelect
                name="days"
                aria-label="Período"
                defaultValue={String(days)}
              >
                {ranges.map((d) => (
                  <option key={d} value={d}>
                    Últimos {d} días
                  </option>
                ))}
              </FormSelect>
            </label>
            <label>
              Accesorio
              <FormSelect
                name="accessory"
                aria-label="Filtrar por accesorio"
                defaultValue={String(chosen?.id ?? "")}
              >
                <option value="">Todos los accesorios</option>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </FormSelect>
            </label>
            <button type="submit">Aplicar filtros</button>
          </form>
          <div className="inventory-kpis" aria-label="Resumen del período">
            <Metric
              icon={<ArrowDownToLine size={18} />}
              label="Entradas"
              value={entries}
              unit
            />
            <Metric
              icon={<ArrowUpFromLine size={18} />}
              label="Salidas"
              value={exits}
              unit
            />
            <Metric
              icon={<TriangleAlert size={18} />}
              label="Pérdidas y bajas · incluidas en salidas"
              value={loss}
              unit
            />
          </div>
          <section className="inventory-chart-card">
            <div>
              <p className="eyebrow">ACTIVIDAD</p>
              <h2>Entradas y salidas</h2>
              <p className="inventory-note">
                {chosen?.name ?? "Todos los accesorios"} · Unidades{" "}
                {step === 1
                  ? "por día"
                  : step === 7
                    ? "en bloques de 7 días"
                    : "en bloques de 30 días"}
              </p>
            </div>
            {moves.length ? (
              <MovementChart points={points} />
            ) : (
              <p className="inventory-chart-empty">
                No hay movimientos para graficar en este período.
              </p>
            )}
          </section>
          <DataTable
            key={days + ":" + (chosen?.id ?? "")}
            title="Historial de movimientos"
            empty="No hay movimientos con los filtros seleccionados."
            fields={[
              { label: "Fecha", kind: "compact" },
              "Accesorio",
              "Tipo",
              "Motivo",
              { label: "Unidades", align: "right" },
              { label: "Existencia tras el movimiento", align: "right" },
            ]}
            rows={moves.map((m) => ({
              id: m.id,
              cells: [
                {
                  value: m.createdAt.toISOString(),
                  view: when.format(m.createdAt),
                },
                m.accessory.name,
                moveLabel(m.kind),
                {
                  value: m.reason,
                  view:
                    m.documentId && admin ? (
                      <a href={"/api/documents/" + m.documentId} download>
                        {m.reason}
                      </a>
                    ) : (
                      m.reason
                    ),
                },
                {
                  value: m.delta,
                  view: (
                    <b
                      className={
                        m.delta < 0
                          ? "inventory-delta-down"
                          : "inventory-delta-up"
                      }
                    >
                      {m.delta > 0 ? "+" : "−"}
                      {formatUnits.format(Math.abs(m.delta))} ud.
                    </b>
                  ),
                },
                {
                  value: m.stockAfter,
                  view:
                    m.stockAfter === null
                      ? "—"
                      : `${formatUnits.format(m.stockAfter)} ud.`,
                },
              ],
            }))}
          />
        </>
      )}
    </>
  );
}

function Metric({
  icon,
  label,
  value,
  unit = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  unit?: boolean;
}) {
  return (
    <div className="inventory-metric">
      <span aria-hidden>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>
          {formatUnits.format(value)}
          {unit ? " ud." : ""}
        </strong>
      </div>
    </div>
  );
}
