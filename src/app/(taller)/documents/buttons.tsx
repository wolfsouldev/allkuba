"use client";
import { useState, useRef } from "react";
import { issue } from "./actions";
export function Emit({
  order,
  payment,
  invoice = false,
}: {
  order?: number;
  payment?: number;
  invoice?: boolean;
}) {
  const [id, S] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    key = useRef("");
  return id ? (
    <a href={"/api/documents/" + id} download>
      Descargar PDF
    </a>
  ) : (
    <>
      <button
        disabled={busy}
        onClick={async () => {
          if (
            invoice &&
            !confirm(
              "¿Emitir la factura? El pedido quedará cerrado para edición.",
            )
          )
            return;
          B(true);
          try {
            key.current ||= crypto.randomUUID();
            const r = await issue(
              key.current,
              order || null,
              payment || null,
              undefined,
              invoice,
            );
            if (r.id) S(r.id);
            else M(r.error || "No se pudo emitir.");
          } catch {
            M("No hay conexión. Vuelve a intentarlo.");
          }
          B(false);
        }}
      >
        {busy
          ? "Generando…"
          : invoice
            ? "Emitir factura"
            : payment
              ? "Emitir recibo"
              : "Emitir presupuesto"}
      </button>
      <small role="status">{msg}</small>
    </>
  );
}
export function Share({ id, code }: { id: string; code: string }) {
  const [msg, M] = useState("");
  return (
    <button
      onClick={async () => {
        try {
          if (!navigator.canShare) {
            M("Descarga el PDF y adjúntalo en WhatsApp.");
            return;
          }
          const r = await fetch("/api/documents/" + id);
          if (!r.ok) throw Error();
          const file = new File([await r.blob()], code + ".pdf", {
            type: "application/pdf",
          });
          if (navigator.canShare({ files: [file] }))
            await navigator.share({ files: [file], title: code });
          else M("Descarga el PDF y adjúntalo en WhatsApp.");
        } catch (e) {
          if ((e as Error).name !== "AbortError")
            M("Descarga el PDF para compartirlo manualmente.");
        }
      }}
    >
      {msg || "Compartir PDF"}
    </button>
  );
}
