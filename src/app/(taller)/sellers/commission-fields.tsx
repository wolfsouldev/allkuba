"use client";
import { useState } from "react";
import { FormSelect } from "@/components/form-select";
import { commissionKinds, type CommissionKind } from "@/lib/commission";

/** Elige cómo se calcula la comisión y pide solo el dato que corresponde. */
export function CommissionFields({
  kind: initial = "PERCENT",
  pct = "0",
  fixed = "",
}: {
  kind?: CommissionKind;
  pct?: string;
  fixed?: string;
}) {
  const [kind, setKind] = useState<CommissionKind>(initial);
  return (
    <>
      <label>
        Tipo de comisión
        <FormSelect
          aria-label="Tipo de comisión"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as CommissionKind)}
        >
          {Object.entries(commissionKinds).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </FormSelect>
      </label>
      {kind === "PERCENT" ? (
        <label>
          Comisión habitual (% de la venta)
          <input
            name="pct"
            type="number"
            min="0"
            max="100"
            step=".01"
            required
            defaultValue={pct}
          />
        </label>
      ) : (
        <label>
          {kind === "FIXED"
            ? "Monto fijo por partida"
            : "Monto fijo por unidad"}
          <input
            name="fixed"
            inputMode="decimal"
            pattern="\d{1,9}([.,]\d{1,2})?"
            required
            defaultValue={fixed}
            placeholder="Ej. 15,00"
          />
          <small>
            {kind === "FIXED"
              ? "Se paga una vez por cada partida, sin importar la cantidad."
              : "Se multiplica por la cantidad de unidades de la partida."}{" "}
            Se aplica en la moneda del pedido.
          </small>
        </label>
      )}
    </>
  );
}
