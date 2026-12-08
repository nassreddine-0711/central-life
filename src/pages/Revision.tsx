/* ============================================================
   REVISIÓN SEMANAL — el domingo por la tarde, cosa a cosa:
   1. Cómo fue tu semana.
   2. Vaciar el Inbox general (una decisión cada vez).
   3. Lo que se quedó atrasado.
   4. Lo que viene en las próximas semanas.
============================================================ */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, format, isSameDay, isWithinInterval, parseISO, startOfDay, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import type { Task } from "@/features/cerebro/types";
import { useDia, useNow } from "@/features/dia/DiaContext";
import { CARD, KEY_DATE_STYLE, PageShell, WeekDays } from "@/features/dia/components";
import { inboxBucket, isInboxTask } from "@/features/dia/inbox";
import { ProjectPicker, ScheduleForm, useInboxActions } from "@/features/dia/review";
import { daysLeftLabel } from "@/features/dia/planner/plannerUtils";

const STEPS = ["Tu semana", "Inbox general", "Atrasadas", "Lo que viene"];

export default function Revision() {
  const now = useNow(60_000);
  const navigate = useNavigate();
  const { tasks, toggleTask, projects } = useCerebro();
  const dia = useDia();
  const actions = useInboxActions();
  const [step, setStep] = useState(0);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"none" | "schedule" | "project">("none");

  const todayStart = startOfDay(now);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });

  const doneThisWeek = useMemo(() => tasks.filter((t) => {
    if (!t.done || !t.completedAt) return false;
    try { return isWithinInterval(parseISO(t.completedAt), { start: weekStart, end: now }); } catch { return false; }
  }).length, [tasks, weekStart, now]);

  const generalQueue = tasks.filter((t) => isInboxTask(t) && inboxBucket(t, now) === "general" && !skipped.has(t.id));
  const overdueQueue = tasks.filter((t) =>
    !t.done && !t.inbox && !t.seriesId && t.kind !== "event" && t.date && new Date(t.date) < todayStart && !skipped.has(t.id));
  const upcoming = tasks
    .filter((t) => t.kind === "event" && t.eventType && !t.done && t.date
      && new Date(t.date) >= todayStart && new Date(t.date) < addDays(todayStart, 28))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  const next = () => { setMode("none"); setStep((s) => Math.min(s + 1, STEPS.length - 1)); };
  const skip = (t: Task) => { setMode("none"); setSkipped((s) => new Set(s).add(t.id)); };
  const after = () => setMode("none");

  const finish = () => {
    dia.markReviewDone(now);
    toast.success("Revisión hecha. Buena semana.");
    navigate("/ahora");
  };

  const current = step === 1 ? generalQueue[0] : step === 2 ? overdueQueue[0] : undefined;
  const remaining = step === 1 ? generalQueue.length : step === 2 ? overdueQueue.length : 0;
  const projectTitle = (t: Task) => projects.find((p) => p.id === t.projectId)?.title;

  return (
    <PageShell title="Revisión semanal" subtitle={`Paso ${step + 1} de ${STEPS.length} · ${STEPS[step]}`}>
      <Progress value={((step + 1) / STEPS.length) * 100} className="mb-6 h-1.5" />

      {step === 0 && (
        <div className={cn(CARD, "space-y-5 p-6")}>
          <p className="text-lg font-semibold">Así ha ido tu semana</p>
          <WeekDays date={now} />
          <p className="text-sm text-muted-foreground">
            {doneThisWeek === 1 ? "Has completado 1 tarea" : `Has completado ${doneThisWeek} tareas`} esta semana.
            Lo que no salió no cuenta en contra: ahora se ordena y se empieza de nuevo.
          </p>
          <Button size="lg" onClick={next} className="gap-2">Empezar <ArrowRight className="h-4 w-4" /></Button>
        </div>
      )}

      {(step === 1 || step === 2) && (
        current ? (
          <div className={cn(CARD, "space-y-5 p-6")}>
            <p className="text-xs text-muted-foreground">{remaining === 1 ? "Queda 1" : `Quedan ${remaining}`}</p>
            <div>
              <p className="break-words text-2xl font-semibold leading-snug">{current.title}</p>
              {step === 2 && current.date && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Era para el {format(new Date(current.date), "EEEE d 'de' MMMM", { locale: es })}
                  {projectTitle(current) ? ` · ${projectTitle(current)}` : ""}
                </p>
              )}
              {current.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{current.description}</p>}
            </div>

            {mode === "schedule" ? (
              <ScheduleForm
                defaultProjectId={current.projectId}
                onCancel={after}
                onConfirm={(d, p, pid) => { actions.schedule(current, d, p, pid); after(); }}
              />
            ) : mode === "project" ? (
              <ProjectPicker onCancel={after} onConfirm={(pid) => { actions.toProject(current, pid); after(); }} />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <Button onClick={() => setMode("schedule")}>{step === 1 ? "Ponerle día" : "Darle otro día"}</Button>
                {step === 1 ? (
                  <Button variant="outline" onClick={() => setMode("project")}>A un proyecto</Button>
                ) : (
                  <Button variant="outline" onClick={() => toggleTask(current.id)}>Ya está hecha</Button>
                )}
                {step === 1 && <Button variant="outline" onClick={() => actions.toIdeas(current)}>Guardar como idea</Button>}
                <Button variant="outline" onClick={() => actions.toBandeja(current)}>A la Bandeja (estos días)</Button>
                <Button variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => actions.remove(current)}>Borrar</Button>
                <Button variant="ghost" className="text-muted-foreground" onClick={() => skip(current)}>Decidir otro día</Button>
              </div>
            )}
          </div>
        ) : (
          <div className={cn(CARD, "space-y-4 p-6 text-center")}>
            <Check className="mx-auto h-8 w-8 text-emerald-500" />
            <p className="text-lg font-semibold">{step === 1 ? "Inbox general vacío." : "Nada atrasado pendiente."}</p>
            <Button onClick={next} className="gap-2">Siguiente <ArrowRight className="h-4 w-4" /></Button>
          </div>
        )
      )}

      {step === 3 && (
        <div className={cn(CARD, "space-y-4 p-6")}>
          <p className="text-lg font-semibold">Lo que viene en las próximas 4 semanas</p>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay fechas clave apuntadas.</p>
          ) : (
            <ul className="space-y-2">
              {upcoming.map((t) => (
                <li key={t.id} className={cn("flex items-center justify-between gap-3 rounded-xl border px-3 py-2", KEY_DATE_STYLE[t.eventType ?? "examen"])}>
                  <span className="min-w-0 truncate text-sm font-semibold">{t.title}</span>
                  <span className="shrink-0 text-xs">
                    {isSameDay(new Date(t.date!), now) ? "hoy" : `${format(new Date(t.date!), "d MMM", { locale: es })} · ${daysLeftLabel(new Date(t.date!), now)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted-foreground">
            Mira el Planificador y reparte las asignaturas en los huecos de la semana, como en tu Google Doc.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate("/planificador")}>Abrir Planificador</Button>
            <Button onClick={finish} className="gap-2"><Check className="h-4 w-4" /> Terminar revisión</Button>
          </div>
        </div>
      )}

      {step > 0 && (
        <Button variant="ghost" size="sm" className="mt-4" onClick={() => { setMode("none"); setStep((s) => s - 1); }}>
          Volver al paso anterior
        </Button>
      )}
    </PageShell>
  );
}
