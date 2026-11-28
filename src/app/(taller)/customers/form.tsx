"use client";
import { CloseOnSuccess, WorkModal } from "@/components/work-modal";
import { useActionState } from "react";
import { saveCustomer } from "./actions";
export function CustomerForm({
  c,
}: {
  c?: {
    id: number;
    name: string;
    phone: string | null;
    address: string | null;
    notes: string | null;
  };
}) {
  const [msg, act, busy] = useActionState(saveCustomer, "");
  return (
    <WorkModal title={c ? "Editar contacto" : "Nuevo cliente"} primary={!c}>
      <form className="edit" action={act}>
        <CloseOnSuccess when={msg === "Cliente guardado."} />
        <input type="hidden" name="id" defaultValue={c?.id} />
        <div className="pair">
          <label>
            Nombre
            <input
              name="name"
              maxLength={120}
              defaultValue={c?.name}
              required
            />
          </label>
          <label>
            Teléfono (opcional)
            <input
              type="tel"
              name="phone"
              maxLength={60}
              defaultValue={c?.phone || ""}
            />
          </label>
        </div>
        <label>
          Dirección (opcional)
          <input
            name="address"
            defaultValue={c?.address || ""}
            maxLength={300}
          />
        </label>
        <label>
          Notas (opcional)
          <textarea
            name="notes"
            maxLength={1200}
            defaultValue={c?.notes || ""}
          />
        </label>
        <button disabled={busy}>Guardar cliente</button>
        <small role="status">{msg}</small>
      </form>
    </WorkModal>
  );
}
