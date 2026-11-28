import { Brand } from "@/components/brand";
import { Login } from "./sign-in";
import { MapPin, ScanLine } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
export default function Page() {
  return (
    <main className="login">
      <div className="login-theme">
        <ThemeToggle />
      </div>
      <section className="folio">
        <Brand />
        <div className="drawing">
          <div className="plate">
            <span>
              <i /> OFICINA TÉCNICA
            </span>
            <span>LÁMINA 01 / 03</span>
          </div>
          <img
            src="/plano.svg"
            alt="Dibujo técnico de una ventana corrediza de dos hojas"
          />
          <div className="plate bottom">
            <span>VENTANA CORREDIZA</span>
            <ScanLine size={15} />
          </div>
        </div>
        <div>
          <p className="eyebrow light">GESTIÓN DEL TALLER</p>
          <h1>El taller, en orden.</h1>
          <p>Pedidos, medidas y entregas en un solo lugar.</p>
        </div>
        <small>
          <MapPin size={14} /> Matanzas, Cuba
        </small>
      </section>
      <section className="access">
        <div>
          <span className="eyebrow">
            <i /> ACCESO INTERNO
          </span>
          <h2>Iniciar sesión</h2>
          <p>Entra con tu cuenta del taller.</p>
          <Login />
          <p className="help">¿Necesitas acceso? Pídeselo al administrador.</p>
        </div>
      </section>
    </main>
  );
}
