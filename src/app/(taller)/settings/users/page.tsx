import { WorkModal } from "@/components/work-modal";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { Worker } from "./form";
export default async function Page() {
  if ((await currentUser()).role !== "ADMIN") notFound();
  const rows = await db.user.findMany({
    select: { id: true, name: true, username: true, role: true },
  });
  return (
    <>
      <p className="eyebrow">ADMINISTRACIÓN</p>
      <h1>Usuarios del taller</h1>
      <section className="paper edit">
        {rows.map((u) => (
          <div className="row" key={u.id}>
            <b>{u.name}</b>
            <span>{u.username}</span>
            <small>{u.role === "ADMIN" ? "Administrador" : "Trabajador"}</small>
          </div>
        ))}
      </section>
      <WorkModal title="Nuevo usuario" primary>
        <Worker />
      </WorkModal>
    </>
  );
}
