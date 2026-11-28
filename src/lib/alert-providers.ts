import { db } from "./db";
import type { SystemAlert } from "./system-alerts";

type AlertAudience = { userId: string; role: unknown };
type AlertProvider = (audience: AlertAudience) => Promise<SystemAlert[]>;

const warehouseAlerts: AlertProvider = async () => {
  const rows = await db.accessory.findMany({
    where: {
      stockAlertAt: { not: null },
      stock: { lte: db.accessory.fields.stockAlertAt },
    },
    orderBy: [{ stock: "asc" }, { name: "asc" }],
    select: { id: true, name: true, stock: true, stockAlertAt: true },
  });
  return rows.map((a) => ({
    key: "inventory:stock:" + a.id,
    category: "Almacén",
    severity: a.stock === 0 ? "critical" : "warning",
    title:
      a.stock === 0 ? `Sin existencias: ${a.name}` : `Stock bajo: ${a.name}`,
    description: `${a.stock} ud. disponibles · mínimo configurado: ${a.stockAlertAt} ud.`,
    href: `/inventory?accessory=${a.id}`,
    action: "Ver accesorio",
  }));
};

// Cada módulo aporta sus avisos activos. Abrir la campana nunca modifica el origen.
const providers: AlertProvider[] = [warehouseAlerts];
export async function getSystemAlerts(audience: AlertAudience) {
  const severityRank = { critical: 0, warning: 1, info: 2 };
  const batches = await Promise.all(
    providers.map((provider) => provider(audience)),
  );
  return batches
    .flat()
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}
