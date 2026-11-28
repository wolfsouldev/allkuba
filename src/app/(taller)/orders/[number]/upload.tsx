"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CloseOnSuccess } from "@/components/work-modal";
export function Upload({ number }: { number: number }) {
  const r = useRouter(),
    [busy, B] = useState(false),
    [msg, M] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          file = new FormData(form).get("file");
        if (!(file instanceof File)) return;
        if (file.size > 8388608) {
          M("El límite por archivo es de 8 MB.");
          return;
        }
        B(true);
        try {
          const res = await fetch(
            "/api/uploads?" +
              new URLSearchParams({ order: String(number), name: file.name }),
            { method: "POST", body: file },
          );
          if (res.ok) {
            M("Archivo guardado.");
            form.reset();
            r.refresh();
          } else M((await res.json()).error);
        } catch {
          M("No se pudo subir el archivo. Comprueba la conexión.");
        }
        B(false);
      }}
    >
      <CloseOnSuccess when={msg === "Archivo guardado."} />
      <label>
        Foto o plano (hasta 8 MB)
        <input
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
        />
      </label>
      <button disabled={busy}>{busy ? "Subiendo…" : "Adjuntar archivo"}</button>
      <small role="status">{msg}</small>
    </form>
  );
}
