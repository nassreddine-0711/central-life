/* ============================================================
   PLANIFICADOR — tus próximas semanas (como tu Google Doc de
   exámenes), más una vista de mes y la lista de lo ya hecho.
============================================================ */
import { useState } from "react";
import { format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { Flag, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { MonthView } from "@/features/cerebro/TaskComponents";
import { HistorialView } from "@/features/cerebro/HistorialView";
import type { DayPart } from "@/features/cerebro/types";
import { useNow } from "@/features/dia/DiaContext";
import { dayAnchorISO } from "@/features/dia/dayParts";
import { KEY_DATE_STYLE } from "@/features/dia/components";
import { PlannerWeeks } from "@/features/dia/planner/PlannerWeeks";
import { AddBlockDialog } from "@/features/dia/planner/AddBlockDialog";
import { KeyDateDialog } from "@/features/dia/planner/KeyDateDialog";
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
  const { tasks, fadingIds, toggleTask, delTask, updateTask, openTaskDialog } = useCerebro();
  const now = useNow(60_000);
  const [view, setView] = useState<View>("semanas");
  const [weeks, setWeeks] = useState(3);
  const [pastWeeks, setPastWeeks] = useState(0);
  const [addTarget, setAddTarget] = useState<{ date: Date; part: DayPart } | null>(null);
  const [keyDate, setKeyDate] = useState<{ open: boolean; date?: Date }>({ open: false });
  const [tipoOpen, setTipoOpen] = useState(false);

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
            Tus próximas semanas. Arrastra para mover; toca un día para marcarlo libre o añadir una fecha clave.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setTipoOpen(true)}>
            <Repeat className="h-4 w-4" /> Semana tipo
          </Button>
          <Button size="sm" onClick={() => setKeyDate({ open: true })}>
            <Flag className="h-4 w-4" /> Fecha clave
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
              onClick={() => openTaskDialog({ editId: t.id })}
              className={cn("shrink-0 rounded-xl border px-3 py-2 text-left", KEY_DATE_STYLE[t.eventType ?? "examen"])}
            >
              <p className="text-xs font-semibold">{t.title}</p>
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
          <Button variant="ghost" size="sm" className="mb-2" onClick={() => setPastWeeks((n) => n + 1)}>
            Ver semana anterior
          </Button>
          <PlannerWeeks
            pastWeeks={pastWeeks}
            weeks={weeks}
            onAdd={setAddTarget}
            onKeyDate={(date) => setKeyDate({ open: true, date })}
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
          onNewTask={(d, dayPart) => openTaskDialog({ defaultDate: dayAnchorISO(d), defaultDayPart: dayPart })}
        />
      )}

      {view === "hechas" && (
        <HistorialView
          tasks={tasks.filter((t) => t.done)}
          onUncomplete={(id) => updateTask(id, { done: false, completedAt: undefined })}
          onDelete={delTask}
        />
      )}

      <AddBlockDialog target={addTarget} onClose={() => setAddTarget(null)} />
      <KeyDateDialog open={keyDate.open} date={keyDate.date} onClose={() => setKeyDate({ open: false })} />
      <SemanaTipoDialog open={tipoOpen} onClose={() => setTipoOpen(false)} />
    </div>
  );
}
