"use client";
import {FormSelect} from "@/components/form-select";
import { useState } from "react";
import { states } from "@/lib/orders";
import { CloseOnSuccess } from "@/components/work-modal";
import { changeStatus } from "../actions";
export function StatusForm({
  number,
  status,
  admin,
}: {
  number: number;
  status: string;
  admin: boolean;
}) {
  const [busy, B] = useState(false),
    [msg, M] = useState("");
  return (
    <form
      className="filters"
      onSubmit={async (e) => {
        e.preventDefault();
        const next = String(new FormData(e.currentTarget).get("status"));
        if (
          next === "CANCELLED" &&
          !confirm("¿Cancelar este pedido? El historial se conservará.")
        )
          return;
        B(true);
        try {
          M((await changeStatus(number, next)) || "Estado guardado.");
        } catch {
          M("No se pudo guardar. Comprueba la conexión.");
        }
        B(false);
      }}
    >
      <CloseOnSuccess when={msg === "Estado guardado."} />
      <FormSelect
        aria-label="Estado del pedido"
        name="status"
        defaultValue={status}
      >
        {Object.entries(states)
          .filter(([k]) => k !== "CANCELLED" || admin || status === k)
          .map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
      </FormSelect>
      <button disabled={busy || (status === "CANCELLED" && !admin)}>
        Guardar estado
      </button>
      <small role="status">{msg}</small>
    </form>
  );
}
