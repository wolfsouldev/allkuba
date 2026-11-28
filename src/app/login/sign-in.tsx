"use client";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
export function Login() {
  const [error, set] = useState(""),
    [busy, wait] = useState(false),
    [show, toggle] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const f = new FormData(e.currentTarget);
        wait(true);
        set("");
        try {
          const r = await fetch("/api/auth/sign-in/username", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(f)),
          });
          const data = await r.json().catch(() => null);
          if (r.ok) {
            // Wait for Better Auth to persist the session cookie before navigating.
            const session = await fetch("/api/auth/get-session", {
              cache: "no-store",
            });
            if (session.ok && (await session.json().catch(() => null))?.user) {
              location.replace("/");
              return;
            }
            set(
              "La sesión no quedó guardada en este navegador. Recarga la página e inténtalo otra vez.",
            );
          } else if (r.status === 429) {
            set("Demasiados intentos. Espera un momento.");
          } else if (r.status === 401) {
            set(
              "Usuario o contraseña incorrectos. Comprueba también las mayúsculas del usuario.",
            );
          } else if (r.status === 403) {
            set(
              "Esta dirección no está autorizada para iniciar sesión. Usa una de las direcciones configuradas para el taller.",
            );
          } else {
            set(
              `No se pudo iniciar sesión (${r.status}). ${data?.message || "Inténtalo de nuevo."}`,
            );
          }
        } catch {
          set("No hay conexión con el servidor. Inténtalo de nuevo.");
        }
        wait(false);
      }}
    >
      <label>
        Nombre de usuario
        <input
          required
          name="username"
          autoComplete="username"
          placeholder="Tu usuario"
        />
      </label>
      <label>
        Contraseña
        <span className="pwd">
          <input
            required
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Tu contraseña"
          />
          <button
            type="button"
            aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
            onClick={() => toggle(!show)}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary full" disabled={busy}>
        {busy ? "Entrando…" : "Entrar al taller"} <ArrowRight size={17} />
      </button>
    </form>
  );
}
