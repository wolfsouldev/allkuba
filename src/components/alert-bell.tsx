"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Bell, BellOff, CircleAlert, Info } from "lucide-react";
import Link from "next/link";
import type { SystemAlert } from "@/lib/system-alerts";
import { WorkModal } from "./work-modal";

export function AlertBell({ alerts }: { alerts: SystemAlert[] }) {
  const count = alerts.length;
  const countLabel =
    count === 1 ? "1 alerta activa" : `${count} alertas activas`;
  return (
    <WorkModal
      title="Alertas del sistema"
      description="Los avisos permanecen aquí mientras siga pendiente la condición que los genera."
      trigger={
        <button
          type="button"
          className="alert-bell"
          aria-label={`Alertas del sistema: ${countLabel}`}
          title={countLabel}
        >
          <Bell size={20} aria-hidden />
          {count > 0 && <span aria-hidden>{count > 99 ? "99+" : count}</span>}
        </button>
      }
    >
      {count ? (
        <ul className="alert-list">
          {alerts.map((a) => {
            const Icon = a.severity === "info" ? Info : CircleAlert;
            return (
              <li
                key={a.key}
                className={`system-alert system-alert-${a.severity}`}
              >
                <Icon size={18} aria-hidden />
                <div>
                  <small>{a.category}</small>
                  <b>{a.title}</b>
                  <p>{a.description}</p>
                  <Dialog.Close asChild>
                    <Link href={a.href}>{a.action} →</Link>
                  </Dialog.Close>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="alert-empty">
          <BellOff size={22} aria-hidden />
          <b>No hay alertas activas</b>
          <span>Aquí aparecerán los avisos que requieran atención.</span>
        </div>
      )}
    </WorkModal>
  );
}
