import ExcelJS from "exceljs";
import { commissionFee } from "./commission";

export type SheetOrder = {
  number: number;
  customer: string;
  items: {
    seller: string | null;
    name: string;
    quantity: number;
    widthMm: number | null;
    heightMm: number | null;
    unitPriceMinor: bigint | null;
    commissionKind: string;
    commissionBps: number;
    commissionMinor: bigint;
  }[];
  movements: { kind: string; method: string; amountMinor: bigint; currency: string }[];
};

const INK = "FF1F2A37",
  ACCENT = "FF1F6F78",
  SOFT = "FFE8F1F2",
  ZEBRA = "FFF7F9FA",
  LINE = "FFCBD5D9",
  INPUT = "FFFFF6D6";
const thin = { style: "thin" as const, color: { argb: LINE } };
const box = { top: thin, left: thin, bottom: thin, right: thin };
const plain = (n: bigint) => Number(n) / 100;
const meters = (mm: number | null) => (mm ? (mm / 1000).toFixed(2) : "—");

/**
 * Hoja de trabajo por vendedor: un bloque por vendedor (CANT, ELEMENTO, MEDIDA, PRECIO, ORDEN)
 * con su total, y a la derecha el cuadro de liquidación con fórmulas que se recalculan.
 */
function cobradoPor(opts: { orders: SheetOrder[]; currency: string }, method: string) {
  return opts.orders
    .flatMap((o) => o.movements)
    .filter((m) => m.currency === opts.currency && m.method === method)
    .reduce(
      (a, m) => (m.kind === "REFUND" ? a - m.amountMinor : m.kind === "PAYMENT" ? a + m.amountMinor : a),
      0n,
    );
}

export async function sellerSheet(opts: {
  currency: string;
  from: string | null;
  to: string | null;
  perElement: number;
  orders: SheetOrder[];
}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Allkuba Manager";
  const ws = wb.addWorksheet("Hoja1", {
    views: [{ showGridLines: true }],
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  // Misma estructura que la hoja original: A–E datos, F notas, I–K liquidación.
  ws.columns = [
    { width: 7 },
    { width: 24 },
    { width: 15 },
    { width: 11 },
    { width: 9 },
    { width: 16 },
    { width: 3 },
    { width: 3 },
    { width: 24 },
    { width: 13 },
    { width: 13 },
  ];
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });

  type Row = { qty: number; name: string; size: string; total: bigint | null; order: number };
  const groups = new Map<string, Row[]>();
  const fees = new Map<string, bigint>();
  for (const o of opts.orders)
    for (const i of o.items) {
      const key = i.seller ?? "VENTA DIRECTA";
      const total = i.unitPriceMinor === null ? null : i.unitPriceMinor * BigInt(i.quantity);
      (groups.get(key) ?? groups.set(key, []).get(key)!).push({
        qty: i.quantity,
        name: i.name.toUpperCase(),
        size: i.widthMm || i.heightMm ? meters(i.widthMm) + " X " + meters(i.heightMm) : "",
        total,
        order: o.number,
      });
      if (i.seller && total !== null)
        fees.set(
          key,
          (fees.get(key) ?? 0n) +
            (commissionFee(
              { kind: i.commissionKind as "PERCENT", bps: i.commissionBps, minor: i.commissionMinor },
              total,
              i.quantity,
            ) ?? 0n),
        );
    }

