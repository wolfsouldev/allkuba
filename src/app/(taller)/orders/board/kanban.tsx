"use client";
import {FormSelect} from "@/components/form-select";
import { useState } from "react";
import Link from "next/link";
import { states } from "@/lib/orders";
import { changeStatus } from "../actions";
type Card = { number: number; name: string; client: string; status: string };
export function Kanban({ rows }: { rows: Card[] }) {
  const [over, H] = useState(""),
    [msg, M] = useState("");
  async function move(number: number, status: string) {
    try {
      M((await changeStatus(number, status)) || "Estado actualizado.");
    } catch {
      M("Comprueba tu conexión.");
    }
  }
  return (
    <>
      <div className="board">
        {Object.entries(states)
          .filter(([k]) => k !== "CANCELLED")
          .map(([k, v]) => {
            const list = rows.filter((r) => r.status === k);
            return (
              <section
                className={over === k ? "dragover" : ""}
                key={k}
                onDragOver={(e) => {
                  e.preventDefault();
                  H(k);
                }}
                onDragLeave={() => H("")}
                onDrop={(e) => {
                  e.preventDefault();
                  H("");
                  const n = Number(
                    e.dataTransfer.getData("application/x-order"),
                  );
                  if (rows.some((r) => r.number === n)) void move(n, k);
                }}
              >
                <h3>
                  {v} <small>{list.length}</small>
                </h3>
                {list.map((r) => (
                  <div
                    className="card"
                    key={r.number}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData(
                        "application/x-order",
                        String(r.number),
                      )
                    }
                  >
                    <Link href={"/orders/" + r.number}>
                      <small>Pedido #{r.number}</small>
                      <b>{r.name}</b>
                    </Link>
                    <span>{r.client}</span>
                    <FormSelect
                      aria-label={"Mover pedido " + r.number}
                      value={k}
                      onChange={(e) => void move(r.number, e.target.value)}
                    >
                      {Object.entries(states)
                        .filter(([k]) => k !== "CANCELLED")
                        .map(([key, name]) => (
                          <option key={key} value={key}>
                            {name}
                          </option>
                        ))}
                    </FormSelect>
                  </div>
                ))}
                {!list.length && <small>Sin trabajos en este estado.</small>}
              </section>
            );
          })}
      </div>
      <p role="status">{msg}</p>
    </>
  );
}
