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

