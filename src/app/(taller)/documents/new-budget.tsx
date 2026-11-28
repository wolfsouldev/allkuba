"use client";
import { WorkModal } from "@/components/work-modal";
import { FormSelect } from "@/components/form-select";
import { useRef, useState } from "react";
import { issue } from "./actions";
import { currencies } from "@/lib/orders";
export function NewBudget() {
  const [busy, B] = useState(false),
    [msg, M] = useState(""),
    [url, U] = useState(""),
    [count, C] = useState(1),
    key = useRef("");
  return (
    <WorkModal
      title="Presupuesto sin crear pedido"
      label="Nuevo presupuesto"
      primary
      wide
    >
      <form
        className="edit"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          B(true);
          try {
            key.current ||= crypto.randomUUID();
            const r = await issue(key.current, null, null, {
              key: key.current,
              name: f.get("name"),
              customerId: null,
              phone: "",
              currency: f.get("currency"),
              due: "",
              notes: f.get("notes"),
              items: f.getAll("work").map((name, i) => ({
                name,
                quantity: Number(f.getAll("quantity")[i]),
                price: f.getAll("price")[i],
              })),
            });
            if (r.id) {
              U("/api/documents/" + r.id);
              M("Presupuesto emitido.");
              form.reset();
              C(1);
              key.current = "";
            } else M(r.error || "Revisa los datos.");
          } catch {
            M("No se pudo emitir el documento.");
          }
          B(false);
        }}
      >
        <label>
          Cliente
          <input name="name" required />
        </label>
        <label>
          Moneda
          <FormSelect name="currency">
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormSelect>
        </label>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="line">
            <label>
              Trabajo
              <input name="work" required />
            </label>
            <label>
              Cantidad
              <input
                type="number"
                name="quantity"
                min="1"
                max="10000"
                defaultValue="1"
                required
              />
            </label>
            <label>
              Precio unitario
              <input inputMode="decimal" name="price" required />
            </label>
          </div>
        ))}
        <button
          type="button"
          disabled={count >= 100}
          onClick={() => C(count + 1)}
        >
          Añadir línea
        </button>
        <label>
          Observaciones
          <textarea name="notes" />
        </label>
        <button className="primary" disabled={busy}>
          Emitir presupuesto independiente
        </button>
        <small role="status">{msg}</small>
        {url && (
          <a href={url} download>
            Descargar presupuesto
          </a>
        )}
      </form>
    </WorkModal>
  );
}
