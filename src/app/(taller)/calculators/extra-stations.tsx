"use client";

import { useState } from "react";
import { FormSelect } from "@/components/form-select";
import {
  evenSpacing,
  glassWeightKg,
  minCountForGap,
  mitreAngle,
  mitreFrame,
  readDecimal,
  sealant,
  slidingWindow,
  type Unit,
} from "@/lib/workshop-calculations";
import {
  Blueprint,
  ExampleButton,
  Field,
  Panel,
  Results,
  fmt,
  mmTo,
  showLen,
  showTotal,
  toMm,
  useUnitSync,
} from "./bench-ui";

const dash = "—";
const stroke = "#b1d1eb";
const ink = "#e4f2ff";

/* ---------- Ventana corrediza ---------- */
export function WindowStation({ u }: { u: Unit }) {
  const [w, W] = useState(() => mmTo(1500, u)),
    [h, H] = useState(() => mmTo(1000, u)),
    [leaves, Leaves] = useState("2"),
    [overlap, Overlap] = useState(() => mmTo(20, u)),
    [hcut, Hcut] = useState(() => mmTo(40, u)),
    [gcut, Gcut] = useState(() => mmTo(60, u));
  useUnitSync(u, [W, H, Overlap, Hcut, Gcut]);
  const W_ = toMm(w, u),
    H_ = toMm(h, u);
  const r = slidingWindow(
    W_,
    H_,
    Number(leaves),
    toMm(overlap, u),
    toMm(hcut, u),
    toMm(gcut, u),
  );
  const ratio = W_ > 0 && H_ > 0 ? W_ / H_ : 1.5;
  let fw = 230,
    fh = fw / ratio;
  if (fh > 110) [fh, fw] = [110, 110 * ratio];
  const fx = 160 - fw / 2,
    fy = 14 + (110 - fh) / 2;
  const n = Number(leaves),
    lw = fw / n,
    ov = Math.min(lw * 0.18, 12);
  return (
    <div className="bench-grid">
      <div className="bench-form">
        <Panel title="Ventana corrediza de aluminio">
          <div className="bench-fields">
            <Field
              label={`Ancho del vano (${u})`}
              value={w}
              change={W}
              fractions
            />
            <Field
              label={`Alto del vano (${u})`}
              value={h}
              change={H}
              fractions
            />
            <label>
              Número de hojas
              <FormSelect
                aria-label="Número de hojas"
                value={leaves}
                onChange={(e) => Leaves(e.target.value)}
              >
                <option value="2">2 hojas</option>
                <option value="3">3 hojas</option>
                <option value="4">4 hojas</option>
              </FormSelect>
            </label>
            <Field
              label={`Traslape entre hojas (${u})`}
              value={overlap}
              change={Overlap}
              fractions
            />
            <Field
              label={`Descuento de alto de la hoja (${u})`}
              value={hcut}
              change={Hcut}
              fractions
            />
            <Field
              label={`Descuento del cristal (${u})`}
              value={gcut}
              change={Gcut}
              fractions
            />
          </div>
          <p className="bench-note">
            Valores típicos. Ajusta traslape y descuentos a tu serie de perfiles
            antes de cortar.
          </p>
          <ExampleButton
            onClick={() => {
              W(mmTo(1800, u));
              H(mmTo(1200, u));
              Leaves("3");
              Overlap(mmTo(25, u));
              Hcut(mmTo(45, u));
              Gcut(mmTo(65, u));
            }}
          >
            Cargar ejemplo: ventana 1800 × 1200 mm, 3 hojas
          </ExampleButton>
          {!r && (
            <p className="bench-warning">
              Revisa las medidas: los descuentos no pueden dejar el cristal sin
              tamaño.
            </p>
          )}
        </Panel>
      </div>
      <div className="bench-side">
        <Results
          label="Cristal por hoja"
          value={r ? `${showLen(r.glassW, u)} × ${showLen(r.glassH, u)}` : dash}
          details={[
            [
              "Hoja (ancho × alto)",
              r ? `${showLen(r.leafW, u)} × ${showLen(r.leafH, u)}` : dash,
            ],
            [
              "Cristales a pedir",
              r ? `${n} piezas · ${fmt(r.glassArea, 3)} m²` : dash,
            ],
            [
              "Perfil: marco + hojas",
              r
                ? `${showTotal(r.frameLength)} + ${showTotal(r.leafLength)}`
                : dash,
            ],
          ]}
        />
        <Blueprint
          caption="Vista frontal · hojas y cristal"
          note="Esquema sin escala."
          label="Esquema de ventana corrediza"
        >
          <rect
            x={fx}
            y={fy}
            width={fw}
            height={fh}
            fill="#204467"
            stroke={stroke}
            strokeWidth="2"
          />
          {Array.from({ length: n }, (_, i) => (
            <g key={i}>
              <rect
                x={fx + 4 + i * lw - (i ? ov : 0) / 2}
                y={fy + 5 + (i % 2) * 3}
                width={lw - 4 + (i ? ov / 2 : 0) + (i < n - 1 ? ov / 2 : 0)}
                height={fh - 10 - (i % 2) * 3}
                fill="#2e6aa0"
                fillOpacity=".55"
                stroke="#92c4f3"
              />
              <rect
                x={fx + 10 + i * lw}
                y={fy + 12 + (i % 2) * 3}
                width={lw - 16}
                height={fh - 24 - (i % 2) * 3}
                fill="#cfe9ff"
                fillOpacity=".16"
                stroke="#92c4f3"
                strokeDasharray="3 3"
              />
            </g>
          ))}
          <text x="160" y="152" textAnchor="middle" fill={ink}>
            Hoja {showLen(r?.leafW, u)} × {showLen(r?.leafH, u)}
          </text>
          <text x="160" y="170" textAnchor="middle" fill="#92c4f3">
            Cristal {showLen(r?.glassW, u)} × {showLen(r?.glassH, u)}
          </text>
        </Blueprint>
      </div>
    </div>
  );
}

/* ---------- Inglete ---------- */
export function MitreStation({ u }: { u: Unit }) {
  const [w, W] = useState(() => mmTo(600, u)),
    [h, H] = useState(() => mmTo(400, u)),
    [p, P] = useState(() => mmTo(40, u)),
    [by, By] = useState<"inner" | "outer">("inner"),
    [sides, Sides] = useState("4");
  useUnitSync(u, [W, H, P]);
  const r = mitreFrame(toMm(w, u), toMm(h, u), toMm(p, u), by);
  const angle = mitreAngle(Number(sides));
  return (
    <div className="bench-grid">
      <div className="bench-form">
        <Panel title="Inglete de marcos y molduras">
          <div className="bench-fields">
            <Field label={`Ancho (${u})`} value={w} change={W} fractions />
            <Field label={`Alto (${u})`} value={h} change={H} fractions />
            <Field
              label={`Ancho del perfil (${u})`}
              value={p}
              change={P}
              fractions
            />
            <label>
              La medida es
              <FormSelect
                aria-label="La medida es"
                value={by}
                onChange={(e) => By(e.target.value as typeof by)}
              >
                <option value="inner">Interior (vano libre)</option>
                <option value="outer">Exterior (total)</option>
              </FormSelect>
            </label>
            <Field label="Lados del polígono" value={sides} change={Sides} />
          </div>
          <p className="bench-note">
            Corte a 45° en marcos rectangulares. La punta larga es la medida que
            se marca en la sierra; la punta corta coincide con la cara interior.
          </p>
          <ExampleButton
            onClick={() => {
              W(mmTo(600, u));
              H(mmTo(400, u));
              P(mmTo(40, u));
              By("inner");
              Sides("4");
            }}
          >
            Cargar ejemplo: vano 600 × 400 mm, perfil 40 mm
          </ExampleButton>
        </Panel>
      </div>
      <div className="bench-side">
        <Results
          label="Corte a punta larga"
          value={r ? `${showLen(r.outerW, u)} / ${showLen(r.outerH, u)}` : dash}
          details={[
            [
              "Medida interior",
              r ? `${showLen(r.innerW, u)} × ${showLen(r.innerH, u)}` : dash,
            ],
            ["Perfil total", r ? showTotal(r.totalLong * 1000) : dash],
            [
              `Ángulo (${sides} lados)`,
              Number.isFinite(angle) ? `${fmt(angle, 2)}°` : dash,
            ],
          ]}
        />
        <Blueprint
          caption="Inglete a 45° · punta larga"
          note="Esquema sin escala."
          label="Esquema de marco a inglete"
        >
          <path
            d="M60 36h200v110H60z"
            fill="#204467"
            stroke={stroke}
            strokeWidth="1.5"
          />
          <path d="M82 58h156v66H82z" fill="#162e49" stroke={stroke} />
          <path
            d="M60 36l22 22M260 36l-22 22M60 146l22-22M260 146l-22-22"
            stroke="#92c4f3"
            strokeDasharray="3 3"
          />
          <path d="M60 28h200M60 24v8M260 24v8" stroke={stroke} />
          <text x="160" y="18" textAnchor="middle" fill={ink}>
            {r ? `${showLen(r.outerW, u)} punta larga` : dash}
          </text>
          <text x="160" y="95" textAnchor="middle" fill="#92c4f3">
            Interior{" "}
            {r ? `${showLen(r.innerW, u)} × ${showLen(r.innerH, u)}` : dash}
          </text>
          <text x="160" y="172" textAnchor="middle" fill={ink}>
            Corte 45° · perfil {showLen(toMm(p, u), u)}
          </text>
        </Blueprint>
      </div>
    </div>
  );
}

/* ---------- Divisiones iguales ---------- */
export function SpacingStation({ u }: { u: Unit }) {
  const [len, Len] = useState(() => mmTo(1500, u)),
    [cnt, Cnt] = useState("9"),
    [item, Item] = useState(() => mmTo(20, u)),
    [maxGap, MaxGap] = useState(() => mmTo(110, u));
  useUnitSync(u, [Len, Item, MaxGap]);
  const L = toMm(len, u),
    b = toMm(item, u),
    n = readDecimal(cnt);
  const r = evenSpacing(L, n, b);
  const need = minCountForGap(L, b, toMm(maxGap, u));
  const shown = r ? r.positions.slice(0, 40) : [];
  return (
    <div className="bench-grid">
      <div className="bench-form">
        <Panel title="Barrotes, travesaños y divisiones">
          <div className="bench-fields">
            <Field
              label={`Largo libre (${u})`}
              value={len}
              change={Len}
              fractions
            />
            <Field label="Cantidad de elementos" value={cnt} change={Cnt} />
            <Field
              label={`Ancho de cada elemento (${u})`}
              value={item}
              change={Item}
              fractions
            />
            <Field
              label={`Hueco máximo permitido (${u})`}
              value={maxGap}
              change={MaxGap}
              fractions
            />
          </div>
          <p className="bench-note">
            Útil para barandales, rejas y persianas. El hueco máximo habitual en
            barandales es de 100–110 mm; confirma la norma de tu zona.
          </p>
          <ExampleButton
            onClick={() => {
              Len(mmTo(2400, u));
              Cnt("16");
              Item(mmTo(16, u));
              MaxGap(mmTo(110, u));
            }}
          >
            Cargar ejemplo: baranda de 2400 mm, barrotes de 16 mm
          </ExampleButton>
          {!r && (
            <p className="bench-warning">
              Los elementos no caben en el largo libre o hay una medida no
              válida.
            </p>
          )}
        </Panel>
      </div>
      <div className="bench-side">
        <Results
          label="Hueco entre elementos"
          value={showLen(r?.gap, u)}
          details={[
            ["Paso (centro a centro)", showLen(r?.pitch, u)],
            ["Mínimo para el hueco máximo", need ? `${need} elementos` : dash],
            [
              "Cumple",
              !r
                ? dash
                : r.gap <= toMm(maxGap, u)
                  ? "Sí, dentro del máximo"
                  : "No, añade elementos",
            ],
          ]}
        />
        <Blueprint
          caption="Alzado · reparto uniforme"
          note={
            r && r.positions.length > 40
              ? "Se dibujan los primeros 40 elementos."
              : "Esquema sin escala."
          }
          label="Esquema de barrotes repartidos"
        >
          <rect
            x="30"
            y="40"
            width="260"
            height="6"
            fill="#2e6aa0"
            stroke={stroke}
          />
          <rect
            x="30"
            y="124"
            width="260"
            height="6"
            fill="#2e6aa0"
            stroke={stroke}
          />
          {r &&
            shown.map((x, i) => (
              <rect
                key={i}
                x={30 + (x / L) * 260}
                y="46"
                width={Math.max((b / L) * 260, 1.4)}
                height="78"
                fill="#cfe9ff"
                fillOpacity=".75"
              />
            ))}
          <path
            d="M30 150h260M30 145v10M290 145v10"
            stroke={stroke}
            fill="none"
          />
          <text x="160" y="172" textAnchor="middle" fill={ink}>
            {showLen(L, u)} libres · hueco {showLen(r?.gap, u)}
          </text>
          {r && r.positions.length > 1 && (
            <text x="160" y="28" textAnchor="middle" fill="#92c4f3">
              {r.positions.length} elementos · paso {showLen(r.pitch, u)}
            </text>
          )}
        </Blueprint>
      </div>
    </div>
  );
}

/* ---------- Peso y materiales ---------- */
export function MaterialsStation({ u }: { u: Unit }) {
  const [kg, Kg] = useState("1.2"),
    [bar, Bar] = useState(() => mmTo(6000, u)),
    [pieces, Pieces] = useState("4"),
    [kgPrice, KgPrice] = useState("");
  const [bw, Bw] = useState(() => mmTo(6, u)),
    [bd, Bd] = useState(() => mmTo(6, u)),
    [joint, Joint] = useState(() => mmTo(9600, u)),
    [cart, Cart] = useState("300");
  const [thick, Thick] = useState(() => mmTo(6, u)),
    [area, Area] = useState("1.8");
  useUnitSync(u, [Bar, Bw, Bd, Joint, Thick]);
  const barM = toMm(bar, u) / 1000;
  const weight = readDecimal(kg) * barM * readDecimal(pieces);
  const price = readDecimal(kgPrice);
  const seal = sealant(
    toMm(joint, u) / 1000,
    toMm(bw, u),
    toMm(bd, u),
    readDecimal(cart) || 300,
  );
  const thickMm = toMm(thick, u);
  const gw = glassWeightKg(readDecimal(area), thickMm);
  const bW = Math.min(Math.max(toMm(bw, u) || 6, 2), 20) * 6,
    bD = Math.min(Math.max(toMm(bd, u) || 6, 2), 20) * 6;
  return (
    <div className="bench-grid">
      <div className="bench-form">
        <Panel title="Peso de perfiles de aluminio">
          <div className="bench-fields">
            <Field label="Peso del perfil (kg/m)" value={kg} change={Kg} />
            <Field
              label={`Largo de cada barra (${u})`}
              value={bar}
              change={Bar}
              fractions
            />
            <Field label="Cantidad de barras" value={pieces} change={Pieces} />
            <Field
              label="Precio por kg (opcional)"
              value={kgPrice}
              change={KgPrice}
              placeholder="Ej. 4,50"
            />
          </div>
          <ExampleButton
            onClick={() => {
              Kg("0.85");
              Bar(mmTo(6000, u));
              Pieces("10");
              KgPrice("4.2");
            }}
          >
            Cargar ejemplo: 10 barras de 6 m a 0,85 kg/m
          </ExampleButton>
        </Panel>
        <Panel title="Silicona y sellador">
          <div className="bench-fields">
            <Field
              label={`Ancho del cordón (${u})`}
              value={bw}
              change={Bw}
              fractions
            />
            <Field
              label={`Profundidad del cordón (${u})`}
              value={bd}
              change={Bd}
              fractions
            />
            <Field
              label={`Longitud de junta (${u})`}
              value={joint}
              change={Joint}
              fractions
            />
            <Field label="Cartucho (ml)" value={cart} change={Cart} />
          </div>
          <p className="bench-note">
            Cordón continuo sin pérdidas. Suma un 10–15 % por boquilla, purgas y
            errores.
          </p>
          <ExampleButton
            onClick={() => {
              Bw(mmTo(8, u));
              Bd(mmTo(6, u));
              Joint(mmTo(14000, u));
              Cart("300");
            }}
          >
            Cargar ejemplo: 14 m de junta, cordón 8 × 6 mm
          </ExampleButton>
        </Panel>
        <Panel title="Peso del cristal">
          <div className="bench-fields">
            <Field
              label={`Espesor (${u})`}
              value={thick}
              change={Thick}
              fractions
            />
            <Field label="Superficie (m²)" value={area} change={Area} />
          </div>
          <p className="bench-note">
            Cristal float: 2,5 kg por m² y por mm de espesor. Define cuántas
            personas necesitas para moverlo.
          </p>
          <ExampleButton
            onClick={() => {
              Thick(mmTo(10, u));
              Area("2.4");
            }}
          >
            Cargar ejemplo: cristal templado de 10 mm, 2,4 m²
          </ExampleButton>
        </Panel>
      </div>
      <div className="bench-side">
        <Results
          label="Peso del aluminio"
          value={Number.isFinite(weight) ? `${fmt(weight, 2)} kg` : dash}
          details={[
            [
              "Metros totales",
              Number.isFinite(weight)
                ? `${fmt(barM * readDecimal(pieces), 2)} m`
                : dash,
            ],
            [
              "Coste del material",
              Number.isFinite(weight * price) ? fmt(weight * price, 2) : dash,
            ],
          ]}
        />
        <Results
          label="Cartuchos de sellador"
          value={seal ? `${seal.whole} cartuchos` : dash}
          details={[
            ["Volumen", seal ? `${fmt(seal.ml, 0)} ml` : dash],
            ["Cartuchos exactos", seal ? fmt(seal.cartridges, 2) : dash],
          ]}
        />
        <Results
          label="Peso del cristal"
          value={Number.isFinite(gw) ? `${fmt(gw, 1)} kg` : dash}
          details={[
            [
              "Por m²",
              Number.isFinite(gw)
                ? `${fmt((thickMm || 0) * 2.5, 1)} kg/m²`
                : dash,
            ],
            [
              "Manipulación",
              !Number.isFinite(gw)
                ? dash
                : gw > 50
                  ? "2 personas o ventosas"
                  : "1 persona con ventosa",
            ],
          ]}
        />
        <Blueprint
          caption="Sección del cordón de sellador"
          note="Esquema sin escala."
          label="Sección de cordón de sellador"
        >
          <rect
            x="40"
            y="50"
            width="100"
            height="70"
            fill="#204467"
            stroke={stroke}
          />
          <rect
            x="180"
            y="50"
            width="100"
            height="70"
            fill="#204467"
            stroke={stroke}
          />
          <rect
            x={160 - bW / 2}
            y={85 - bD / 2}
            width={bW}
            height={bD}
            fill="#92c4f3"
            fillOpacity=".8"
          />
          <text x="160" y="152" textAnchor="middle" fill={ink}>
            {showLen(toMm(bw, u), u)} × {showLen(toMm(bd, u), u)}
          </text>
        </Blueprint>
      </div>
    </div>
  );
}
