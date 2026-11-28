import Link from "next/link";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { supplyOptions, catalogOptions } from "@/lib/catalog";
import { db } from "@/lib/db";
import { OrderForm } from "./order-form";
export async function NewOrderScreen() {
  const user = await currentUser();
  const admin = user.role === "ADMIN";
  const [supplies, products, customers] = await Promise.all([
    supplyOptions(admin),
    catalogOptions(),
    db.customer.findMany({
      select: { id: true, name: true, phone: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return (
    <>
      <div className="order-page-head">
        <Link href="/orders" className="order-breadcrumb">
          <ArrowLeft size={16} aria-hidden /> Pedidos
        </Link>
        <p className="eyebrow">OPERACIONES / ALTA</p>
        <h1>Nuevo pedido</h1>
        <p className="sub">
          Registra el cliente, los trabajos y lo que necesitas del almacén.
          Puedes dejar el precio y la entrega pendientes.
        </p>
        <a href="#resumen-pedido" className="order-jump">
          <ClipboardList size={16} aria-hidden /> Ir al resumen
        </a>
      </div>
      <OrderForm
        {...supplies}
        admin={admin}
        products={products}
        customers={customers}
      />
    </>
  );
}
