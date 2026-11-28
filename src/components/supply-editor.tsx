"use client";
import { useId, useMemo, useState } from "react";
import { Boxes, Minus, Plus, Search, Trash2, X } from "lucide-react";

export type Supply = { accessoryId: number; perUnit: number };
export type AccessoryOption = { id: number; name: string; stock: number };

const MAX = 10000;
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Control numérico con botones − y +. */
export function Stepper({
  value,
  onChange,
  label,
  min = 1,
  max = MAX,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  min?: number;
  max?: number;
}) {
  const set = (n: number) =>
    onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={"Restar uno a " + label}
        disabled={value <= min}
        onClick={() => set(value - 1)}
      >
        <Minus size={16} aria-hidden />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value || ""}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          onChange(digits ? Math.min(max, Number(digits)) : 0);
        }}
        onBlur={() => set(value)}
      />
      <button
        type="button"
        aria-label={"Sumar uno a " + label}
        disabled={value >= max}
        onClick={() => set(value + 1)}
      >
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}

/**
 * Lista editable de accesorios con buscador, botones − / + y total por unidades.
 * `units` multiplica la cantidad por pieza; `required` indica lo necesario en todo el pedido
 * para avisar de faltantes.
 */
export function SupplyEditor({
  accessories,
  value,
  onChange,
  units,
  required,
  title = "Accesorios",
  hint,
  perLabel = "por pieza",
}: {
  accessories: AccessoryOption[];
  value: Supply[];
  onChange: (next: Supply[]) => void;
  units?: number;
  required?: Map<number, number>;
  title?: string;
  hint?: string;
  perLabel?: string;
}) {
  const [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    listId = useId();
  const byId = useMemo(
    () => new Map(accessories.map((a) => [a.id, a])),
    [accessories],
  );
  const chosen = new Set(value.map((s) => s.accessoryId));
  const matches = accessories
    .filter((a) => !chosen.has(a.id) && norm(a.name).includes(norm(query)))
    .slice(0, 8);
  const available = accessories.filter((a) => !chosen.has(a.id)).length;
  const add = (id: number) => {
    onChange([...value, { accessoryId: id, perUnit: 1 }]);
    setQuery("");
  };
  const patch = (id: number, perUnit: number) =>
    onChange(value.map((s) => (s.accessoryId === id ? { ...s, perUnit } : s)));
  const pieces = value.reduce((a, s) => a + s.perUnit, 0);
  return (
    <div className="supply-editor">
      <div className="supply-head">
        <Boxes size={17} aria-hidden />
        <div>
          <h3>{title}</h3>
          <small>
            {hint ??
              "La cantidad por pieza se multiplica por las unidades del trabajo."}
          </small>
        </div>
        {value.length > 0 && (
          <span className="supply-count">
            {value.length} tipo{value.length === 1 ? "" : "s"} · {pieces}{" "}
            {perLabel}
          </span>
        )}
      </div>
      {accessories.length === 0 ? (
        <small>El almacén no tiene accesorios registrados.</small>
      ) : (
        <div className="supply-search">
          <Search size={16} aria-hidden />
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={"Buscar accesorio para " + title.toLowerCase()}
            autoComplete="off"
            disabled={available === 0}
            placeholder={
              available === 0
                ? "Ya añadiste todos los accesorios"
                : "Buscar y añadir accesorio…"
            }
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (matches[0]) add(matches[0].id);
              }
              if (e.key === "Escape") setOpen(false);
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              className="supply-clear"
              onClick={() => setQuery("")}
            >
              <X size={15} aria-hidden />
            </button>
          )}
          {open && available > 0 && (
            <ul id={listId} role="listbox" className="supply-results">
              {matches.length === 0 ? (
                <li className="supply-none">Sin coincidencias</li>
              ) : (
                matches.map((a) => (
                  <li key={a.id} role="option" aria-selected="false">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => add(a.id)}
                    >
                      <Plus size={15} aria-hidden />
                      <span>{a.name}</span>
                      <small data-low={a.stock <= 0 || undefined}>
                        {a.stock} ud.
                      </small>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
      {value.length === 0 ? (
        <p className="supply-empty">Sin accesorios todavía.</p>
      ) : (
        <ul className="supply-list">
          {value.map((s) => {
            const a = byId.get(s.accessoryId);
            if (!a) return null;
            const total = units !== undefined ? s.perUnit * units : null,
              need = required?.get(a.id) ?? 0,
              short = required ? Math.max(0, need - a.stock) : 0;
            return (
              <li
                className="supply-row"
                key={a.id}
                data-short={short > 0 || undefined}
              >
                <div className="supply-name">
                  <b>{a.name}</b>
                  <small>
                    {a.stock} ud. en almacén
                    {required && need > 0 ? ` · ${need} en todo el pedido` : ""}
                  </small>
                  {short > 0 && (
                    <small className="supply-short">Faltan {short} ud.</small>
                  )}
                </div>
                <Stepper
                  label={`${a.name} ${perLabel}`}
                  value={s.perUnit}
                  onChange={(n) => patch(a.id, n)}
                />
                {total !== null && (
                  <div className="supply-total">
                    <small>Total</small>
                    <b>{total} ud.</b>
                  </div>
                )}
                <button
                  type="button"
                  className="supply-remove"
                  aria-label={"Quitar " + a.name}
                  onClick={() =>
                    onChange(value.filter((v) => v.accessoryId !== a.id))
                  }
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
