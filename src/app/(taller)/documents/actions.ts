"use server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, total, today, orderSchema, minor } from "@/lib/orders";
import { figures } from "@/lib/ledger";
import { randomUUID } from "node:crypto";
import { makePdf, documentRoot, type Snapshot } from "@/lib/documents/pdf";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { syncOrderStock, StockError } from "@/lib/order-stock";
import { revalidatePath } from "next/cache";
import { z } from "zod";
class SaleError extends Error {}
export async function issue(
  key: string,
  order: number | null,
  payment: number | null,
  standalone?: unknown,
  invoice = false,
) {
  const user = await currentUser();
  if (user.role !== "ADMIN" || !z.uuid().safeParse(key).success)
    return { error: "No tienes permiso para emitir este documento." };
  let generatedFile: string | undefined;
  try {
    const result = await db.$transaction(
      async (tx) => {
        const prior = await tx.document.findUnique({ where: { key } });
        if (prior) return prior.id;
        if (invoice && (!order || payment)) throw Error();
        if (invoice) {
          const prev = await tx.document.findFirst({
            where: { orderNumber: order, kind: "FAC" },
          });
          if (prev) return prev.id;
        }
        const kind = invoice ? "FAC" : payment ? "REC" : "PRE",
          id = randomUUID(),
          s: Snapshot = {
            code: "",
            business: "Allkuba Ruiz",
            date: today(),
            title: invoice
              ? "Factura de venta"
              : payment
                ? "Recibo de pago"
                : "Presupuesto",
            client: "",
            order: "",
            lines: [],
            summary: [],
            note: "Gracias por confiar en Allkuba Ruiz.",
          };
        let orderNumber = order;
        if (payment) {
          const p = await tx.financialTransaction.findUniqueOrThrow({
            where: { id: payment },
            include: {
              receipt: true,
              correction: true,
              order: {
                include: { customer: true, items: true, movements: true },
              },
            },
          });
          if (!p.order || p.kind !== "PAYMENT" || p.reversalOf || p.correction)
            throw Error();
          if (p.receipt) return p.receipt.id;
          orderNumber = p.order.number;
          s.client = p.order.customer.name;
          const sale = total(p.order.items),
            f = figures(p.order.movements, sale),
            bal = p.order.status === "CANCELLED" ? -f.paid : f.balance;
          s.summary = [
            {
              label: "Importe recibido",
              value: money(p.amountMinor, p.currency),
            },
            { label: "Fecha del cobro", value: p.day },
            { label: "Forma de pago", value: p.method },
            { label: "Valor del pedido", value: money(sale, p.order.currency) },
            {
              label: "Total cobrado al emitir",
              value: money(f.paid, p.order.currency),
            },
            {
              label:
                bal !== null && bal < 0n
                  ? "Saldo a favor al emitir"
                  : "Pendiente al emitir",
              value: money(
                bal !== null && bal < 0n ? -bal : bal,
                p.order.currency,
              ),
            },
          ];
        } else {
          let currency, items;
          if (order) {
            const o = await tx.order.findUniqueOrThrow({
              where: { number: order },
              include: {
                customer: true,
                items: {
                  include: { supplies: { include: { accessory: true } } },
                },
              },
            });
            s.client = o.customer.name;
            currency = o.currency;
            if (invoice && o.status === "CANCELLED")
              throw new SaleError("No se puede facturar un pedido cancelado.");
            items = o.items.map((i) => ({
              ...i,
              name:
                i.name +
                (i.widthMm || i.heightMm
                  ? " · " +
                    (i.widthMm ?? "—") +
                    " × " +
                    (i.heightMm ?? "—") +
                    " mm"
                  : ""),
            }));
          } else {
            const x = orderSchema.parse(standalone);
            s.client = x.name;
            currency = x.currency;
            items = x.items.map((i) => ({
              name: i.name,
              quantity: i.quantity,
              unitPriceMinor: minor(i.price),
            }));
            if (x.notes) s.note = x.notes;
          }
          if (total(items) === null) return null;
          s.lines = items.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unit: money(i.unitPriceMinor, currency),
            subtotal: money(i.unitPriceMinor! * BigInt(i.quantity), currency),
          }));
          s.summary = [
            { label: "Importe total", value: money(total(items), currency) },
          ];
        }
        s.order = orderNumber ? "Pedido #" + orderNumber : "";
        const seq = await tx.sequence.upsert({
          where: { kind },
          create: { kind, value: 1 },
          update: { value: { increment: 1 } },
        });
        s.code = kind + "-" + String(seq.value).padStart(6, "0");
        const pdf = await makePdf(s);
        await mkdir(documentRoot, { recursive: true });
        await writeFile(path.join(documentRoot, id + ".pdf"), pdf, {
          flag: "wx",
          mode: 0o600,
        });
        generatedFile = path.join(documentRoot, id + ".pdf");
        await tx.document.create({
          data: {
            id,
            key,
            kind,
            code: s.code,
            orderNumber,
            paymentId: payment,
            userId: user.id,
            snapshot: JSON.stringify(s),
          },
        });
        // Los pedidos nuevos ya descontaron sus accesorios al guardarse; aquí solo se descuenta lo que
        // falte (por ejemplo en pedidos anteriores a este cambio).
        if (invoice && orderNumber)
          await syncOrderStock(tx, orderNumber, user.id, {
            kind: "INVOICE",
            reason: "Factura " + s.code,
            documentId: id,
          });
        return id;
      },
      { timeout: 20000 },
    );
    generatedFile = undefined;
    if (!result)
      return { error: "Define los precios antes de emitir el documento." };
    revalidatePath("/", "layout");
    return { id: result };
  } catch (e) {
    if (generatedFile) await unlink(generatedFile).catch(() => {});
    if (e instanceof SaleError || e instanceof StockError)
      return { error: e.message };
    return {
      error: "No se pudo emitir. Revisa los datos del pedido o del cobro.",
    };
  }
}
