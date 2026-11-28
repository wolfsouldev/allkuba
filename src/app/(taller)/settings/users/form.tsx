"use client";
import { useActionState } from "react";
import { CloseOnSuccess } from "@/components/work-modal";
import { addWorker } from "./actions";
export function Worker() {
  const [msg, action, busy] = useActionState(addWorker, "");
  return (
    <form className="edit paper" action={action}>
      <CloseOnSuccess when={msg === "Trabajador creado."} />
      <h2>Crear trabajador</h2>
      <label>
        Nombre
        <input name="name" required />
      </label>
      <label>
        Usuario
        <input name="username" required pattern="[a-zA-Z0-9_.]{3,30}" />
      </label>
      <label>
        Contraseña inicial
        <input
          name="password"
          autoComplete="new-password"
          type="password"
          required
          minLength={12}
          maxLength={128}
        />
      </label>
      <button className="primary" disabled={busy}>
        Crear cuenta
      </button>
      <p role="status">{msg}</p>
    </form>
  );
}
