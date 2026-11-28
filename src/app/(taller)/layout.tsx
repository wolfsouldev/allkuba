import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar";
import { currentUser } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { Nav, Logout } from "@/components/nav";
import Link from "next/link";
import { AlertBell } from "@/components/alert-bell";
import { getSystemAlerts } from "@/lib/alert-providers";
import { MobileNav } from "@/components/mobile-nav";
import { Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const u = await currentUser();
  const alerts = await getSystemAlerts({ userId: u.id, role: u.role });
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <Brand />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <Nav admin={u.role === "ADMIN"} />
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <div className="account-info">
            <b>{u.name}</b>
            <small>
              {u.role === "ADMIN" ? "Administración" : "Equipo de taller"}
            </small>
            <Logout />
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="app-shell min-w-0">
        <header className="app-header">
          <SidebarTrigger aria-label="Abrir menú del taller" />
          <span className="header-location">
            <i /> Taller de Matanzas
          </span>
          <span className="header-mobile-brand">Allkuba</span>
          <div className="header-actions">
            <ThemeToggle />
            <AlertBell alerts={alerts} />
            <Link className="primary" href="/orders/new">
              <Plus size={16} aria-hidden /> Nuevo pedido
            </Link>
          </div>
        </header>
        <section className="content w-full">{children}</section>
        <MobileNav />
      </SidebarInset>
    </SidebarProvider>
  );
}
