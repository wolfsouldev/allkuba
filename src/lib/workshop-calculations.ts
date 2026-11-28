export const units = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 } as const;
export type Unit = keyof typeof units;

export function readDecimal(raw: string) {
  const s = raw.trim();
  return /^\d{1,9}(?:[.,]\d{1,6})?$/.test(s)
    ? Number(s.replace(",", "."))
    : NaN;
}

export function readMeasure(raw: string) {
  const fraction = raw
    .trim()
    .match(/^(?:(\d{1,9})\s+)?(\d{1,9})\s*\/\s*(\d{1,9})$/);
  if (!fraction) return readDecimal(raw);
  const [, whole = "0", num, den] = fraction;
  return Number(den) > 0 ? Number(whole) + Number(num) / Number(den) : NaN;
}

export function frameCuts(
  widthMm: number,
  heightMm: number,
  count: number,
  barMm: number,
  kerfMm: number,
) {
  if (
    ![widthMm, heightMm, barMm].every(
      (n) => Number.isFinite(n) && n > 0 && n <= 50000,
    ) ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 100 ||
    !Number.isFinite(kerfMm) ||
    kerfMm < 0 ||
    kerfMm > 25
  )
    return null;
  // Round required lengths upwards and available stock downwards in thousandths of a mm.
  const ceil = (n: number) => Math.ceil(n * 1000 - 1e-8);
  const available = Math.floor(barMm * 1000 + 1e-8),
    allowance = ceil(kerfMm);
  const sizes = [ceil(widthMm), ceil(heightMm)].sort((a, b) => b - a);
  if (sizes[0] + allowance > available) return { tooLong: true as const };
  const bars: { remaining: number; pieces: number[] }[] = [];
  for (const size of sizes)
    for (let i = 0; i < count * 2; i++) {
      const required = size + allowance;
      let bar = bars.find((b) => b.remaining >= required);
      if (!bar) {
        bar = { remaining: available, pieces: [] };
        bars.push(bar);
      }
      bar.remaining -= required;
      bar.pieces.push(size);
    }
  return {
    tooLong: false as const,
    bars: bars.map((b) => ({
      left: b.remaining / 1000,
      pieces: b.pieces.map((n) => n / 1000),
    })),
    used: ((sizes[0] + sizes[1]) * count * 2) / 1000,
    remaining: bars.reduce((a, b) => a + b.remaining, 0) / 1000,
  };
}

export function readCents(raw: string): bigint | null {
  if (!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(raw.trim())) return null;
  const [whole, minor = ""] = raw.trim().replace(",", ".").split(".");
  return BigInt(whole) * 100n + BigInt(minor.padEnd(2, "0"));
}

export function saleQuote(
  cost: bigint,
  pct: bigint,
  commission: bigint,
  mode: "margin" | "markup",
) {
  if (commission >= 10000n || (mode === "margin" && commission + pct >= 10000n))
    return null;
  // Percentages are basis points. Cover commission on the sale, not on the cost.
  const [num, den] =
    mode === "margin"
      ? [cost * 10000n, 10000n - pct - commission]
      : [cost * (10000n + pct), 10000n - commission];
  const price = (num + den - 1n) / den;
  const fee = (price * commission + 5000n) / 10000n;
  const net = price - cost - fee;
  return {
    price,
    fee,
    net,
    margin: price ? Number((net * 10000n) / price) / 100 : 0,
  };
}

const MM_PER_INCH = 25.4;
const good = (n: number, max = 100000) =>
  Number.isFinite(n) && n > 0 && n <= max;

/** Milímetros a pies y pulgadas con fracción al 1/denom más cercano, p. ej. 5' 3 5/8". */
export function toFeetInches(mm: number, denom = 16) {
  if (!Number.isFinite(mm) || mm < 0 || mm > 1e6) return null;
  const total = Math.round((mm / MM_PER_INCH) * denom);
  const feet = Math.floor(total / (denom * 12));
  const rest = total - feet * denom * 12;
  const inches = Math.floor(rest / denom);
  let num = rest - inches * denom,
    den = denom;
  while (num && num % 2 === 0) [num, den] = [num / 2, den / 2];
  const frac = num ? `${num}/${den}` : "";
  const inchText = [inches ? String(inches) : "", frac]
    .filter(Boolean)
    .join(" ");
  const text =
    [feet ? `${feet}'` : "", inchText ? `${inchText}"` : ""]
      .filter(Boolean)
      .join(" ") || '0"';
  return {
    feet,
    inches,
    num,
    den,
    text,
    // Posición dentro de la pulgada en dieciseisavos, para dibujar la cinta.
    sixteenths: rest % denom,
    errorMm: Math.abs(total / denom) * MM_PER_INCH - mm,
  };
}

/** Ventana corrediza: la hoja se traslapa con la vecina; los descuentos son editables. */
export function slidingWindow(
  widthMm: number,
  heightMm: number,
  leaves: number,
  overlapMm: number,
  leafHeightCutMm: number,
  glassCutMm: number,
) {
  if (
    !good(widthMm, 10000) ||
    !good(heightMm, 10000) ||
    ![2, 3, 4].includes(leaves) ||
    !Number.isFinite(overlapMm) ||
    overlapMm < 0 ||
    overlapMm > 100 ||
    !Number.isFinite(leafHeightCutMm) ||
    leafHeightCutMm < 0 ||
    !Number.isFinite(glassCutMm) ||
    glassCutMm < 0
  )
    return null;
  const leafW = (widthMm + overlapMm * (leaves - 1)) / leaves,
    leafH = heightMm - leafHeightCutMm,
    glassW = leafW - glassCutMm,
    glassH = leafH - glassCutMm;
  if (leafH <= 0 || glassW <= 0 || glassH <= 0) return null;
  return {
    leafW,
    leafH,
    glassW,
    glassH,
    glassArea: (glassW * glassH * leaves) / 1e6,
    // Riel superior e inferior del marco a lo ancho; dos jambas a lo alto.
    frameLength: (widthMm * 2 + heightMm * 2) / 1000,
    leafLength: ((leafW * 2 + leafH * 2) * leaves) / 1000,
  };
}

/** Marco a inglete de 45°: medida de corte en la punta larga (exterior). */
export function mitreFrame(
  wMm: number,
  hMm: number,
  profileMm: number,
  measured: "inner" | "outer",
) {
  if (!good(wMm) || !good(hMm) || !good(profileMm, 500)) return null;
  const k = measured === "inner" ? 2 * profileMm : 0;
  const outerW = wMm + k,
    outerH = hMm + k,
    innerW = outerW - 2 * profileMm,
    innerH = outerH - 2 * profileMm;
  if (innerW <= 0 || innerH <= 0) return null;
  return {
    outerW,
    outerH,
    innerW,
    innerH,
    // Punta corta = medida interior; el cálculo supone perfil recto.
    totalLong: (outerW * 2 + outerH * 2) / 1000,
  };
}

/** Ángulo de inglete para un polígono regular de n lados. */
export const mitreAngle = (sides: number) =>
  Number.isInteger(sides) && sides >= 3 && sides <= 24 ? 180 / sides : NaN;

/** Reparto uniforme de n elementos (barrotes, travesaños) en un largo libre. */
export function evenSpacing(lengthMm: number, count: number, itemMm: number) {
  if (
    !good(lengthMm) ||
    !good(itemMm, 2000) ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 500
  )
    return null;
  const gap = (lengthMm - count * itemMm) / (count + 1);
  if (gap < 0) return null;
  return {
    gap,
    pitch: gap + itemMm,
    positions: Array.from(
      { length: count },
      (_, i) => gap + i * (gap + itemMm),
    ),
  };
}

/** Cantidad mínima de elementos para que ningún hueco supere el máximo. */
export function minCountForGap(
  lengthMm: number,
  itemMm: number,
  maxGapMm: number,
) {
  if (!good(lengthMm) || !good(itemMm, 2000) || !good(maxGapMm)) return null;
  return Math.max(1, Math.ceil((lengthMm - maxGapMm) / (itemMm + maxGapMm)));
}

/** Cartuchos de sellador para un cordón continuo. */
export function sealant(
  lengthM: number,
  beadWidthMm: number,
  beadDepthMm: number,
  cartridgeMl = 300,
) {
  if (
    !good(lengthM, 100000) ||
    !good(beadWidthMm, 50) ||
    !good(beadDepthMm, 50)
  )
    return null;
  const ml = (beadWidthMm * beadDepthMm * lengthM * 1000) / 1000;
  return {
    ml,
    cartridges: ml / cartridgeMl,
    whole: Math.ceil(ml / cartridgeMl),
  };
}

/** Peso del vidrio: 2,5 kg por m² y por mm de espesor. */
export const glassWeightKg = (areaM2: number, thicknessMm: number) =>
  Number.isFinite(areaM2) && good(thicknessMm, 50)
    ? areaM2 * thicknessMm * 2.5
    : NaN;
