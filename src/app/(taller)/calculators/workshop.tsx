"use client";

import { useState } from "react";
import {
  ArrowDownRight,
  Calculator,
  Copy,
  Grip,
  Package,
  PanelsTopLeft,
  PanelTop,
  Triangle,
  Ruler,
  Scissors,
  Square,
} from "lucide-react";
import { FormSelect } from "@/components/form-select";
import { money, currencies } from "@/lib/orders";
import {
  frameCuts,
  readMeasure,
  readDecimal,
  readCents,
  glassWeightKg,
  saleQuote,
  toFeetInches,
  units,
  type Unit,
} from "@/lib/workshop-calculations";
import {
  Blueprint,
  ExampleButton,
  Field,
  Panel,
  Results,
  UnitBar,
  fmt,
  mmTo,
  positive,
  showLen,
  toMm,
  unitNames,
  useUnitSync,
} from "./bench-ui";
import {
  MaterialsStation,
  MitreStation,
  SpacingStation,
  WindowStation,
} from "./extra-stations";
import { WorkModal } from "@/components/work-modal";

const stations = [
  {
    key: "measures",
    label: "Medidas",
    desc: "Conversión y escuadra",
    Icon: Ruler,
  },
  {
    key: "glass",
    label: "Cristal",
    desc: "Superficie y compra",
    Icon: PanelsTopLeft,
  },
  {
    key: "cuts",
    label: "Cortes",
    desc: "Distribución por barra",
    Icon: Scissors,
  },
  {
    key: "window",
    label: "Ventana",
    desc: "Hojas y cristal",
    Icon: PanelTop,
  },
  {
    key: "mitre",
    label: "Inglete",
    desc: "Marcos a 45°",
    Icon: Triangle,
  },
  {
    key: "spacing",
    label: "Divisiones",
    desc: "Barrotes y huecos",
    Icon: Grip,
  },
  {
    key: "materials",
    label: "Materiales",
    desc: "Peso y sellador",
    Icon: Package,
  },
  { key: "price", label: "Precio", desc: "Venta y comisión", Icon: Calculator },
] as const;
const ink = "#e4f2ff";

function Diagram({ w, h, u }: { w: string; h: string; u: Unit }) {
  return (
    <Blueprint
      caption="Referencia · ancho × alto"
      note="Esquema sin escala"
      label={`Esquema frontal de ${w || "—"} por ${h || "—"} ${u}`}
    >
      <path
        d="M57 29h192v110H57zM64 36h178v96H64z"
        fill="#204467"
        stroke="#d4e7f7"
      />
      <path
        d="m64 36 178 96m0-96L64 132"
        fill="none"
        stroke="#92c4f3"
        strokeDasharray="4 4"
      />
      <path
        d="M57 145v12m192-12v12M57 151h192m9-122h12m-12 110h12M268 29v110"
        stroke="#b1d1eb"
        fill="none"
      />
      <text x="153" y="174" textAnchor="middle" fill={ink}>
        {w || "—"} {u} · ancho
      </text>
      <text
        x="288"
        y="84"
        textAnchor="middle"
        transform="rotate(-90 288 84)"
        fill={ink}
      >
        {h || "—"} {u} · alto
      </text>
    </Blueprint>
  );
}

/** Dos cintas métricas: la marca roja cae en la fracción de pulgada (1/16) de cada medida. */
function Tapes({
  rows,
}: {
  rows: { label: string; text: string; sixteenths: number | null }[];
}) {
  return (
    <Blueprint
      caption="Cintas · fracción de pulgada"
      note="Cada marca es 1/16 de pulgada."
      label={`Cintas métricas: ${rows.map((r) => `${r.label} ${r.text}`).join(", ")}`}
    >
      {rows.map((row, k) => (
        <g key={row.label} transform={`translate(0 ${k * 84})`}>
          <text x="160" y="20" textAnchor="middle" fill={ink}>
            {row.label}: {row.text}
          </text>
          <rect
            x="16"
            y="28"
            width="288"
            height="38"
            fill="#e8d28a"
            stroke="#b89b3a"
          />
          {Array.from({ length: 17 }, (_, i) => {
            const len =
              i % 16 === 0
                ? 24
                : i % 8 === 0
                  ? 19
                  : i % 4 === 0
                    ? 14
                    : i % 2 === 0
                      ? 10
                      : 6;
            const x = 28 + i * 16.5;
            return (
              <g key={i}>
                <path
                  d={`M${x} 28v${len}`}
                  stroke="#3d3418"
                  strokeWidth={i % 16 === 0 ? 2 : 1}
                />
                {i % 4 === 0 && (
                  <text x={x} y={60} textAnchor="middle" fill="#3d3418">
                    {i === 0 ? "0" : i === 16 ? '1"' : `${i / 4}/4`}
                  </text>
                )}
              </g>
            );
          })}
          {row.sixteenths !== null && (
            <g>
              <path
                d={`M${28 + row.sixteenths * 16.5} 72v-46`}
                stroke="#d6422e"
                strokeWidth="2"
              />
              <path
                d={`M${28 + row.sixteenths * 16.5} 26l-4-7h8z`}
                fill="#d6422e"
              />
            </g>
          )}
        </g>
      ))}
    </Blueprint>
  );
}

/** Cristal dibujado a proporción, con tantas copias como cantidad. */
function GlassSheet({
  w,
  h,
  n,
  u,
}: {
  w: number;
  h: number;
  n: number;
  u: Unit;
}) {
  const ok = positive(w) && positive(h) && n > 0;
  const shown = Math.min(n, 6);
  const ratio = ok ? w / h : 1;
  let pw = 110,
    ph = pw / ratio;
  if (ph > 100) [ph, pw] = [100, 100 * ratio];
  return (
    <Blueprint
      caption="Cristales a pedir"
      note={n > 6 ? `Se dibujan 6 de ${n}.` : "Dibujo a proporción."}
      label="Esquema de cristales"
    >
      {ok &&
        Array.from({ length: shown }, (_, i) => (
          <rect
            key={i}
            x={110 - pw / 2 + (shown - 1 - i) * 10 + 20}
            y={20 + i * 5}
            width={pw}
            height={ph}
            fill="#cfe9ff"
            fillOpacity=".2"
            stroke="#92c4f3"
            strokeWidth="1.5"
          />
        ))}
      {ok && (
        <text x="160" y="176" textAnchor="middle" fill={ink}>
          {n} × {showLen(w, u, 1)} × {showLen(h, u, 1)}
        </text>
      )}
    </Blueprint>
  );
}

/** Reparto visual de la venta: coste, comisión y ganancia. */
function PriceBar({
  cost,
  fee,
  net,
}: {
  cost: bigint | null;
  fee: bigint | null;
  net: bigint | null;
}) {
  if (cost === null || fee === null || net === null) return null;
  const total = Number(cost + fee + net) || 1;
  const parts = [
    ["Coste", Number(cost), "cost"],
    ["Comisión", Number(fee), "fee"],
    ["Ganancia", Number(net), "net"],
  ] as const;
  return (
    <section className="bench-panel" aria-label="Reparto del precio de venta">
      <h2>Reparto del precio</h2>
      <div className="bench-split">
        {parts.map(([, v, k]) => (
          <i key={k} data-k={k} style={{ flexGrow: Math.max(v, 0) }} />
        ))}
      </div>
      <ul className="bench-legend">
        {parts.map(([name, v, k]) => (
          <li key={k}>
            <i data-k={k} />
            {name} · {fmt((v / total) * 100, 1)} %
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Workshop() {
  const [station, S] = useState<(typeof stations)[number]["key"]>("measures");
  const [u, U] = useState<Unit>("mm");
  const [w, W] = useState(() => mmTo(1200, "mm")),
    [h, H] = useState(() => mmTo(1000, "mm")),
    [qty, Q] = useState("1");
  const [d1, D1] = useState(""),
    [d2, D2] = useState(""),
    [tol, Tol] = useState("2");
  const [waste, Waste] = useState("10"),
    [sqm, Sqm] = useState("");
  const [thick, Thick] = useState("6");
  const [length, Length] = useState("6000"),
    [kerf, Kerf] = useState("3");
  useUnitSync(u, [W, H, D1, D2, Tol, Thick, Length, Kerf]);
  const [cost, Cost] = useState(""),
    [pct, Pct] = useState("30"),
    [commission, Commission] = useState("0"),
    [mode, Mode] = useState<"margin" | "markup">("margin");
  const [currency, Currency] = useState<(typeof currencies)[number]>("USD"),
    [copied, CopyStatus] = useState("");
  const width = toMm(w, u),
    height = toMm(h, u),
    n = readDecimal(qty),
    a = positive(width) && positive(height) ? (width * height) / 1e6 : NaN;
  const totalArea =
      Number.isInteger(n) &&
      n > 0 &&
      n <= 10000 &&
      width <= 50000 &&
      height <= 50000
        ? a * n
        : NaN,
    extra = readDecimal(waste),
    glass =
      Number.isFinite(extra) && extra <= 100
        ? totalArea * (1 + extra / 100)
        : NaN;
  const qCost = readCents(sqm),
    estimatedCents = qCost === null ? NaN : Math.round(glass * Number(qCost)),
    glassMinor = Number.isSafeInteger(estimatedCents)
      ? BigInt(estimatedCents)
      : null;
  const weightKg = glassWeightKg(glass, toMm(thick, u));
  const perimeter =
    positive(width) && positive(height) ? (2 * (width + height)) / 1000 : NaN;
  const imperial = positive(width) ? toFeetInches(width) : null;
  const imperialH = positive(height) ? toFeetInches(height) : null;
  const dx = toMm(d1, u),
    dy = toMm(d2, u),
    t = toMm(tol, u);
  const diff = positive(dx) && positive(dy) ? Math.abs(dx - dy) : NaN;
  const kerfMm = toMm(kerf, u);
  const plan =
    station === "cuts"
      ? frameCuts(width, height, n, toMm(length, u), kerfMm)
      : null;
  const base = readCents(cost),
    target = readCents(pct),
    rate = readCents(commission);
  const quote =
    base === null || target === null || rate === null
      ? null
      : saleQuote(base, target, rate, mode);
  const numberWith = (v: number, unit: string, d = 3) =>
    Number.isFinite(v) ? fmt(v, d) + " " + unit : "—";
  const cash = (v: bigint | null) => (v === null ? "—" : money(v, currency));
  const piece = (mm: number) => fmt(mm / units[u]);
  const currencySelect = (
    <label>
      Moneda
      <FormSelect
        aria-label="Moneda"
        value={currency}
        onChange={(e) => Currency(e.target.value as typeof currency)}
      >
        {currencies.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </FormSelect>
    </label>
  );
  const dimensions = (
    <div className="bench-fields">
      <Field label={`Ancho / longitud (${u})`} value={w} change={W} fractions />
      <Field label={`Alto (${u})`} value={h} change={H} fractions />
      {station !== "measures" && (
        <Field
          label={
            station === "glass" ? "Cantidad de cristales" : "Cantidad de marcos"
          }
          value={qty}
          change={Q}
        />
      )}
    </div>
  );
  const diagram = (
    <Diagram
      w={positive(width) ? fmt(width / units[u], 4) : ""}
      h={positive(height) ? fmt(height / units[u], 4) : ""}
      u={u}
    />
  );
  return (
    <div className="bench">
      <UnitBar u={u} set={U} />
      <nav className="bench-stations" aria-label="Calculadoras disponibles">
        {stations.map(({ key, label, desc, Icon }, i) => (
          <button
            type="button"
            key={key}
            aria-pressed={station === key}
            onClick={() => S(key)}
          >
            <Icon size={19} aria-hidden />
            <div>
              <span>{label}</span>
              <small>{desc}</small>
            </div>
            <i aria-hidden>0{i + 1}</i>
          </button>
        ))}
      </nav>
      {station === "measures" && (
        <div className="bench-grid">
          <div className="bench-form">
            <Panel title="Conversor de longitud">
              {dimensions}
              <p className="bench-note">
                Puedes escribir decimales con coma o punto, y fracciones como 2
                3/4.
              </p>
              <div className="bench-conversions">
                {(Object.keys(units) as Unit[]).map((k) => (
                  <div key={k} data-active={k === u || undefined}>
                    <span>{unitNames[k]}</span>
                    <b>
                      {numberWith(
                        positive(width) ? width / units[k] : NaN,
                        k,
                        5,
                      )}
                    </b>
                  </div>
                ))}
                <div>
                  <span>Pies y pulgadas (1/16)</span>
                  <b>{imperial ? imperial.text : "—"}</b>
                </div>
              </div>
              <ExampleButton
                onClick={() => {
                  W(mmTo(1600, u));
                  H(mmTo(1219.2, u));
                }}
              >
                Cargar ejemplo: 1600 × 1219,2 mm (4 ft)
              </ExampleButton>
            </Panel>
            <Panel title="Comprobar escuadra">
              <p className="bench-note">
                Mide ambas diagonales en {u}. La diferencia se compara con tu
                tolerancia.
              </p>
              <div className="bench-fields">
                <Field
                  label={`Diagonal A (${u})`}
                  value={d1}
                  change={D1}
                  fractions
                />
                <Field
                  label={`Diagonal B (${u})`}
                  value={d2}
                  change={D2}
                  fractions
                />
                <Field
                  label={`Tolerancia (${u})`}
                  value={tol}
                  change={Tol}
                  fractions
                />
              </div>
              <ExampleButton
                onClick={() => {
                  const th = Math.hypot(width || 1200, height || 1000);
                  D1(mmTo(th, u));
                  D2(mmTo(th + 3.5, u));
                }}
              >
                Cargar ejemplo: diagonales con 3,5 mm de diferencia
              </ExampleButton>
            </Panel>
          </div>
          <div className="bench-side">
            <Results
              label="Diferencia de diagonales"
              value={showLen(diff, u)}
              details={[
                [
                  "Diagonal teórica",
                  showLen(
                    Number.isFinite(a) ? Math.hypot(width, height) : NaN,
                    u,
                  ),
                ],
                [
                  "Comparación",
                  Number.isFinite(diff) && Number.isFinite(t)
                    ? diff <= t
                      ? "Dentro de tolerancia"
                      : "Fuera de tolerancia"
                    : "Introduce las diagonales",
                ],
              ]}
            />
            {diagram}
            <Tapes
              rows={[
                {
                  label: "Ancho",
                  text: imperial?.text ?? "—",
                  sixteenths: imperial?.sixteenths ?? null,
                },
                {
                  label: "Alto",
                  text: imperialH?.text ?? "—",
                  sixteenths: imperialH?.sixteenths ?? null,
                },
              ]}
            />
          </div>
        </div>
      )}
      {station === "glass" && (
        <div className="bench-grid">
          <div className="bench-form">
            <Panel title="Cristales a medida">
              {dimensions}
              <div className="bench-fields">
                <Field label="Desperdicio (%)" value={waste} change={Waste} />
                <Field
                  label={`Espesor del cristal (${u})`}
                  value={thick}
                  change={Thick}
                  fractions
                />
                <Field
                  label={`Precio por m² (${currency})`}
                  value={sqm}
                  change={Sqm}
                />
                {currencySelect}
              </div>
              <ExampleButton
                onClick={() => {
                  W(mmTo(1200, u));
                  H(mmTo(800, u));
                  Q("4");
                  Waste("10");
                  Thick(mmTo(8, u));
                  Sqm("45");
                }}
              >
                Cargar ejemplo: 4 cristales de 1200 × 800 mm, 8 mm
              </ExampleButton>
              <p className="bench-note">
                El desperdicio es un margen de compra; no distribuye piezas
                sobre una lámina.
              </p>
              {!Number.isFinite(glass) && (
                <p className="bench-warning">
                  Revisa las medidas (hasta 50 m por lado), la cantidad entera y
                  el desperdicio (0–100 %).
                </p>
              )}
            </Panel>
          </div>
          <div className="bench-side">
            <Results
              label="Superficie de compra"
              value={numberWith(glass, "m²", 4)}
              details={[
                ["Por cristal", numberWith(a, "m²", 4)],
                ["Superficie neta", numberWith(totalArea, "m²", 4)],
                ["Coste estimado", cash(glassMinor)],
                ["Perímetro por cristal", numberWith(perimeter, "m", 3)],
                ["En pies cuadrados", numberWith(glass * 10.7639, "ft²", 2)],
                ["Peso total (espesor)", numberWith(weightKg, "kg", 1)],
              ]}
            />
            <GlassSheet
              w={width}
              h={height}
              n={Number.isInteger(n) ? n : 0}
              u={u}
            />
            {glassMinor !== null && glassMinor < 100000000000n && (
              <button
                type="button"
                onClick={() => {
                  const s = glassMinor.toString().padStart(3, "0");
                  Cost(s.slice(0, -2) + "." + s.slice(-2));
                  S("price");
                }}
              >
                Llevar al cálculo de precio{" "}
                <ArrowDownRight size={16} aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}
      {station === "cuts" && (
        <div className="bench-grid">
          <div className="bench-form">
            <Panel title="Cortes para marcos rectangulares">
              {dimensions}
              <div className="bench-fields">
                <Field
                  label={`Largo de barra (${u})`}
                  value={length}
                  change={Length}
                  fractions
                />
                <Field
                  label={`Espesor de corte (${u})`}
                  value={kerf}
                  change={Kerf}
                  fractions
                />
              </div>
              <ExampleButton
                onClick={() => {
                  W(mmTo(1200, u));
                  H(mmTo(900, u));
                  Q("6");
                  Length(mmTo(6000, u));
                  Kerf(mmTo(3, u));
                }}
              >
                Cargar ejemplo: 6 marcos de 1200 × 900 mm en barra de 6 m
              </ExampleButton>
              <p className="bench-note">
                Dos anchos y dos altos por marco. No aplica descuentos de
                perfiles ni ajustes de ensamblaje. Para cotas verificadas, usa
                Plantillas de fabricación.
              </p>
              {plan?.tooLong ? (
                <p className="bench-warning" role="status">
                  Una pieza, incluido su corte, supera el largo de la barra.
                </p>
              ) : !plan ? (
                <p className="bench-warning">
                  Revisa las medidas: hasta 100 marcos, barras de hasta 50 m y
                  corte de 0 a 25 mm.
                </p>
              ) : null}
            </Panel>
          </div>
          <div className="bench-side">
            <Results
              label="Barras en la propuesta"
              value={plan && !plan.tooLong ? String(plan.bars.length) : "—"}
              details={[
                [
                  "Longitud de las piezas",
                  plan && !plan.tooLong ? showLen(plan.used, u) : "—",
                ],
                [
                  "Sobrante después del corte",
                  plan && !plan.tooLong ? showLen(plan.remaining, u) : "—",
                ],
                ["Método", "Piezas largas primero"],
              ]}
            />
            {plan && !plan.tooLong && (
              <Panel title="Despiece por barra">
                <div className="bench-bars" aria-hidden>
                  {plan.bars.slice(0, 8).map((b, i) => (
                    <div key={i}>
                      <small>B{i + 1}</small>
                      <div>
                        {b.pieces.map((v, j) => (
                          <i
                            key={j}
                            style={{ flexGrow: v }}
                            title={`${piece(v)} ${u}`}
                            data-long={v === Math.max(...b.pieces) || undefined}
                          />
                        ))}
                        <i style={{ flexGrow: b.left }} data-left />
                      </div>
                    </div>
                  ))}
                  {plan.bars.length > 8 && (
                    <small>… y {plan.bars.length - 8} barras más</small>
                  )}
                </div>
                <div className="bench-row">
                  <WorkModal
                    title="Lista de cortes"
                    label="Ver lista por barra"
                    wide
                  >
                    <div className="bench-cutlist">
                      {plan.bars.map((b, i) => (
                        <div key={i}>
                          <b>Barra {i + 1}</b>
                          <span>
                            {b.pieces.map((v) => piece(v)).join(" + ")} {u}
                          </span>
                          <small>
                            Sobra {piece(b.left)} {u}
                          </small>
                        </div>
                      ))}
                    </div>
                  </WorkModal>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          plan.bars
                            .map(
                              (b, i) =>
                                `Barra ${i + 1}: ${b.pieces.map((v) => piece(v)).join(" + ")} ${u} · sobra ${piece(b.left)} ${u}`,
                            )
                            .join("\n"),
                        );
                        CopyStatus("Lista copiada.");
                      } catch {
                        CopyStatus(
                          "No se pudo copiar. Abre la lista para seleccionarla manualmente.",
                        );
                      }
                    }}
                  >
                    <Copy size={16} aria-hidden /> Copiar lista
                  </button>
                </div>
                <small role="status">{copied}</small>
              </Panel>
            )}
          </div>
        </div>
      )}
      {station === "window" && <WindowStation u={u} />}
      {station === "mitre" && <MitreStation u={u} />}
      {station === "spacing" && <SpacingStation u={u} />}
      {station === "materials" && <MaterialsStation u={u} />}
      {station === "price" && (
        <div className="bench-grid">
          <div className="bench-form">
            <Panel title="Precio recomendado">
              <div className="bench-fields">
                <Field
                  label="Coste de fabricación"
                  value={cost}
                  change={Cost}
                  placeholder="Ej. 250,00"
                />
                {currencySelect}
                <label>
                  Cálculo
                  <FormSelect
                    aria-label="Cálculo"
                    value={mode}
                    onChange={(e) => Mode(e.target.value as typeof mode)}
                  >
                    <option value="margin">Margen neto sobre venta</option>
                    <option value="markup">Recargo neto sobre coste</option>
                  </FormSelect>
                </label>
                <Field
                  label={
                    mode === "margin"
                      ? "Margen deseado (%)"
                      : "Recargo deseado (%)"
                  }
                  value={pct}
                  change={Pct}
                />
                <Field
                  label="Comisión sobre venta (%)"
                  value={commission}
                  change={Commission}
                />
              </div>
              <ExampleButton
                onClick={() => {
                  Cost("250");
                  Pct("30");
                  Commission("5");
                  Mode("margin");
                }}
              >
                Cargar ejemplo: coste 250, margen 30 %, comisión 5 %
              </ExampleButton>
              <p className="bench-note">
                La comisión se calcula sobre el precio de venta. Cambiar la
                moneda no convierte el importe.
              </p>
              {base !== null && target !== null && rate !== null && !quote && (
                <p className="bench-warning" role="status">
                  La comisión debe ser menor de 100 %. Con margen sobre venta,
                  margen y comisión juntos deben sumar menos de 100 %.
                </p>
              )}
            </Panel>
          </div>
          <div className="bench-side">
            <Results
              label="Precio de venta"
              value={cash(quote?.price ?? null)}
              details={[
                ["Comisión", cash(quote?.fee ?? null)],
                ["Ganancia después de comisión", cash(quote?.net ?? null)],
                ["Margen neto real", quote ? fmt(quote.margin, 2) + " %" : "—"],
              ]}
            />
            <PriceBar
              cost={base}
              fee={quote?.fee ?? null}
              net={quote?.net ?? null}
            />
          </div>
        </div>
      )}
      <p className="bench-disclaimer">
        <Square size={13} aria-hidden /> Herramientas de estimación. No crean
        partidas de pedido ni descuentan existencias.
      </p>
    </div>
  );
}
