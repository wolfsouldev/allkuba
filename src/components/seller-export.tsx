"use client";
import { useState } from "react";
import { FileSpreadsheet, Download } from "lucide-react";
import { WorkModal } from "./work-modal";
import { FormSelect } from "./form-select";

/**
 * Botón que abre una ventana sencilla para bajar el Excel de pedidos por vendedor:
 * se elige el periodo, la moneda y cuánto se paga por elemento, y se descarga.
 */
export function SellerExport({
  from,
  to,
  currencies,
}: {
  from: string;
  to: string;
  currencies: string[];
}) {
  const [desde, setDesde] = useState(from),
    [hasta, setHasta] = useState(to),
    [moneda, setMoneda] = useState(currencies[0] ?? "USD");
  const href =
    "/api/exports/vendedores?" +
    new URLSearchParams({
      ...(desde && { desde }),
      ...(hasta && { hasta }),
      moneda,
    });
  return (
    <WorkModal
      title="Excel por vendedor"
      description="Un bloque por vendedor con sus trabajos y pedidos, y el cuadro de liquidación al lado."
      trigger={
        <button type="button">
          <FileSpreadsheet size={16} aria-hidden /> Excel por vendedor
        </button>
      }
    >
      <div className="control-form">
        <div className="pair">
          <label>
            Desde
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </label>
          <label>
            Hasta
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </label>
        </div>
        <label>
          Moneda
          <FormSelect aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormSelect>
        </label>
        <small>
          Entran los pedidos creados en esas fechas (sin cancelados). Deja las fechas vacías para
          incluir todos.
        </small>
        <a className="export-link" href={href} download>
          <Download size={16} aria-hidden /> Descargar Excel
        </a>
      </div>
    </WorkModal>
  );
}
