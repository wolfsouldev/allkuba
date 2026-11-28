import "./style.css";
import "./mobile.css";
import type { Viewport } from "next";
import { themeScript } from "@/components/theme-toggle";
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};
export const metadata = {
  title: "Allkuba Manager · Taller",
  description: "Gestión interna de carpintería de aluminio y cristal",
  icons: { icon: "/allkuba.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
