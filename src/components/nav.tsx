"use client";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "./ui/sidebar";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  Warehouse,
  Store,
  Contact,
  Users,
  Calculator,
  Settings2,
  LogOut,
  Wallet,
  DatabaseBackup,
  Menu,
  Files,
  HandCoins,
  ChartColumn,
  PanelsTopLeft,
} from "lucide-react";
export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const { setOpenMobile } = useSidebar();
  const links = [
    { name: "Inicio", url: "/", icon: LayoutDashboard },
    { name: "Pedidos", url: "/orders", icon: ClipboardList },
    { name: "Calendario", url: "/orders/board", icon: CalendarDays },
    { name: "Clientes", url: "/customers", icon: Users },
    { name: "Almacén", url: "/inventory", icon: Warehouse },
    { name: "Productos", url: "/products", icon: PanelsTopLeft },
    { name: "Calculadoras", url: "/calculators", icon: Calculator },
    ...(admin
      ? [
          { name: "Ventas", url: "/sales", icon: Store },
          { name: "Vendedores", url: "/sellers", icon: Contact },
          { name: "Documentos", url: "/documents", icon: Files },
          { name: "Movimientos", url: "/finances", icon: Wallet },
          { name: "Estadísticas", url: "/analytics", icon: ChartColumn },
          { name: "Por cobrar", url: "/receivables", icon: HandCoins },
          {
            name: "Copias",
            url: "/settings/backups",
            icon: DatabaseBackup,
          },
          { name: "Usuarios", url: "/settings/users", icon: Settings2 },
        ]
      : []),
  ];
  const groups = [
    {
      name: "Taller",
      urls: [
        "/",
        "/orders",
        "/orders/board",
        "/customers",
        "/products",
        "/inventory",
      ],
    },
    { name: "Comercial", urls: ["/sales", "/sellers", "/documents"] },
    { name: "Finanzas", urls: ["/finances", "/receivables", "/analytics"] },
    {
      name: "Herramientas",
      urls: ["/calculators", "/settings/users", "/settings/backups"],
    },
  ];
  return (
    <div className="nav-index">
      {groups.map((g) => {
        const entries = g.urls.flatMap((url) =>
          links.filter((l) => l.url === url),
        );
        if (!entries.length) return null;
        return (
          <section key={g.name}>
            <p>{g.name}</p>
            <SidebarMenu>
              {entries.map(({ name, url, icon: Icon }) => (
                <SidebarMenuItem key={url}>
                  <SidebarMenuButton
                    asChild
                    isActive={path === url}
                    tooltip={name}
                  >
                    <Link
                      aria-current={path === url ? "page" : undefined}
                      href={url}
                      onClick={() => setOpenMobile(false)}
                    >
                      <Icon />
                      <span>{name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </section>
        );
      })}
    </div>
  );
}
export function Logout() {
  return (
    <button
      className="ghost"
      onClick={async () => {
        try {
          const r = await fetch("/api/auth/sign-out", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}",
          });
          if (r.ok) location.assign("/login");
          else alert("No se pudo cerrar la sesión.");
        } catch {
          alert("Comprueba la conexión e inténtalo de nuevo.");
        }
      }}
    >
      <LogOut size={16} /> Salir
    </button>
  );
}
