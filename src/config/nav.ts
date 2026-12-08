import { CalendarDays, Inbox, LayoutGrid, Sun } from "lucide-react";

/* Menú principal: solo lo del día a día. Todo lo demás (salud, viajes,
   finanzas, proyectos, apuntes…) vive dentro de "Más". */
export const navItems = [
  { title: "Ahora", url: "/ahora", icon: Sun },
  { title: "Hoy", url: "/hoy", icon: CalendarDays },
  { title: "Bandeja", url: "/bandeja", icon: Inbox },
  { title: "Más", url: "/mas", icon: LayoutGrid },
] as const;

const MAIN_URLS = ["/ahora", "/hoy", "/bandeja"];

/** ¿Está activo este botón del menú? "Más" se ilumina también en cualquier
 *  sección secundaria (salud, viajes, finanzas…). */
export function isNavActive(url: string, pathname: string): boolean {
  if (pathname === url) return true;
  return url === "/mas" && pathname !== "/" && !MAIN_URLS.includes(pathname);
}
