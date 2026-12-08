/* ============================================================
   MÁS — todo lo demás. Herramientas que abres cuando las necesitas,
   no cosas que te piden atención cada día.
============================================================ */
import { Link } from "react-router-dom";
import { Archive, HeartPulse, History, Library, ListTodo, Plane, RotateCcw, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CARD, PageShell } from "@/features/dia/components";

const SECTIONS: { to: string; icon: LucideIcon; title: string; desc: string }[] = [
  { to: "/cerebro?tab=accion", icon: ListTodo, title: "Tareas y proyectos", desc: "Calendario, semana, prioridades, proyectos y rutinas." },
  { to: "/cerebro?tab=biblioteca", icon: Library, title: "Libros, pelis e idiomas", desc: "Tu biblioteca mental." },
  { to: "/cerebro?tab=archivo", icon: Archive, title: "Apuntes y archivo", desc: "Notas, documentos y referencias." },
  { to: "/salud", icon: HeartPulse, title: "Salud", desc: "Comida, agua, actividad y medidas." },
  { to: "/viajes", icon: Plane, title: "Viajes", desc: "Países visitados y por visitar." },
  { to: "/finanzas", icon: Wallet, title: "Finanzas", desc: "Gastos, ingresos y categorías." },
  { to: "/objetivos", icon: History, title: "Evolución temporal", desc: "Roadmap y objetivos a largo plazo." },
  { to: "/historial", icon: RotateCcw, title: "Historial de versiones", desc: "Recupera cualquier versión anterior de tus datos." },
];

export default function Mas() {
  return (
    <PageShell title="Más" subtitle="Todo lo demás, para cuando lo necesites.">
      <div className="grid gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <Link
            key={s.to}
            to={s.to}
            className={cn(CARD, "group flex items-start gap-3 transition-colors hover:border-primary/40")}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <s.icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{s.title}</p>
              <p className="text-xs text-muted-foreground">{s.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </PageShell>
  );
}
