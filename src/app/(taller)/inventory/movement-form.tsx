"use client";

import { useRef, useState } from "react";
import { FormSelect } from "@/components/form-select";
import { manualMoves, type ManualMoveKind } from "@/lib/inventory";
import { CloseOnSuccess } from "@/components/work-modal";
import { manage } from "./actions";

export function InventoryMovement({
  id,
  stock,
}: {
  id: number;
  stock: number;
}) {
  const [kind, setKind] = useState<ManualMoveKind>("ENTRY");
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef("");
  const delta = Number(quantity) * manualMoves[kind].sign;
  const next = stock + delta;
  const invalid =
    !Number.isInteger(Number(quantity)) || Number(quantity) < 1 || next < 0;
  return (
    <form
      className="control-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || invalid) return;
        const form = e.currentTarget,
          f = new FormData(form);
        setBusy(true);
        setMessage("");
        try {
          key.current ||= crypto.randomUUID();
          f.set("requestKey", key.current);
          f.set("op", "movement");
          f.set("id", String(id));
          f.set("kind", kind);
          const result = await manage("", f);
          if (result === "Guardado.") {
            key.current = "";
            setQuantity("");
            form.reset();
            setMessage("Movimiento registrado.");
          } else setMessage(result);
        } catch {
          setMessage(
            "No se pudo confirmar el movimiento. Puedes reintentar sin duplicarlo.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <CloseOnSuccess when={message === "Movimiento registrado."} />
      <label>
        Tipo de movimiento
        <FormSelect
          aria-label="Tipo de movimiento"
          value={kind}
          disabled={busy}
          onChange={(e) => setKind(e.target.value as ManualMoveKind)}
        >
          {Object.entries(manualMoves).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </FormSelect>
      </label>
      <label>
        Unidades
        <input
          name="qty"
          type="number"
          min="1"
          max="1000000"
          step="1"
          required
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          disabled={busy}
        />
      </label>
      <dl className="inventory-preview">
        <div>
          <dt>Disponible</dt>
          <dd>{stock} ud.</dd>
        </div>
        <div>
          <dt>Quedarán</dt>
          <dd>{quantity && !invalid ? `${next} ud.` : "—"}</dd>
        </div>
      </dl>
      {quantity && next < 0 && (
        <p className="inventory-alert" role="status">
          No hay unidades suficientes para esa salida.
        </p>
      )}
      {kind === "WRITE_OFF" && (
        <small>
          La baja retira unidades. La referencia y su historial se conservan.
        </small>
      )}
      <label>
        Motivo
        <textarea
          name="reason"
          maxLength={200}
          required
          rows={2}
          placeholder="Ej. Escuadras dañadas tras el conteo"
          disabled={busy}
        />
      </label>
      <button type="submit" className="primary" disabled={busy || invalid}>
        {busy ? "Registrando…" : "Registrar movimiento"}
      </button>
      {message && <small role="status">{message}</small>}
    </form>
  );
}
