"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="paper edit">
      <h2>No se pudo abrir esta pantalla</h2>
      <p>Comprueba tu conexión y vuelve a intentarlo.</p>
      <button onClick={reset}>Volver a intentar</button>
    </section>
  );
}
