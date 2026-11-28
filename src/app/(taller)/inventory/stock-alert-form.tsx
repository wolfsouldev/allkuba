"use client";
import { useState } from "react";
import { CloseOnSuccess } from "@/components/work-modal";
import { manage } from "./actions";

export function StockAlertForm({
  id,
  stock,
  threshold,
}: {
  id: number;
  stock: number;
  threshold: number | null;
}) {
  const [enabled, setEnabled] = useState(threshold !== null);
  const [value, setValue] = useState(String(threshold ?? 0));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = enabled && value !== "" && stock <= Number(value);
  return (
    <form
      className="control-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const f = new FormData();
        f.set("op", "stock-alert");
        f.set("id", String(id));
        f.set("stockAlertAt", enabled ? value : "");
        setBusy(true);
        setMessage("");
        try {
          const result = await manage("", f);
          setMessage(
            result === "Guardado."
              ? enabled
                ? "Mínimo de stock guardado."
                : "Alerta desactivada."
              : result,
          );
        } catch {
          setMessage("No se pudo guardar la alerta. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <CloseOnSuccess
        when={message === "Mínimo de stock guardado." || message === "Alerta desactivada."}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          disabled={busy}
          onChange={(e) => {
            setEnabled(e.target.checked);
            setMessage("");
          }}
        />{" "}
        Activar aviso de stock
      </label>
      {enabled && (
        <label>
          Mínimo de stock
          <input
            type="number"
            min="0"
            max="1000000"
            step="1"
            required
            value={value}
            disabled={busy}
            onChange={(e) => {
              setValue(e.target.value);
              setMessage("");
            }}
          />
        </label>
      )}
      <small>
        Se activa cuando las existencias son iguales o inferiores al mínimo. Usa
        0 para que solo avise cuando se agote.
      </small>
      <p className={active ? "inventory-alert" : undefined}>
        <b>Disponible: {stock} ud.</b>
        {active ? " · La alerta aparecerá en la campana." : ""}
      </p>
      <button className="primary" type="submit" disabled={busy}>
        {busy ? "Guardando…" : "Guardar alerta"}
      </button>
      {message && <small role="status">{message}</small>}
    </form>
  );
}
