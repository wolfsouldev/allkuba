"use client";
import {FormSelect} from "@/components/form-select";
import { useActionState, useState } from "react";
import { SupplyEditor, type AccessoryOption, type Supply } from "@/components/supply-editor";
import { CloseOnSuccess } from "@/components/work-modal";
import { productAction } from "./actions";
import { currencies } from "@/lib/orders";
export function ProductForm({
  p,
  accessories = [],
}: {
  accessories?: AccessoryOption[];
  p?: {
    id: number;
    name: string;
    description: string;
    category: string;
    currency: string;
    price: string;
    active: boolean;
    supplies?: Supply[];
  };
}) {
  const [supplies, setSupplies] = useState<Supply[]>(p?.supplies ?? []);
  const [msg, act, busy] = useActionState(productAction, "");
  return (
    <form className="edit" action={act}>
      <CloseOnSuccess when={msg === "Producto guardado."} />
      <input type="hidden" name="id" defaultValue={p?.id} />
      <label>
        Nombre del producto
        <input required name="name" defaultValue={p?.name} maxLength={100} />
      </label>
      <div className="pair">
        <label>
          Categoría
          <input name="category" defaultValue={p?.category} />
        </label>
        <label>
          Descripción opcional
          <input
            name="description"
            maxLength={75}
            defaultValue={p?.description}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          Precio de referencia
          <input
            inputMode="decimal"
            name="price"
            defaultValue={p?.price}
            placeholder="Por valorar"
          />
        </label>
        <label>
          Moneda
          <FormSelect name="currency" defaultValue={p?.currency}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormSelect>
        </label>
      </div>
      <input type="hidden" name="supplies" value={JSON.stringify(supplies)} />
      <SupplyEditor
        accessories={accessories}
        value={supplies}
        onChange={setSupplies}
        title="Accesorios que usa"
        hint="Se cargan solos al añadir este producto a un pedido. Allí puedes cambiarlos sin afectar al catálogo."
        perLabel="por unidad"
      />
      {p && (
        <label>
          Archivar (ocultar en nuevos pedidos)
          <input type="checkbox" name="archive" defaultChecked={!p.active} />
        </label>
      )}
      <button disabled={busy}>Guardar producto</button>
      <small role="status">{msg}</small>
    </form>
  );
}
