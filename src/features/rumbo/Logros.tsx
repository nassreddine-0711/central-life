/* "Lo que ya has logrado": números que se acumulan y nunca se pierden. */
import { startOfMonth } from "date-fns";
import { Award, BookOpen, CalendarCheck, CheckCircle2, Dumbbell, Plane, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { useKnowledge } from "@/features/knowledge/KnowledgeContext";
import { useTravel } from "@/features/travel/TravelContext";
import { useHealth } from "@/features/health/HealthContext";
import { useDia } from "@/features/dia/DiaContext";
import { CARD } from "@/features/dia/components";

function Stat({ icon: Icon, value, label }: { icon: LucideIcon; value: number; label: string }) {
  return (
    <div className={cn(CARD, "flex items-center gap-3 p-3")}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-none tabular-nums">{value}</p>
        <p className="mt-1 text-[11px] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function Logros() {
  const { tasks, projects } = useCerebro();
  const { books } = useKnowledge();
  const { entries } = useTravel();
  const { records } = useHealth();
  const dia = useDia();

  const monthStart = startOfMonth(new Date());
  const monthKey = monthStart.toISOString().slice(0, 7);
  const doneThisMonth = tasks.filter((t) => t.done && t.completedAt && new Date(t.completedAt) >= monthStart).length;
  const wonTotal = dia.wonDays().length;
  const trainingThisMonth = Object.entries(records).filter(([d, r]) => d.startsWith(monthKey) && (r.activities?.length ?? 0) > 0).length;
  const booksRead = books.filter((b) => b.status === "read").length;
  const countries = Object.values(entries).filter((e) => e.status === "visited").length;
  const finished = projects.filter((p) => p.status === "done");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat icon={CalendarCheck} value={wonTotal} label="días ganados en total" />
        <Stat icon={CheckCircle2} value={doneThisMonth} label="tareas hechas este mes" />
        <Stat icon={Dumbbell} value={trainingThisMonth} label="días entrenados este mes" />
        <Stat icon={Award} value={finished.length} label="proyectos terminados" />
        <Stat icon={BookOpen} value={booksRead} label="libros leídos" />
        <Stat icon={Plane} value={countries} label="países visitados" />
      </div>
      {finished.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {finished.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600">
              <Award className="h-3.5 w-3.5" /> {p.title}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
