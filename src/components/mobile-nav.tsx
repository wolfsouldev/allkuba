"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, ClipboardList, House, Warehouse } from "lucide-react";

const links = [
  { href: "/", text: "Inicio", Icon: House },
  { href: "/orders", text: "Pedidos", Icon: ClipboardList },
  { href: "/inventory", text: "Almacén", Icon: Warehouse },
  { href: "/calculators", text: "Cálculos", Icon: Calculator },
] as const;

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="mobile-dock" aria-label="Accesos rápidos">
      {links.map(({ href, text, Icon }) => {
        const active =
          pathname === href ||
          (href !== "/" && pathname.startsWith(href + "/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={20} aria-hidden />
            <span>{text}</span>
          </Link>
        );
      })}
    </nav>
  );
}
