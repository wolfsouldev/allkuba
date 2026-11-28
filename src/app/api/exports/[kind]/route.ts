import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import ExcelJS from "exceljs";
import { total, stateName, today } from "@/lib/orders";
import { kinds } from "@/lib/ledger";
function amount(n: bigint | null) {
  if (n === null) return null;
  const abs = n < 0n ? -n : n;
  return abs < 1000000000000000n
    ? Number(n) / 100
    : (n < 0n ? "-" : "") +
        String(abs / 100n) +
        "." +
        String(abs % 100n).padStart(2, "0");
}
export async function GET(
  req: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const u = (await getSession(req.headers))?.user;
  if (u?.role !== "ADMIN") return new Response(null, { status: 403 });
  const { kind } = await params;
  if (kind !== "pedidos" && kind !== "movimientos")
    return new Response(null, { status: 404 });
  const w = new ExcelJS.Workbook(),
    s = w.addWorksheet(kind === "pedidos" ? "Pedidos" : "Movimientos", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
  const names =
    kind === "pedidos"
      ? [
          "Pedido",
          "Cliente",
          "Estado",
          "Entrega prevista",
          "Moneda",
          "Precio de venta",
        ]
      : [
          "Movimiento",
          "Fecha",
          "Tipo",
          "Pedido",
          "Descripción",
          "Categoría",
          "Método",
          "Moneda",
          "Importe original",
          "Tasa por USD",
          "Equivalente USD",
          "Tasa por moneda del pedido",
          "Importe aplicado al pedido",
          "Moneda del pedido",
          "Anula movimiento",
        ];
  s.columns = names.map((header, i) => ({
    header,
    key: "col" + i,
    width: i < 2 ? 19 : 27,
  }));
  if (kind === "pedidos") {
    for (const r of await db.order.findMany({
      include: { customer: true, items: true },
      orderBy: { number: "asc" },
    }))
      s.addRow([
        r.number,
        r.customer.name,
        stateName(r.status),
        r.due,
        r.currency,
        amount(total(r.items)),
      ]);
    s.getColumn(6).numFmt = "#,##0.00";
  } else {
    for (const r of await db.financialTransaction.findMany({
      include: { order: { select: { currency: true } } },
      orderBy: { id: "asc" },
    }))
      s.addRow([
        r.id,
        r.day,
        kinds[r.kind as keyof typeof kinds],
        r.orderNumber,
        r.description,
        r.category,
        r.method,
        r.currency,
        amount(r.amountMinor),
        r.baseRate,
        amount(r.baseMinor),
        r.orderRate,
        amount(r.orderMinor),
        r.order?.currency,
        r.reversalOf,
      ]);
    for (const i of [9, 11, 13]) s.getColumn(i).numFmt = "#,##0.00";
  }
  s.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  s.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF193557" },
  };
  s.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: names.length },
  };
  return new Response(new Uint8Array(await w.xlsx.writeBuffer()), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="allkuba-' + kind + "-" + today() + '.xlsx"',
      "Cache-Control": "private, no-store",
    },
  });
}
