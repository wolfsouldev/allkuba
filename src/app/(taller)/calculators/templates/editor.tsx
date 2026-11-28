"use client";
import { CloseOnSuccess, WorkModal } from "@/components/work-modal";
import { FormSelect } from "@/components/form-select";
import { useState } from "react";
import { saveTemplate, saveCut } from "./actions";
import { cutList } from "@/lib/cuts";
const empty = {
  name: "",
  ref: "",
  axis: "Ancho",
  quantity: 1,
  divisor: 1,
  adjustment: 0,
  bar: 6000,
  kerf: 0,
};
export type Template = {
  id: number;
  name: string;
  verified: boolean;
  parts: (typeof empty)[];
};
export function Editor({ t }: { t?: Template }) {
  const [parts, P] = useState(t?.parts || [{ ...empty }]),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  return (
    <WorkModal
      title={t ? "Editar plantilla" : "Crear plantilla"}
      wide
      primary={!t}
    >
      <form
        className="edit"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          B(true);
          try {
            M(
              await saveTemplate(t?.id || null, {
                name: f.get("name"),
                verified: f.has("verified"),
                parts,
              }),
            );
          } catch {
            M("No se pudo guardar.");
          }
          B(false);
        }}
      >
        <CloseOnSuccess when={msg === "Plantilla guardada."} />
        <label>
          Nombre de la plantilla
          <input required name="name" defaultValue={t?.name} />
        </label>
        <small>
          Longitud de cada pieza = dimensión de referencia ÷ divisor + ajuste en
          mm. Introduce los valores reales del sistema que usas.
        </small>
        {parts.map((p, i) => (
          <fieldset key={i} className="part">
            <legend>Pieza {i + 1}</legend>
            {Object.entries({
              name: "Nombre",
              ref: "Referencia del perfil",
              axis: "Dimensión de referencia",
              quantity: "Cantidad",
              divisor: "Divisor",
              adjustment: "Ajuste (mm)",
              bar: "Largo comercial (mm)",
              kerf: "Espesor del corte (mm)",
            }).map(([k, label]) => {
              const key = k as keyof typeof empty;
              function update(v: string) {
                P(
                  parts.map((r, n) =>
                    n === i
                      ? {
                          ...r,
                          [key]: typeof empty[key] === "number" ? Number(v) : v,
                        }
                      : r,
                  ),
                );
              }
              return (
                <label key={k}>
                  {label}
                  {key === "axis" ? (
                    <FormSelect
                      value={p.axis}
                      onChange={(e) => update(e.target.value)}
                    >
                      <option>Ancho</option>
                      <option>Alto</option>
                    </FormSelect>
                  ) : (
                    <input
                      required
                      type={typeof empty[key] === "number" ? "number" : "text"}
                      step="any"
                      value={p[key]}
                      onChange={(e) => update(e.target.value)}
                    />
                  )}
                </label>
              );
            })}
            {parts.length > 1 && (
              <button
                type="button"
                onClick={() => P(parts.filter((_, n) => n !== i))}
              >
                Quitar pieza
              </button>
            )}
          </fieldset>
        ))}
        <button type="button" onClick={() => P([...parts, { ...empty }])}>
          Añadir pieza
        </button>
        <label className="check">
          <input type="checkbox" name="verified" /> Confirmo que el carpintero
          comprobó estas fórmulas y holguras.
        </label>
        <button disabled={busy}>Guardar plantilla</button>
        <small role="status">{msg}</small>
      </form>
    </WorkModal>
  );
}
export function UseTemplate({
  t,
  orders,
}: {
  t: Template;
  orders: { number: number; name: string }[];
}) {
  const [width, W] = useState(""),
    [height, H] = useState(""),
    [order, O] = useState(""),
    [msg, M] = useState(""),
    [busy, B] = useState(false);
  let lines: string[] = [];
  let error = "";
  if (width && height)
    try {
      lines = cutList(t.parts, Number(width), Number(height));
    } catch (e) {
      error = (e as Error).message;
    }
  return (
    <>
      <div className="pair">
        <label>
          Ancho (mm)
          <input
            type="number"
            min="0"
            step="any"
            value={width}
            onChange={(e) => W(e.target.value)}
          />
        </label>
        <label>
          Alto (mm)
          <input
            type="number"
            min="0"
            step="any"
            value={height}
            onChange={(e) => H(e.target.value)}
          />
        </label>
      </div>
      {error && <p>{error}</p>}
      {lines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      {!!lines.length && (
        <>
          <label>
            Guardar lista
            <FormSelect value={order} onChange={(e) => O(e.target.value)}>
              <option value="">Como nota independiente</option>
              {orders.map((o) => (
                <option key={o.number} value={o.number}>
                  Pedido #{o.number} · {o.name}
                </option>
              ))}
            </FormSelect>
          </label>
          <button
            disabled={busy}
            onClick={async () => {
              B(true);
              try {
                M(
                  await saveCut(
                    t.id,
                    Number(width),
                    Number(height),
                    Number(order) || null,
                  ),
                );
              } catch {
                M("No se pudo guardar.");
              }
              B(false);
            }}
          >
            Guardar lista de piezas
          </button>
        </>
      )}
      <small role="status">{msg}</small>
    </>
  );
}
