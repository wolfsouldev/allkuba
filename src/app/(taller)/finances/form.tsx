"use client";
import {FormSelect} from "@/components/form-select";
import { useState, useRef } from "react";
import { currencies } from "@/lib/orders";
import { cats, kinds } from "@/lib/ledger";
import { CloseOnSuccess } from "@/components/work-modal";
import { postMovement, reverse } from "./actions";
export function MovementForm({
  orders,
  day,
  selected,
  categories,
}: {
  orders: { number: number; name: string; currency: string }[];
  day: string;
  selected: string;
  categories: string[];
}) {
  const [kind, K] = useState(selected ? "PAYMENT" : "EXPENSE"),
    [ord, O] = useState(selected),
    [cur, C] = useState(
      orders.find((o) => String(o.number) === selected)?.currency || "USD",
    ),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    key = useRef("");
  const target = orders.find((o) => String(o.number) === ord);
  return (
    <form
      className="paper edit"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const f = e.currentTarget,
          d = Object.fromEntries(new FormData(f));
        B(true);
        try {
          key.current ||= crypto.randomUUID();
          const error = await postMovement({
            ...d,
            baseRate: d.baseRate || "",
            orderRate: d.orderRate || "",
            category: d.category || "",
            kind,
            order: ord,
            currency: cur,
            confirm: d.confirm === "on",
            key: key.current,
          });
          if (!error) {
            key.current = "";
            f.reset();
          }
          M(error || "Movimiento guardado.");
        } catch {
          M("Comprueba tu conexión y vuelve a intentar.");
        }
        B(false);
      }}
    >
      <CloseOnSuccess when={msg === "Movimiento guardado."} />
      <h2>Registrar movimiento</h2>
      <div className="pair">
        <label>
          Tipo de movimiento
          <FormSelect
            value={kind}
            onChange={(e) => {
              K(e.target.value);
              if (e.target.value === "INCOME") O("");
            }}
          >
            {Object.entries(kinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </FormSelect>
        </label>
        {kind !== "INCOME" && (
          <label>
            Pedido
            <FormSelect
              value={ord}
              onChange={(e) => O(e.target.value)}
              required={kind !== "EXPENSE"}
            >
              <option value="">
                {kind === "EXPENSE" ? "Gasto general" : "Seleccionar pedido"}
              </option>
              {orders.map((o) => (
                <option key={o.number} value={o.number}>
                  #{o.number} · {o.name} · {o.currency}
                </option>
              ))}
            </FormSelect>
          </label>
        )}
      </div>
      <div className="pair">
        <label>
          Importe
          <input
            name="amount"
            required
            inputMode="decimal"
            placeholder="0,00"
          />
        </label>
        <label>
          Moneda
          <FormSelect value={cur} onChange={(e) => C(e.target.value)}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormSelect>
        </label>
      </div>
      {cur !== "USD" && (
        <label>
          {cur} por 1 USD{" "}
          {target?.currency === "USD" ? "(obligatoria)" : "(opcional)"}
          <input
            inputMode="decimal"
            name="baseRate"
            required={target?.currency === "USD"}
          />
        </label>
      )}
      {target && target.currency !== cur && target.currency !== "USD" && (
        <label>
          {cur} por 1 {target.currency}
          <input name="orderRate" required inputMode="decimal" />
        </label>
      )}
      <div className="pair">
        <label>
          Fecha
          <input type="date" required name="day" defaultValue={day} />
        </label>
        <label>
          Forma de pago
          <FormSelect name="method">
            <option>Efectivo</option>
            <option>Transferencia</option>
            <option>Otra</option>
          </FormSelect>
        </label>
      </div>
      {kind === "EXPENSE" && (
        <label>
          Categoría
          <input
            list="categories"
            name="category"
            placeholder="Seleccionar o escribir"
          />
          <datalist id="categories">
            {[...new Set([...cats, ...categories])].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
        </label>
      )}
      <label>
        Descripción (opcional)
        <input name="description" maxLength={240} />
      </label>
      {kind === "PAYMENT" && (
        <label className="check">
          <input type="checkbox" name="confirm" /> Aceptar saldo a favor si
          supera la deuda
        </label>
      )}
      <button className="primary" disabled={busy}>
        Guardar movimiento
      </button>
      <span role="status">{msg}</span>
    </form>
  );
}
export function Undo({ id }: { id: number }) {
  const [msg, M] = useState("");
  return (
    <>
      <button
        onClick={async () => {
          if (confirm("¿Anular este movimiento? Se conservará el original."))
            try {
              M(await reverse(id));
            } catch {
              M("No se pudo anular.");
            }
        }}
      >
        Anular
      </button>
      <small>{msg}</small>
    </>
  );
}
