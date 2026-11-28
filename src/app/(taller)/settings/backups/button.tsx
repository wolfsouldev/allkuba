"use client";
import { useState } from "react";
import { createCopy } from "./actions";
export function CopyButton() {
  const [msg, M] = useState(""),
    [busy, B] = useState(false);
  return (
    <>
      <button
        className="primary"
        disabled={busy}
        onClick={async () => {
          B(true);
          try {
            M(await createCopy());
          } catch {
            M("No se pudo solicitar la copia.");
          }
          B(false);
        }}
      >
        {busy ? "Copiando…" : "Crear copia completa"}
      </button>
      <small role="status">{msg}</small>
    </>
  );
}
