"use client";
import { FormSelect } from "@/components/form-select";
import { SupplyEditor } from "@/components/supply-editor";
import {
  commissionFee,
  commissionKinds,
  commissionLabel,
  type Commission,
  type CommissionKind,
} from "@/lib/commission";
import { CommissionFields } from "../../sellers/commission-fields";
import { WorkModal } from "@/components/work-modal";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveOrder, editOrder, createOrderSeller } from "../actions";
import { currencies, money, minor, orderSchema } from "@/lib/orders";
import {
  ArrowRight,
  Boxes,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  ClipboardList,
  Plus,
  RotateCcw,
  Ruler,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
type Line = {
  widthMm?: number | null;
  heightMm?: number | null;
  cost?: string;
  sellerId?: number | null;
  commissionBps?: number;
  commissionKind?: CommissionKind;
  commissionFixed?: string;
  supplies?: { accessoryId: number; perUnit: number }[];
  id: number;
  name: string;
  quantity: string;
  price: string;
  productId: number | null;
};
type Initial = {
  number: number;
  revision: number;
  customerId: number;
  currency: string;
  due: string | null;
  notes: string | null;
  installationDate: string | null;
  installed: boolean;
  items: Line[];
};
const sameSupplies = (
  a: { accessoryId: number; perUnit: number }[],
  b: { accessoryId: number; perUnit: number }[],
) =>
  a.length === b.length &&
  a.every((x) => b.some((y) => y.accessoryId === x.accessoryId && y.perUnit === x.perUnit));

/** Indica si los accesorios de la partida siguen la sugerencia del producto y permite restaurarla. */
function ProductSuggestion({
  line,
  product,
  known,
  restore,
}: {
  line: Line;
  product?: { name: string; supplies: { accessoryId: number; perUnit: number }[] };
  known: Map<number, unknown>;
  restore: (s: { accessoryId: number; perUnit: number }[]) => void;
}) {
  if (!product) return null;
  const suggested = product.supplies.filter((x) => known.has(x.accessoryId));
  if (!suggested.length) return null;
  const same = sameSupplies(line.supplies ?? [], suggested);
  return (
    <div className="supply-suggestion" data-same={same || undefined}>
      <span>
        {same
          ? `Accesorios sugeridos por «${product.name}»`
          : `Accesorios modificados respecto a «${product.name}»`}
      </span>
      {!same && (
        <button type="button" onClick={() => restore(suggested)}>
          <RotateCcw size={14} aria-hidden /> Restaurar sugerencia
        </button>
      )}
    </div>
  );
}

export function OrderForm({
  accessories: rawAccessories,
  reserved = [],
  sellers,
  customers,
  products,
  initial,
  admin = true,
}: {
  /** Unidades que este pedido ya tiene descontadas del almacén (al editarlo). */
  reserved?: { accessoryId: number; qty: number }[];
  accessories: { id: number; name: string; stock: number }[];
  sellers: {
    id: number;
    name: string;
    bps: number;
    kind: CommissionKind;
    fixed: string;
    active: boolean;
  }[];
  products: {
    id: number;
    name: string;
    description: string;
    currency: string;
    price: string;
    supplies: { accessoryId: number; perUnit: number }[];
  }[];
  initial?: Initial;
  admin?: boolean;
  customers: { id: number; name: string; phone: string | null }[];
}) {
  const router = useRouter(),
    key = useRef(""),
    seq = useRef(Math.max(0, ...(initial?.items.map((i) => i.id) ?? [])) + 1);
  const [client, C] = useState(initial ? String(initial.customerId) : ""),
    [currency, U] = useState(initial?.currency || "USD"),
    [items, I] = useState<Line[]>(
      initial?.items || [
        { id: 0, name: "", quantity: "1", price: "", productId: null },
      ],
    ),
    [advance, setAdvance] = useState(""),
    [acceptCredit, setAcceptCredit] = useState(false),
    [method, setMethod] = useState("Efectivo"),
    [installationDate, setInstallationDate] = useState(
      initial?.installationDate || "",
    ),
    [installed, setInstalled] = useState(initial?.installed ?? false),
    [due, setDue] = useState(initial?.due || ""),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const [review, setReview] = useState<ReturnType<typeof orderSchema.parse> | null>(null);
  const [sellerLine, setSellerLine] = useState<number | null>(null);
  const [newSellers, setNewSellers] = useState<typeof sellers>([]);
  const [sellerBusy, setSellerBusy] = useState(false);
  const [sellerError, setSellerError] = useState("");
  const sellerOptions = [...sellers, ...newSellers.filter((s) => !sellers.some((v) => v.id === s.id))];
  function update(id: number, k: "name" | "price" | "quantity", v: string) {
    I(items.map((i) => (i.id === id ? { ...i, [k]: v } : i)));
  }
  const patch = (id: number, x: Partial<Line>) =>
    I((prev) => prev.map((i) => (i.id === id ? { ...i, ...x } : i)));
  // Al editar, lo que el pedido ya descontó sigue disponible para él.
  const held = new Map(reserved.map((r) => [r.accessoryId, r.qty]));
  const accessories = rawAccessories.map((a) => ({
    ...a,
    stock: a.stock + (held.get(a.id) ?? 0),
  }));
  const stockById = new Map(accessories.map((a) => [a.id, a]));
  const requiredStock = new Map<number, number>();
  for (const i of items)
    for (const s of i.supplies ?? []) {
      requiredStock.set(
        s.accessoryId,
        (requiredStock.get(s.accessoryId) ?? 0) + s.perUnit * unitsIn(i),
      );
    }
  const shortages = [...requiredStock].flatMap(([id, qty]) => {
    const a = stockById.get(id);
    return a && qty > a.stock ? [{ id, name: a.name, qty: qty - a.stock }] : [];
  });
  const subtotals = items.map(lineTotal);
  const known = subtotals.reduce<bigint>((sum, v) => sum + (v ?? 0n), 0n);
  const pending = subtotals.filter((v) => v === null).length;
  const deposit = amount(advance);
  const balance = pending ? null : known - (deposit ?? 0n);
  const totalCost = items.reduce<bigint | null>((acc, i) => {
    const c = amount(i.cost);
    return acc === null || c === null ? null : acc + c * BigInt(unitsIn(i));
  }, 0n);
  const totalFees = items.reduce<bigint>((acc, i, n) => {
    const sale = subtotals[n];
    return !i.sellerId || sale === null
      ? acc
      : acc + (commissionFee(lineCommission(i), sale, unitsIn(i)) ?? 0n);
  }, 0n);
  const profit =
    pending || totalCost === null ? null : known - totalCost - totalFees;
  const chosen = customers.find((c) => String(c.id) === client);
  const canAdd = !initial || admin;
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const focusNew = useRef<number | null>(null);
  function addBlank() {
    const id = seq.current++;
    focusNew.current = id;
    I((prev) =>
      prev.length < 100
        ? [...prev, { id, name: "", quantity: "1", price: "", productId: null }]
        : prev,
    );
  }
  useEffect(() => {
    if (focusNew.current === null) return;
    document
      .querySelector<HTMLInputElement>(`[data-desc="${focusNew.current}"]`)
      ?.focus();
    focusNew.current = null;
  }, [items.length]);
  function addProduct(value: string) {
    const product = products.find((p) => p.id === Number(value));
    if (!product || !canAdd) return;
    const item: Line = {
      id: seq.current++,
      productId: product.id,
      name: (product.description
        ? product.name + " · " + product.description
        : product.name
      ).slice(0, 180),
      quantity: "1",
      price: product.currency === currency ? product.price : "",
      // Sugerencia del catálogo: se copia a la partida y puede cambiarse libremente.
      supplies: product.supplies.filter((x) => stockById.has(x.accessoryId)),
    };
    I((prev) => {
      const blank = prev.find(
        (i) =>
          !i.name &&
          !i.price &&
          !i.cost &&
          !i.widthMm &&
          !i.heightMm &&
          !i.sellerId &&
          !i.supplies?.length &&
          i.quantity === "1",
      );
      if (blank) return prev.map((i) => (i.id === blank.id ? item : i));
      return prev.length < 100 ? [...prev, item] : prev;
    });
  }
  async function persist(input: ReturnType<typeof orderSchema.parse>) {
    if (busy) return;
    B(true);
    E("");
    try {
      const r = initial
        ? await editOrder(initial.number, initial.revision, input)
        : await saveOrder(input);
      if (r.number) {
        const href = "/orders/" + r.number;
        if (initial) router.replace(href);
        else router.push(href);
        return;
      }
      E(r.error || "No se pudo guardar.");
    } catch {
      E("Comprueba la conexión y vuelve a intentarlo.");
    }
    B(false);
  }
  return (
    <>
    <form
      className={"order-workspace" + (initial ? " order-workspace-edit" : "")}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || review || sellerLine !== null) return;
        E("");
        const f = new FormData(e.currentTarget);
        key.current ||= crypto.randomUUID();
        const parsed = orderSchema.safeParse({
            key: key.current,
            advance,
            acceptCredit,
            method,
            customerId: client ? Number(client) : null,
            name: f.get("name") || "",
            phone: f.get("phone") || "",
            due,
            notes: f.get("notes"),
            installationDate,
            installed,
            currency,
            items: items.map((i) => ({ ...i, quantity: Number(i.quantity) })),
        });
        if (!parsed.success) {
          E("Revisa el nombre del cliente, los trabajos, los importes y las fechas.");
          return;
        }
        if (initial) void persist(parsed.data);
        else if (deposit === 0n) E("Deja el anticipo vacío o introduce un importe mayor que cero.");
        else setReview(parsed.data);
      }}
    >
      <div className="order-fields">
        <OrderSection
          number="01"
          title="Trabajos del pedido"
          icon={<Ruler size={17} aria-hidden />}
          detail="Una fila por trabajo. Pulsa Intro en el precio para añadir otra fila; los accesorios se abren con el botón de la caja."
          wide
        >
          <div className="order-toolbar">
            <label>
              Moneda
              <FormSelect
                aria-label="Moneda del pedido"
                disabled={!!initial && !admin}
                value={currency}
                onChange={(e) => U(e.target.value)}
              >
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </FormSelect>
            </label>
            {products.length > 0 && canAdd && (
              <label>
                Añadir desde catálogo
                <FormSelect
                  aria-label="Añadir desde catálogo"
                  value=""
                  onChange={(e) => addProduct(e.target.value)}
                >
                  <option value="">Seleccionar producto</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.currency}
                    </option>
                  ))}
                </FormSelect>
              </label>
            )}
            {canAdd && (
              <button
                type="button"
                className="order-add-line"
                disabled={items.length >= 100}
                onClick={addBlank}
              >
                <Plus size={16} aria-hidden /> Añadir fila
              </button>
            )}
            <small>
              Importes en {currency}. Cambiar la moneda no convierte lo escrito.
              Medidas en mm (ancho × alto).
            </small>
          </div>
          <div className="order-grid-wrap">
            <table className="order-grid">
              <thead>
                <tr>
                  <th className="og-n">#</th>
                  <th className="og-desc">Descripción</th>
                  <th className="og-num">Cant.</th>
                  <th className="og-num">Ancho</th>
                  <th className="og-num">Alto</th>
                  <th className="og-money">Precio u.</th>
                  {admin && <th className="og-money">Coste u.</th>}
                  <th className="og-money">Subtotal</th>
                  {admin && <th className="og-seller">Vendedor</th>}
                  {admin && <th className="og-comm">Comisión</th>}
                  <th className="og-tools" aria-label="Acciones" />
                </tr>
              </thead>
              {items.map((i, n) => {
                const isOpen = expanded.has(i.id);
                const nSupplies = i.supplies?.length ?? 0;
                const lineShort = (i.supplies ?? []).some((s) => {
                  const a = stockById.get(s.accessoryId);
                  return a && (requiredStock.get(s.accessoryId) ?? 0) > a.stock;
                });
                return (
                  <tbody key={i.id} data-open={isOpen || undefined}>
                    <tr className="og-row">
                      <td className="og-n">{n + 1}</td>
                      <td className="og-desc">
                        <input
                          required
                          maxLength={180}
                          data-desc={i.id}
                          aria-label={"Descripción de la fila " + (n + 1)}
                          value={i.name}
                          onChange={(e) => update(i.id, "name", e.target.value)}
                          placeholder="Ej. Puerta corrediza de aluminio"
                        />
                      </td>
                      <td className="og-num">
                        <input
                          disabled={!canAdd}
                          required
                          type="number"
                          min="1"
                          max="10000"
                          aria-label={"Cantidad de la fila " + (n + 1)}
                          value={i.quantity}
                          onChange={(e) => update(i.id, "quantity", e.target.value)}
                        />
                      </td>
                      <td className="og-num">
                        <input
                          type="number"
                          min="1"
                          max="100000"
                          aria-label={"Ancho (mm) de la fila " + (n + 1)}
                          value={i.widthMm ?? ""}
                          onChange={(e) =>
                            patch(i.id, {
                              widthMm: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          placeholder="mm"
                        />
                      </td>
                      <td className="og-num">
                        <input
                          type="number"
                          min="1"
                          max="100000"
                          aria-label={"Alto (mm) de la fila " + (n + 1)}
                          value={i.heightMm ?? ""}
                          onChange={(e) =>
                            patch(i.id, {
                              heightMm: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          placeholder="mm"
                        />
                      </td>
                      <td className="og-money">
                        <input
                          disabled={!canAdd}
                          inputMode="decimal"
                          pattern={moneyPattern}
                          aria-label={"Precio por unidad de la fila " + (n + 1)}
                          value={i.price}
                          onChange={(e) => update(i.id, "price", e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && canAdd && n === items.length - 1) {
                              e.preventDefault();
                              addBlank();
                            }
                          }}
                          placeholder="Por valorar"
                        />
                      </td>
                      {admin && (
                        <td className="og-money">
                          <input
                            inputMode="decimal"
                            pattern={moneyPattern}
                            aria-label={"Coste por unidad de la fila " + (n + 1)}
                            value={i.cost ?? ""}
                            onChange={(e) => patch(i.id, { cost: e.target.value })}
                            placeholder="Coste"
                          />
                        </td>
                      )}
                      <td className="og-money og-sub">{money(subtotals[n], currency)}</td>
                      {admin && (
                        <td className="og-seller">
                          <FormSelect
                            aria-label={"Vendedor de la fila " + (n + 1)}
                            value={String(i.sellerId ?? "")}
                            onChange={(e) => {
                              if (e.target.value === "new") {
                                setSellerError("");
                                setSellerLine(i.id);
                                return;
                              }
                              const seller = sellerOptions.find(
                                (s) => s.id === Number(e.target.value),
                              );
                              patch(i.id, {
                                sellerId: seller?.id ?? null,
                                commissionBps: seller?.bps ?? 0,
                                commissionKind: !seller || seller.kind === "PERCENT" ? "FIXED" : seller.kind,
                                commissionFixed: seller?.fixed ?? "",
                              });
                            }}
                          >
                            <option value="">Venta directa</option>
                            {sellerOptions
                              .filter((s) => s.active || s.id === i.sellerId)
                              .map((s) => (
                                <option value={s.id} key={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            {!initial && <option value="new">+ Crear vendedor…</option>}
                          </FormSelect>
                        </td>
                      )}
                      {admin && (
                        <td className="og-comm">
                          {i.sellerId ? (
                            <div className="og-comm-cell">
                              <FormSelect
                                aria-label={"Tipo de comisión de la fila " + (n + 1)}
                                value={i.commissionKind ?? "FIXED"}
                                onChange={(e) =>
                                  patch(i.id, { commissionKind: e.target.value as CommissionKind })
                                }
                              >
                                <option value="PERCENT">%</option>
                                <option value="FIXED">Fijo</option>
                                <option value="PER_UNIT">Por ud.</option>
                              </FormSelect>
                              {(i.commissionKind ?? "FIXED") === "PERCENT" ? (
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step=".01"
                                  aria-label={"Comisión (%) de la fila " + (n + 1)}
                                  value={(i.commissionBps ?? 0) / 100}
                                  onChange={(e) =>
                                    patch(i.id, {
                                      commissionBps: Math.round(100 * Number(e.target.value)),
                                    })
                                  }
                                />
                              ) : (
                                <input
                                  inputMode="decimal"
                                  pattern={moneyPattern}
                                  aria-label={"Comisión fija de la fila " + (n + 1)}
                                  value={i.commissionFixed ?? ""}
                                  onChange={(e) => patch(i.id, { commissionFixed: e.target.value })}
                                  placeholder="0,00"
                                />
                              )}
                            </div>
                          ) : (
                            <span className="og-none">—</span>
                          )}
                        </td>
                      )}
                      <td className="og-tools">
                        <button
                          type="button"
                          className="og-more"
                          aria-expanded={isOpen}
                          aria-label={"Detalles de la fila " + (n + 1)}
                          data-warn={lineShort || undefined}
                          onClick={() => toggle(i.id)}
                        >
                          <Boxes size={15} aria-hidden />
                          {nSupplies > 0 && <b>{nSupplies}</b>}
                          {isOpen ? (
                            <ChevronUp size={14} aria-hidden />
                          ) : (
                            <ChevronDown size={14} aria-hidden />
                          )}
                        </button>
                        {canAdd && items.length > 1 && (
                          <button
                            type="button"
                            className="og-del"
                            aria-label={"Quitar fila " + (n + 1)}
                            onClick={() => I((prev) => prev.filter((v) => v.id !== i.id))}
                          >
                            <Trash2 size={15} aria-hidden />
                          </button>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="og-extra">
                        <td colSpan={admin ? 11 : 8}>
                          <div className="og-extra-body">
                            {admin && <LineProfit line={i} currency={currency} />}
                            <ProductSuggestion
                              line={i}
                              product={products.find((p) => p.id === i.productId)}
                              known={stockById}
                              restore={(supplies) => patch(i.id, { supplies })}
                            />
                            <SupplyEditor
                              accessories={accessories}
                              value={i.supplies ?? []}
                              onChange={(supplies) => patch(i.id, { supplies })}
                              units={unitsIn(i)}
                              required={requiredStock}
                            />
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
              <tfoot>
                <tr>
                  <td />
                  <td className="og-total-label">Total</td>
                  <td className="og-num">{items.reduce((s, i) => s + unitsIn(i), 0)}</td>
                  <td colSpan={admin ? 4 : 3} />
                  <td className="og-money og-sub">
                    {pending === items.length ? "Por valorar" : money(known, currency)}
                  </td>
                  <td colSpan={admin ? 3 : 1} />
                </tr>
              </tfoot>
            </table>
          </div>
        </OrderSection>
        <div className="order-top">
        <OrderSection
          number="02"
          title="Cliente"
          icon={<UserRound size={17} aria-hidden />}
          detail="Selecciona un contacto del directorio o escribe uno nuevo."
        >
          {customers.length > 0 && (
            <label>
              Cliente del pedido
              <FormSelect
                aria-label="Cliente del pedido"
                disabled={Boolean(initial)}
                value={client}
                onChange={(e) => C(e.target.value)}
              >
                <option value="">Registrar cliente nuevo</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.phone ? " · " + c.phone : ""}
                  </option>
                ))}
              </FormSelect>
            </label>
          )}
          {chosen ? (
            <p className="order-contact">
              <b>{chosen.name}</b>
              <span>{chosen.phone || "Sin teléfono registrado"}</span>
            </p>
          ) : (
            <div className="order-inputs">
              <label>
                Nombre del cliente
                <input
                  required
                  maxLength={120}
                  name="name"
                  placeholder="Ej. Ana Martínez"
                />
              </label>
              <label>
                Teléfono <small>Opcional</small>
                <input
                  type="tel"
                  name="phone"
                  maxLength={60}
                  placeholder="Número de contacto"
                />
              </label>
            </div>
          )}
        </OrderSection>

        <OrderSection
          number="03"
          title="Entrega e instalación"
          icon={<CalendarDays size={17} aria-hidden />}
          detail="Puedes completar estos datos después."
        >
          <div className="order-inputs">
            <label>
              Entrega prevista
              <input
                value={due}
                onChange={(e) => setDue(e.target.value)}
                type="date"
              />
            </label>
            <label>
              Instalación prevista
              <input
                type="date"
                value={installationDate}
                onChange={(e) => setInstallationDate(e.target.value)}
              />
            </label>
            <label className="order-span">
              Notas
              <textarea
                defaultValue={initial?.notes || ""}
                name="notes"
                maxLength={2000}
                placeholder="Indicaciones para el taller o la entrega"
              />
            </label>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={installed}
              onChange={(e) => setInstalled(e.target.checked)}
            />{" "}
            Instalación completada
          </label>
        </OrderSection>

        {admin && !initial && (
          <OrderSection
            number="04"
            title="Anticipo inicial"
            icon={<Wallet size={17} aria-hidden />}
            detail="Opcional. Solo indica el dinero que ya recibiste del cliente."
          >
            <div className="order-inputs">
              <label>
                Importe recibido ({currency})
                <input
                  inputMode="decimal"
                  pattern={moneyPattern}
                  value={advance}
                  onChange={(e) => setAdvance(e.target.value)}
                  placeholder="0,00"
                />
              </label>
              <label>
                Forma de pago
                <FormSelect
                  aria-label="Forma de pago"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option>Efectivo</option>
                  <option>Transferencia</option>
                  <option>Otra</option>
                </FormSelect>
              </label>
            </div>
            {balance !== null && balance < 0n && (
              <label className="check">
                <input
                  type="checkbox"
                  required
                  checked={acceptCredit}
                  onChange={(e) => setAcceptCredit(e.target.checked)}
                />{" "}
                Guardar el excedente como saldo a favor
              </label>
            )}
          </OrderSection>
        )}
        </div>
      </div>

      <section
        className="order-summary"
        id={!initial ? "resumen-pedido" : undefined}
        aria-label="Resumen del pedido"
      >
        <div className="order-summary-head">
          <ClipboardList size={18} aria-hidden />
          <h2>Resumen del pedido</h2>
        </div>
        <div className="order-summary-body">
          <dl>
            <div>
              <dt>Partidas</dt>
              <dd>{items.length}</dd>
            </div>
            <div>
              <dt>Unidades de trabajo</dt>
              <dd>{items.reduce((sum, i) => sum + unitsIn(i), 0)}</dd>
            </div>
            <div>
              <dt>Moneda</dt>
              <dd>{currency}</dd>
            </div>
          </dl>
          <div className="order-total">
            <span>
              {pending === items.length
                ? "Total estimado"
                : pending
                  ? "Subtotal con precio"
                  : "Total del pedido"}
            </span>
            <strong>
              {pending === items.length
                ? "Por valorar"
                : money(known, currency)}
            </strong>
            {pending > 0 && (
              <small>
                {pending}{" "}
                {pending === 1 ? "partida sin precio" : "partidas sin precio"}
              </small>
            )}
          </div>
          {admin && (
            <dl className="order-profit-box">
              <div>
                <dt>Coste total</dt>
                <dd>
                  {totalCost === null ? "Faltan costes" : money(totalCost, currency)}
                </dd>
              </div>
              <div>
                <dt>Comisiones</dt>
                <dd>{money(totalFees, currency)}</dd>
              </div>
              <div className="order-profit-total">
                <dt>Ganancia estimada</dt>
                <dd data-neg={profit !== null && profit < 0n ? "" : undefined}>
                  {profit === null
                    ? pending
                      ? "Faltan precios"
                      : "Faltan costes"
                    : money(profit, currency)}
                </dd>
              </div>
            </dl>
          )}
          {admin && !initial && deposit !== null && deposit > 0n && (
            <dl>
              <div>
                <dt>Anticipo</dt>
                <dd>{money(deposit, currency)}</dd>
              </div>
              <div>
                <dt>
                  {balance !== null && balance < 0n
                    ? "Saldo a favor"
                    : "Saldo pendiente"}
                </dt>
                <dd>
                  {balance === null
                    ? "Por valorar"
                    : money(balance < 0n ? -balance : balance, currency)}
                </dd>
              </div>
            </dl>
          )}
          <div className="order-stock-summary">
            <b>
              <Boxes size={16} aria-hidden /> Almacén
            </b>
            {shortages.length > 0 ? (
              <div className="order-short-box">
                <b>
                  <CircleAlert size={16} aria-hidden /> Faltan en el almacén
                </b>
                <ul>
                  {shortages.map((a) => (
                    <li key={a.id}>
                      {a.name}: <strong>{a.qty} ud.</strong>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <small>
                {requiredStock.size
                  ? `${requiredStock.size} referencias con existencias suficientes.`
                  : "Sin accesorios seleccionados."}
              </small>
            )}
            <small>
              Al guardar el pedido, los accesorios se descuentan del almacén. Si
              lo cancelas, se devuelven.
            </small>
          </div>
          {error && (
            <p className="order-short-box" role="alert">
              {error}
            </p>
          )}
          <button className="primary order-save" disabled={busy} type="submit">
            {busy
              ? "Guardando…"
              : initial
                ? "Guardar cambios"
                : "Revisar pedido"}{" "}
            <ArrowRight size={17} aria-hidden />
          </button>
          {!initial && (
            <Link className="order-back" href="/orders">
              Volver a pedidos
            </Link>
          )}
        </div>
      </section>
    </form>
    {sellerLine !== null && (
      <WorkModal title="Nuevo vendedor" onDismiss={() => {
        if (!sellerBusy) setSellerLine(null);
      }} description="Se añadirá al directorio y quedará seleccionado en esta partida.">
        <form className="control-form" onSubmit={async (e) => {
          e.preventDefault();
          if (sellerBusy) return;
          const form = new FormData(e.currentTarget);
          setSellerBusy(true);
          setSellerError("");
          try {
            const result = await createOrderSeller(form);
            if (result.seller) {
              const seller = result.seller;
              setNewSellers((list) => [...list, seller]);
              patch(sellerLine, {
                sellerId: seller.id,
                commissionBps: seller.bps,
                commissionKind: seller.kind,
                commissionFixed: seller.fixed,
              });
              setSellerLine(null);
            } else setSellerError(result.error || "No se pudo crear el vendedor.");
          } catch {
            setSellerError("No se pudo crear el vendedor. Revisa la conexión.");
          } finally {
            setSellerBusy(false);
          }
        }}>
          <label>Nombre <input name="name" required maxLength={100} /></label>
          <label>Teléfono o perfil (opcional) <input name="contact" maxLength={120} /></label>
          <CommissionFields />
          {sellerError && <p role="alert" className="order-short-box">{sellerError}</p>}
          <button className="primary" disabled={sellerBusy}>
            {sellerBusy ? "Creando…" : "Crear y seleccionar"}
          </button>
        </form>
      </WorkModal>
    )}
    {review && (
      <WorkModal title="Revisar pedido" wide description="Confirma lo que se va a guardar. Puedes volver al formulario sin perder los datos."
        onDismiss={() => { if (!busy) { setReview(null); E(""); } }}>
        <OrderReview input={review} admin={admin} customer={chosen}
          accessories={stockById} sellers={sellerOptions} shortages={shortages} />
        {error && <p className="order-short-box" role="alert">{error}</p>}
        <div className="order-review-actions">
          <button type="button" disabled={busy} onClick={() => { setReview(null); E(""); }}>Volver a editar</button>
          <button type="button" className="primary" disabled={busy} onClick={() => void persist(review)}>
            {busy ? "Guardando…" : "Guardar pedido"}
          </button>
        </div>
      </WorkModal>
    )}
    </>
  );
}

const moneyPattern = "[0-9]{1,12}([.,][0-9]{1,2})?";
const validMoney = new RegExp("^" + moneyPattern + "$");
const amount = (raw?: string) =>
  raw && validMoney.test(raw) ? minor(raw) : null;
/** Comisión de una partida tal como está escrita en el formulario. */
function lineCommission(i: {
  commissionKind?: CommissionKind;
  commissionBps?: number;
  commissionFixed?: string;
}): Commission {
  return {
    kind: i.commissionKind ?? "FIXED",
    bps: i.commissionBps ?? 0,
    minor: amount(i.commissionFixed) ?? 0n,
  };
}
function unitsIn(i: Line) {
  const n = Number(i.quantity);
  return Number.isInteger(n) && n > 0 && n <= 10000 ? n : 0;
}
function lineTotal(i: Line) {
  const p = amount(i.price);
  return p !== null && unitsIn(i) ? p * BigInt(unitsIn(i)) : null;
}
function OrderSection({
  number,
  title,
  detail,
  icon,
  children,
  wide = false,
}: {
  number: string;
  title: string;
  detail: string;
  icon: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={"order-section" + (wide ? " order-section-wide" : "")}>
      <div className="order-section-head">
        <span className="order-section-number">{number}</span>
        <div>
          <h2>
            {icon}
            {title}
          </h2>
          <p>{detail}</p>
        </div>
      </div>
      <div className="order-section-body">{children}</div>
    </section>
  );
}
function LineProfit({ line: i, currency }: { line: Line; currency: string }) {
  const sale = lineTotal(i),
    cost = amount(i.cost);
  if (sale === null || (!i.sellerId && cost === null)) return null;
  const fee = commissionFee(lineCommission(i), sale, unitsIn(i)) ?? 0n;
  return (
    <p className="order-profit">
      {i.sellerId && (
        <>
          Comisión: <b>{money(fee, currency)}</b> ·{" "}
        </>
      )}
      Ganancia estimada:{" "}
      <b>
        {cost === null
          ? "Coste pendiente"
          : money(sale - cost * BigInt(unitsIn(i)) - fee, currency)}
      </b>
    </p>
  );
}

function OrderReview({
  input,
  customer,
  admin,
  sellers,
  accessories,
  shortages,
}: {
  input: ReturnType<typeof orderSchema.parse>;
  customer?: { name: string; phone: string | null };
  admin: boolean;
  sellers: { id: number; name: string }[];
  accessories: Map<number, { name: string }>;
  shortages: { id: number; name: string; qty: number }[];
}) {
  const format = (n: bigint | null, pending = "Por valorar") =>
    n === null ? pending : money(n, input.currency);
  const date = (day?: string) => day ? day.split("-").reverse().join("/") : "Sin fecha";
  const parts = input.items.map((item) => {
    const price = amount(item.price), unitCost = amount(item.cost);
    const qty = BigInt(item.quantity);
    const sale = price === null ? null : price * qty;
    const cost = unitCost === null ? null : unitCost * qty;
    const commission = lineCommission(item);
    const fee = !item.sellerId ? 0n : commissionFee(commission, sale, item.quantity);
    return { item, price, unitCost, sale, cost, fee,
      profit: sale === null || cost === null || fee === null ? null : sale - cost - fee };
  });
  const sum = (field: "sale" | "cost" | "fee" | "profit") =>
    parts.reduce<bigint | null>((total, part) => {
      const value = part[field];
      return total === null || value === null ? null : total + value;
    }, 0n);
  const sale = sum("sale"), advance = amount(input.advance) ?? 0n;
  const balance = sale === null ? null : sale - advance;
  return (
    <div className="order-review">
      <section className="order-part">
        <h3>Cliente y entrega</h3>
        <dl>
          <div><dt>Cliente</dt><dd>{customer?.name ?? input.name}</dd></div>
          <div><dt>Teléfono</dt><dd>{(customer ? customer.phone : input.phone) || "Sin teléfono"}</dd></div>
          <div><dt>Entrega</dt><dd>{date(input.due)}</dd></div>
          <div><dt>Instalación</dt><dd>{date(input.installationDate)}{input.installed ? " · completada" : ""}</dd></div>
        </dl>
        {input.notes && <p><b>Notas:</b> {input.notes}</p>}
      </section>
      <section>
        <h3>Trabajos del pedido</h3>
        <ol className="order-review-parts">
          {parts.map(({ item, price, unitCost, sale, cost, fee, profit }, index) => (
            <li key={index} className="order-part">
              <h4>{index + 1}. {item.name}</h4>
              <small>{item.quantity} ud.{(item.widthMm || item.heightMm) && (
                <> · {item.widthMm ?? "—"} × {item.heightMm ?? "—"} mm (ancho × alto)</>
              )}</small>
              <dl>
                <div><dt>Precio unitario</dt><dd>{format(price)}</dd></div>
                <div><dt>Subtotal de venta</dt><dd>{format(sale)}</dd></div>
                {admin && <>
                  <div><dt>Coste unitario</dt><dd>{format(unitCost, "Pendiente")}</dd></div>
                  <div><dt>Coste de la partida</dt><dd>{format(cost, "Pendiente")}</dd></div>
                  <div><dt>Vendedor</dt><dd>{sellers.find((s) => s.id === item.sellerId)?.name ?? "Venta directa"}</dd></div>
                  <div><dt>Comisión ({commissionLabel(lineCommission(item), input.currency)})</dt><dd>{format(fee)}</dd></div>
                  <div><dt>Ganancia estimada</dt><dd>{format(profit, "Falta precio o coste")}</dd></div>
                </>}
              </dl>
              {item.supplies.length > 0 && (
                <small><b>Accesorios:</b> {item.supplies.map(({ accessoryId, perUnit }) =>
                  `${accessories.get(accessoryId)?.name ?? "Accesorio"}: ${perUnit * item.quantity} ud.`
                ).join(" · ")}</small>
              )}
            </li>
          ))}
        </ol>
        {shortages.length > 0 && (
          <p className="order-short-box"><b>Faltantes para facturar:</b> {shortages.map((s) => `${s.name}: ${s.qty} ud.`).join(" · ")}.</p>
        )}
      </section>
      <section className="order-part">
        <h3>Totales en {input.currency}</h3>
        <dl>
          <div><dt>Total de venta</dt><dd>{format(sale)}</dd></div>
          {admin && <>
            <div><dt>Coste total</dt><dd>{format(sum("cost"), "Costes pendientes")}</dd></div>
            <div><dt>Comisiones a vendedores</dt><dd>{format(sum("fee"))}</dd></div>
            <div><dt>Ganancia estimada del taller</dt><dd>{format(sum("profit"), "Faltan precios o costes")}</dd></div>
            <div><dt>Anticipo{advance > 0n ? " · " + input.method : ""}</dt><dd>{format(advance)}</dd></div>
            <div><dt>{balance !== null && balance < 0n ? "Saldo a favor" : "Saldo por cobrar"}</dt>
              <dd>{format(balance !== null && balance < 0n ? -balance : balance)}</dd></div>
          </>}
        </dl>
        {admin && <small>Ganancia estimada = venta − costes indicados − comisiones. El anticipo reduce el saldo por cobrar, no la ganancia.</small>}
      </section>
    </div>
  );
}
