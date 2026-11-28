import Link from "next/link";
import { ArrowUpRight, Layers3 } from "lucide-react";
import { Workshop } from "./workshop";

export default function Page() {
  return (
    <>
      <div className="bench-heading">
        <div>
          <p className="eyebrow">UTILIDADES / BANCO DE TRABAJO</p>
          <h1>Calculadoras del taller</h1>
          <p className="sub">
            Toma medidas, estima materiales y prepara el precio del trabajo.
          </p>
        </div>
        <Link className="bench-link" href="/calculators/templates">
          <Layers3 size={18} aria-hidden /> Plantillas de fabricación{" "}
          <ArrowUpRight size={15} aria-hidden />
        </Link>
      </div>
      <Workshop />
    </>
  );
}
