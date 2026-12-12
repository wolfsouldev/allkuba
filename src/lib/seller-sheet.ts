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

  // Bloques apilados: nombre del vendedor, cabecera, filas y total (como en la hoja original).
  let r = 1;
  const totals: { qty: string; sale: string }[] = [];
  const summaryRows: { name: string; qtyRef: string; saleRef: string; fee: bigint }[] = [];
  for (const [seller, rows] of groups) {
    ws.mergeCells(`A${r}:E${r}`);
    const head = ws.getCell(`A${r}`);
    head.value = seller.toUpperCase();
    head.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
    head.fill = fill(ACCENT);
    head.alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(r).height = 22;
    r++;
    ["CANT", "ELEMENTO", "MEDIDA", "PRECIO", "ORDEN"].forEach((h, c) => {
      const cell = ws.getCell(r, c + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: INK } };
      cell.fill = fill(SOFT);
      cell.border = box;
      cell.alignment = { horizontal: "center" };
    });
    r++;
    const first = r;
    rows.sort((a, b) => a.order - b.order);
    rows.forEach((x, n) => {
      [x.qty, x.name, x.size, x.total === null ? null : plain(x.total), x.order].forEach((v, c) => {
        const cell = ws.getCell(r, c + 1);
        cell.value = v;
        cell.border = box;
        if (n % 2) cell.fill = fill(ZEBRA);
        cell.alignment = { horizontal: c === 1 ? "left" : "center" };
      });
      ws.getCell(r, 4).numFmt = "#,##0.00";
      const note = ws.getCell(r, 6);
      note.border = box;
      r++;
    });
    const last = r - 1;
    ws.getCell(r, 1).value = { formula: `SUM(A${first}:A${last})` };
    ws.getCell(r, 4).value = { formula: `SUM(D${first}:D${last})` };
    ws.getCell(r, 4).numFmt = "#,##0.00";
    for (const c of [1, 2, 3, 4, 5]) {
      const cell = ws.getCell(r, c);
      cell.font = { bold: true, color: { argb: INK } };
      cell.fill = fill(SOFT);
      cell.border = box;
      cell.alignment = { horizontal: "center" };
    }
    totals.push({ qty: `A${r}`, sale: `D${r}` });
    summaryRows.push({ name: seller, qtyRef: `A${r}`, saleRef: `D${r}`, fee: fees.get(seller) ?? 0n });
    r += 3;
  }
  ws.getCell("F1").value = "NOTAS";
  ws.getCell("F1").font = { italic: true, color: { argb: "FF8A949B" } };
  if (!groups.size) ws.getCell("A1").value = "No hay pedidos en este periodo.";

  // Cuadro de liquidación a la derecha (I–K), en las mismas filas que la hoja original.
  const sum = (refs: string[]) => (refs.length ? refs.join("+") : "0");
  const cell = (ref: string, value: ExcelJS.CellValue, o: { fmt?: string; input?: boolean; bold?: boolean; label?: boolean } = {}) => {
    const c = ws.getCell(ref);
    c.value = value;
    c.border = box;
    c.font = { bold: o.bold || o.label, color: { argb: INK } };
    c.numFmt = o.fmt ?? "#,##0.00";
    c.alignment = { horizontal: o.label ? "left" : "right" };
    if (o.label) c.fill = fill(SOFT);
    if (o.input) c.fill = fill(INPUT);
  };
  cell("I2", "CANT ELEMENTO X " + opts.perElement, { label: true });
  cell("J2", { formula: sum(totals.map((t) => t.qty)) }, { fmt: "0" });
  cell("K2", { formula: `J2*${opts.perElement}` }, { input: true });
  cell("I3", "TOTAL DE VENTA", { label: true });
  cell("J3", { formula: sum(totals.map((t) => t.sale)) }, { bold: true });
  cell("I4", "COBRADO EN ZELLE", { label: true });
  cell("J4", plain(cobradoPor(opts, "Transferencia")));
  cell("I5", "COBRADO EN EFECTIVO", { label: true });
  cell("J5", plain(cobradoPor(opts, "Efectivo")));
  cell("I6", "GANANCIA DE ZELLE", { label: true });
  cell("J6", null, { input: true });
  cell("I7", "TOTAL A PAGAR", { label: true });
  cell("J7", { formula: "J3-K2" }, { bold: true });
  const note = ws.getCell("I9");
  note.value = "Celdas amarillas: editables. El resto se recalcula.";
  note.font = { italic: true, size: 9, color: { argb: "FF8A949B" } };

  // Hoja 2: resumen por vendedor.
  const rs = wb.addWorksheet("Resumen por vendedor", { views: [{ showGridLines: false, state: "frozen", ySplit: 1 }] });
  rs.columns = [{ width: 28 }, { width: 14 }, { width: 16 }, { width: 18 }];
  ["VENDEDOR", "ELEMENTOS", "TOTAL VENTA", "COMISIÓN"].forEach((h, c) => {
    const cell = rs.getCell(1, c + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: INK } };
    cell.alignment = { horizontal: c ? "center" : "left" };
  });
  summaryRows.forEach((s, n) => {
    const row = n + 2;
    rs.getCell(row, 1).value = s.name;
    rs.getCell(row, 2).value = { formula: `'Hoja1'!${s.qtyRef}` };
    rs.getCell(row, 3).value = { formula: `'Hoja1'!${s.saleRef}` };
    rs.getCell(row, 4).value = plain(s.fee);
    for (let c = 1; c <= 4; c++) {
      const cell = rs.getCell(row, c);
      cell.border = box;
      if (n % 2) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      if (c > 1) cell.alignment = { horizontal: "center" };
    }
    rs.getCell(row, 3).numFmt = rs.getCell(row, 4).numFmt = "#,##0.00";
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
