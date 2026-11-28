"use client";
import { useActionState } from "react";
import { CloseOnSuccess } from "@/components/work-modal";
import { manage } from "./actions";
export function Control({
  op,
  id,
  children,
  label,
}: {
  op: string;
  id?: number;
  children?: React.ReactNode;
  label: string;
}) {
  const [msg, action, busy] = useActionState(manage, "");
  return (
    <form
      className="control-form"
      action={action}
      onSubmit={(e) => {
        if (
          op === "removeSeller" &&
          !confirm(
            "¿Retirar este vendedor? Si tiene ventas se archivará para conservar su historial.",
          )
        )
          e.preventDefault();
      }}
    >
      <CloseOnSuccess when={msg === "Guardado."} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="id" value={id ?? ""} />
      {children}
      <button disabled={busy}>{busy ? "Guardando…" : label}</button>
      <small role="status">{msg}</small>
    </form>
  );
}
