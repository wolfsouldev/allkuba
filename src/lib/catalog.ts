import { db } from "./db";
import { isCommissionKind } from "./commission";
export const priceInput = (n: bigint | null) =>
  n === null ? "" : String(n / 100n) + "." + String(n % 100n).padStart(2, "0");
export async function catalogOptions() {
  return (
    await db.product.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: {
        supplies: {
          select: { accessoryId: true, perUnit: true },
          orderBy: { accessoryId: "asc" },
        },
      },
    })
  ).map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    currency: p.currency,
    price: priceInput(p.unitPriceMinor),
    supplies: p.supplies,
  }));
}
export async function supplyOptions(admin: boolean) {
  const [accessories, sellers] = await Promise.all([
    db.accessory.findMany({
      select: { id: true, name: true, stock: true },
      orderBy: { name: "asc" },
    }),
    admin
      ? db.seller.findMany({
          select: {
            id: true,
            name: true,
            bps: true,
            active: true,
            commissionKind: true,
            commissionMinor: true,
          },
          orderBy: { name: "asc" },
        })
      : [],
  ]);
  return {
    accessories,
    sellers: sellers.map(({ commissionKind, commissionMinor, ...s }) => ({
      ...s,
      kind: isCommissionKind(commissionKind) ? commissionKind : "PERCENT",
      fixed: priceInput(commissionMinor),
    })),
  };
}
