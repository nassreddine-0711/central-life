/* ============================================================
   MÁS — todo lo demás. Herramientas que abres cuando las necesitas,
   no cosas que te piden atención cada día.
============================================================ */
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import {
  Archive, Bell, CalendarRange, ClipboardCheck, Compass, FolderKanban, HeartPulse, History, Library, Plane, RotateCcw, Wallet, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { useDia, useNow } from "@/features/dia/DiaContext";
import { CARD, PageShell } from "@/features/dia/components";
import { inboxBucket, isInboxTask } from "@/features/dia/inbox";

interface Section { to: string; icon: LucideIcon; title: string; desc: string; badge?: number }

function SectionCard({ s, big }: { s: Section; big?: boolean }) {
  return (
    <Link to={s.to} className={cn(CARD, "group flex items-start gap-3 transition-colors hover:border-primary/40", big && "p-5")}>
      <div className={cn("flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary", big ? "h-11 w-11" : "h-9 w-9")}>
        <s.icon className={big ? "h-5 w-5" : "h-4 w-4"} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold", big ? "text-base" : "text-sm")}>{s.title}</p>
        <p className="text-xs text-muted-foreground">{s.desc}</p>
      </div>
      {!!s.badge && (
        <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">{s.badge}</span>
      )}
    </Link>
  );
}

export default function Mas() {
  const now = useNow(60_000);
  const { tasks } = useCerebro();
  const generalCount = tasks.filter((t) => isInboxTask(t) && inboxBucket(t, now) === "general").length;
  const { avisosUntil } = useDia();

  const semana: Section[] = [
    { to: "/planificador", icon: CalendarRange, title: "Planificador", desc: "Tus próximas semanas, exámenes y fechas clave." },
    { to: "/inbox", icon: ClipboardCheck, title: "Inbox general y revisión", desc: "Se vacía el domingo, cosa a cosa.", badge: generalCount },
    {
      to: "/avisos", icon: Bell, title: "Avisos",
      desc: avisosUntil
        ? `Rezos, semana tipo y exámenes en tu calendario · hasta el ${format(parseISO(avisosUntil), "d MMM", { locale: es })}.`
        : "Que el móvil te avise de los rezos, el gym y los exámenes.",
    },
  ];
  const rumbo: Section = { to: "/rumbo", icon: Compass, title: "Rumbo", desc: "Para cuando te pierdes: tus sueños, en qué estás y lo que ya has logrado." };
  const resto: Section[] = [
    { to: "/proyectos", icon: FolderKanban, title: "Proyectos", desc: "Asignaturas, agencia y todo lo que estás construyendo." },
    { to: "/biblioteca", icon: Library, title: "Biblioteca", desc: "Libros, pelis, series, podcasts y habilidades." },
    { to: "/archivo", icon: Archive, title: "Archivo", desc: "Notas, ideas y referencias." },
    { to: "/salud", icon: HeartPulse, title: "Salud", desc: "Comida, agua, actividad y medidas." },
    { to: "/viajes", icon: Plane, title: "Viajes", desc: "Países visitados y por visitar." },
    { to: "/finanzas", icon: Wallet, title: "Finanzas", desc: "Gastos, ingresos y categorías." },
    { to: "/objetivos", icon: History, title: "Evolución temporal", desc: "Tu yo de antes comparado con el de ahora." },
  ];

  return (
    <PageShell title="Más" subtitle="Todo lo demás, para cuando lo necesites.">
      <h2 className="mb-2 text-xs font-semibold text-muted-foreground">Tu semana</h2>
      <div className="mb-6 grid gap-3">
        {semana.map((s) => <SectionCard key={s.to} s={s} big />)}
      </div>

      <h2 className="mb-2 text-xs font-semibold text-muted-foreground">Cuando necesites motivación</h2>
      <div className="mb-6">
        <SectionCard s={rumbo} big />
      </div>

      <h2 className="mb-2 text-xs font-semibold text-muted-foreground">Tu segundo cerebro</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {resto.map((s) => <SectionCard key={s.to} s={s} />)}
      </div>

      <Link to="/historial" className="mt-8 flex items-center justify-center gap-2 text-xs text-muted-foreground hover:text-foreground">
        <RotateCcw className="h-3.5 w-3.5" /> Recuperar una versión anterior de tus datos
      </Link>
    </PageShell>
  );
}
