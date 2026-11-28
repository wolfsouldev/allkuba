// Deliberately local-only. This fixture never clears or updates business records.
import { PrismaClient } from "@prisma/client";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const db = new PrismaClient({
  datasourceUrl: "file:" + path.join(root, "data/taller.db"),
});
const marker = "allkuba-demo-v1:";
const names = [
  "Alba",
  "Raúl",
  "Lucía",
  "Elena",
  "Daniel",
  "Iván",
  "Carla",
  "Ana",
];
const surnames = ["García", "Reyes", "Pérez", "Ruiz", "Díaz", "Ramos"];
const catalog = [
  ["Ventana corrediza", "Ventanas", 180],
  ["Puerta abatible", "Puertas", 350],
  ["Mampara fija", "Mamparas", 220],
  ["Clóset de dos hojas", "Clósets", 410],
  ["Balconera de cristal", "Balconeras", 275],
  ["Bajo de meseta", "Cocinas", 320],
];
try {
  await db.$transaction(
    async (tx) => {
      if (
        await tx.order.count({ where: { requestKey: { startsWith: marker } } })
      ) {
        console.log("El lote demo ya existe. Sin cambios.");
        return;
      }
      const user = await tx.user.findFirstOrThrow({ where: { role: "ADMIN" } });
      const products = await Promise.all(
        catalog.map(([name, category, price]) =>
          tx.product.create({
            data: {
              name,
              category,
              description: "Producto de demostración",
              currency: "USD",
              unitPriceMinor: BigInt(price * 100),
            },
          }),
        ),
      );
      const clients = [];
      for (let i = 0; i < 36; i++)
        clients.push(
          await tx.customer.create({
            data: {
              name:
                names[i % 8] + " " + surnames[Math.floor(i / 8)] + " (demo)",
              notes: "Cliente ficticio de demostración.",
            },
          }),
        );
      const anchor = new Date(
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/Havana",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date()) + "T12:00:00Z",
      );
      for (let i = 0; i < 120; i++) {
        const age = Math.floor(i * 1.5),
          createdAt = new Date(+anchor - age * 86400000),
          day = createdAt.toISOString().slice(0, 10),
          status =
            age < 5
              ? "PENDING"
              : age < 14
                ? "IN_PRODUCTION"
                : age < 22
                  ? "READY"
                  : "DELIVERED";
        const cur = ["USD", "USD", "CUP", "USD", "EUR", "MLC", "USD"][i % 7],
          rate = cur === "CUP" ? 300 : 1,
          j = (i + Math.floor(i / 5)) % 6,
          qty = 1 + (i % 3),
          price = BigInt((catalog[j][2] + (i % 9) * 7) * 100),
          base = price * BigInt(qty),
          rows = [];
        for (const [kind, fraction, category] of [
          ["PAYMENT", i % 4 === 0 ? 50 : 100, ""],
          [
            "EXPENSE",
            25 + (i % 21),
            ["Aluminio", "Cristal", "Transporte", "Accesorios"][i % 4],
          ],
        ]) {
          const usd = (base * BigInt(fraction)) / 100n,
            amount = usd * BigInt(rate);
          rows.push({
            key: marker + i + kind,
            kind,
            currency: cur,
            amountMinor: amount,
            baseMinor: usd,
            baseRate: String(rate),
            orderMinor: amount,
            orderRate: "1",
            method: ["Efectivo", "Transferencia", "Otra"][
              (i + Number(kind === "EXPENSE")) % 3
            ],
            category,
            description: "Demostración · " + catalog[j][0],
            day,
            createdAt,
            userId: user.id,
          });
        }
        await tx.order.create({
          data: {
            requestKey: marker + i,
            customerId: clients[i % 36].id,
            currency: cur,
            status,
            createdAt,
            due: new Date(+createdAt + 14 * 86400000)
              .toISOString()
              .slice(0, 10),
            notes: "Pedido de demostración",
            items: {
              create: {
                productId: products[j].id,
                name: catalog[j][0],
                quantity: qty,
                unitPriceMinor: price * BigInt(rate),
              },
            },
            history: { create: { status, userId: user.id, createdAt } },
            movements: { create: rows },
          },
        });
      }
      console.log(
        "Lote demo: 36 clientes, 6 productos, 120 pedidos y 240 movimientos.",
      );
    },
    { timeout: 60000 },
  );
} finally {
  await db.$disconnect();
}
