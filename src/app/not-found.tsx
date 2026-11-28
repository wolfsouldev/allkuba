import Link from "next/link";
export default function Page() {
  return (
    <section className="paper edit">
      <h2>Página no disponible</h2>
      <p>No existe o no tienes acceso.</p>
      <Link href="/">Volver al taller</Link>
    </section>
  );
}
