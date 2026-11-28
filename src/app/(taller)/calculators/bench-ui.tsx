import { Frame, Sparkles } from "lucide-react";
import {
  useEffect,
  useRef,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { readMeasure, units, type Unit } from "@/lib/workshop-calculations";

export const fmt = (n: number, dp = 3) =>
  Number.isFinite(n)
    ? n.toLocaleString("es", { maximumFractionDigits: dp })
    : "—";
export const positive = (n: number) => Number.isFinite(n) && n > 0;

export function Field({
  label,
  value,
  change,
  placeholder,
  fractions = false,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  placeholder?: string;
  fractions?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        type="text"
        autoComplete="off"
        inputMode={fractions ? "text" : "decimal"}
        value={value}
        placeholder={placeholder}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="bench-panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Results({
  label,
  value,
  details,
}: {
  label: string;
  value: string;
  details: [string, string][];
}) {
  return (
    <section className="bench-result" aria-live="polite">
      <span>{label}</span>
      <strong>{value}</strong>
      <dl>
        {details.map(([name, v]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ExampleButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="bench-example" onClick={onClick}>
      <Sparkles size={15} aria-hidden /> {children}
    </button>
  );
}

/** Marco común para los esquemas tipo plano. */
export function Blueprint({
  caption,
  note,
  label,
  children,
}: {
  caption: string;
  note: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <figure className="bench-diagram">
      <figcaption>
        <Frame size={16} aria-hidden /> {caption}
      </figcaption>
      <svg viewBox="0 0 320 198" role="img" aria-label={label}>
        <defs>
          <pattern
            id="bp-grid"
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M12 0H0v12"
              stroke="#96b9db"
              strokeOpacity=".18"
              fill="none"
            />
          </pattern>
        </defs>
        <rect width="320" height="198" fill="url(#bp-grid)" />
        {children}
      </svg>
      <small>{note}</small>
    </figure>
  );
}

export const unitNames: Record<Unit, string> = {
  mm: "Milímetros",
  cm: "Centímetros",
  m: "Metros",
  in: "Pulgadas",
  ft: "Pies",
};
const places: Record<Unit, number> = { mm: 1, cm: 2, m: 4, in: 3, ft: 4 };

/** Texto escrito en `u` → milímetros (acepta decimales y fracciones). */
export const toMm = (raw: string, u: Unit) => readMeasure(raw) * units[u];
/** Milímetros → texto editable en `u`. */
export const mmTo = (mm: number | string, u: Unit) =>
  String(Math.round((Number(mm) / units[u]) * 1e4) / 1e4);
/** Milímetros → medida con su unidad, p. ej. "1,5 m". */
export const showLen = (mm: number | undefined, u: Unit, dp?: number) =>
  mm === undefined || !Number.isFinite(mm)
    ? "—"
    : `${fmt(mm / units[u], dp ?? places[u])} ${u}`;
/** Longitudes totales: metros para el sistema métrico, pies para el imperial. */
export const showTotal = (mm: number | undefined) =>
  mm === undefined || !Number.isFinite(mm) ? "—" : `${fmt(mm / 1000, 2)} m`;

/** Al cambiar de unidad, convierte los valores ya escritos para que representen lo mismo. */
export function useUnitSync(
  u: Unit,
  setters: Dispatch<SetStateAction<string>>[],
) {
  const prev = useRef(u);
  useEffect(() => {
    if (prev.current === u) return;
    const from = prev.current;
    prev.current = u;
    for (const set of setters)
      set((v) => {
        const n = readMeasure(v);
        return Number.isFinite(n) ? mmTo(n * units[from], u) : v;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [u]);
}

/** Selector global de unidad: afecta a todas las calculadoras. */
export function UnitBar({ u, set }: { u: Unit; set: (u: Unit) => void }) {
  return (
    <div className="bench-units" role="group" aria-label="Unidad de medida">
      <span>
        Unidad de medida
        <small>Aplica a todas las calculadoras</small>
      </span>
      <div>
        {(Object.keys(units) as Unit[]).map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={u === k}
            title={unitNames[k]}
            onClick={() => set(k)}
          >
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}
