/* ============================================================
   PLANIFICADOR — tus próximas semanas (como tu Google Doc de
   exámenes), más una vista de mes y la lista de lo ya hecho.
   Todo se añade, cambia y borra desde la misma ventana
   (PlanItemDialog): tareas, citas y fechas importantes.
============================================================ */
import { useState } from "react";
import { format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { Plus, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { MonthView } from "@/features/cerebro/TaskComponents";
import { HistorialView } from "@/features/cerebro/HistorialView";
import { useNow } from "@/features/dia/DiaContext";
import { KEY_DATE_STYLE } from "@/features/dia/components";
import { PlannerWeeks } from "@/features/dia/planner/PlannerWeeks";
import { PlanItemDialog, type PlanDialogState } from "@/features/dia/planner/PlanItemDialog";
import { SemanaTipoDialog } from "@/features/dia/planner/SemanaTipoDialog";
import { ExamSetupCard } from "@/features/dia/planner/ExamSetupCard";
import { daysLeftLabel } from "@/features/dia/planner/plannerUtils";

type View = "semanas" | "mes" | "hechas";
const VIEWS: { key: View; label: string }[] = [
  { key: "semanas", label: "Semanas" },
  { key: "mes", label: "Mes" },
  { key: "hechas", label: "Hechas" },
];

export default function Planificador() {
  const { tasks, fadingIds, toggleTask, delTask, updateTask } = useCerebro();
  const now = useNow(60_000);
  const [view, setView] = useState<View>("semanas");
  const [weeks, setWeeks] = useState(3);
  const [pastWeeks, setPastWeeks] = useState(0);
  const [dialog, setDialog] = useState<PlanDialogState>(null);
  const [tipoOpen, setTipoOpen] = useState(false);
  const edit = (taskId: string) => setDialog({ mode: "edit", taskId });

  const upcoming = tasks
    .filter((t) => t.kind === "event" && t.eventType && !t.done && t.date && new Date(t.date) >= startOfDay(now))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 8);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight">Planificador</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Toca <strong>+</strong> para añadir, toca cualquier cosa para cambiarla o borrarla y arrástrala para moverla.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setTipoOpen(true)}>
            <Repeat className="h-4 w-4" /> Semana tipo
          </Button>
          <Button size="sm" onClick={() => setDialog({ mode: "new", date: now })}>
            <Plus className="h-4 w-4" /> Añadir
          </Button>
        </div>
      </header>

      <ExamSetupCard />

      {upcoming.length > 0 && (
        <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          {upcoming.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => edit(t.id)}
              className={cn("shrink-0 rounded-xl border px-3 py-2 text-left", KEY_DATE_STYLE[t.eventType ?? "examen"])}
            >
              <p className="text-xs font-semibold">{t.time ? `${t.time} · ` : ""}{t.title}</p>
              <p className="text-[11px] opacity-80">
                {format(new Date(t.date!), "EEE d MMM", { locale: es })} · {daysLeftLabel(new Date(t.date!), now)}
              </p>
            </button>
          ))}
        </div>
      )}

      <div className="mb-4 inline-flex rounded-full border border-border bg-card/60 p-1">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => setView(v.key)}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              view === v.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === "semanas" && (
        <>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPastWeeks((n) => n + 1)}>
              Ver semana anterior
            </Button>
            <Legend />
          </div>
          <PlannerWeeks
            pastWeeks={pastWeeks}
            weeks={weeks}
            onAdd={({ date, part, type }) => setDialog({ mode: "new", date, part, type })}
            onEdit={edit}
            onEditFixed={() => setTipoOpen(true)}
          />
          <Button variant="outline" className="mt-5 w-full" onClick={() => setWeeks((n) => n + 3)}>
            Ver 3 semanas más
          </Button>
        </>
      )}

      {view === "mes" && (
        <MonthView
          tasks={tasks}
          fadingIds={fadingIds}
          onToggle={toggleTask}
          onDelete={delTask}
          onUpdate={updateTask}
          onNewTask={(d, dayPart) => setDialog({ mode: "new", date: d, part: dayPart })}
        />
      )}

      {view === "hechas" && (
        <HistorialView
          tasks={tasks.filter((t) => t.done)}
          onUncomplete={(id) => updateTask(id, { done: false, completedAt: undefined })}
          onDelete={delTask}
        />
      )}

      <PlanItemDialog state={dialog} onClose={() => setDialog(null)} />
      <SemanaTipoDialog open={tipoOpen} onClose={() => setTipoOpen(false)} />
    </div>
  );
}

/** Qué significa cada color de día. */
function Legend() {
  const items = [
    { c: "bg-red-500/40", l: "Examen" },
    { c: "bg-orange-500/40", l: "Entrega o presentación" },
    { c: "bg-sky-500/40", l: "Otra fecha importante" },
    { c: "bg-emerald-500/40", l: "Día libre" },
  ];
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {items.map((i) => (
        <span key={i.l} className="inline-flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-sm", i.c)} />{i.l}</span>
      ))}
    </div>
  );
}
