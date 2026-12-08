/* "En qué estás ahora": los proyectos en curso, cuánto llevas, cuánto te falta y su diario. */
import { useState } from "react";
import { differenceInCalendarDays, startOfDay } from "date-fns";
import { BookOpen, Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import type { Project } from "@/features/cerebro/types";
import { CARD } from "@/features/dia/components";
import { projectColor } from "@/features/dia/planner/plannerUtils";
import { DiaryComposer } from "./DiaryComposer";
import { DiaryTimeline } from "./DiaryTimeline";

export function ActiveProjects({ onOpen }: { onOpen: (id: string) => void }) {
  const { projects, projectCategories } = useCerebro();
  const [diaryFor, setDiaryFor] = useState<Project | null>(null);
  const active = projects.filter((p) => p.status === "doing" && !p.archived);

  if (active.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No tienes proyectos en curso. Pasa alguno a "Proyecto en curso" en Más → Proyectos.
      </p>
    );
  }

  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        {active.map((p) => (
          <ProjectProgressCard key={p.id} project={p} color={projectColor(p, projectCategories)} onOpen={() => onOpen(p.id)} onDiary={() => setDiaryFor(p)} />
        ))}
      </div>
      <Dialog open={!!diaryFor} onOpenChange={(o) => !o && setDiaryFor(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader><DialogTitle>Diario · {diaryFor?.title}</DialogTitle></DialogHeader>
          {diaryFor && (
            <div className="space-y-5">
              <DiaryComposer projectId={diaryFor.id} autoFocus />
              <DiaryTimeline projectId={diaryFor.id} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ProjectProgressCard({ project, color, onOpen, onDiary }: { project: Project; color: string; onOpen: () => void; onDiary: () => void }) {
  const { tasks, objetivosFor, projectUpdatesFor } = useCerebro();
  const own = tasks.filter((t) => t.projectId === project.id && !t.eventType);
  const done = own.filter((t) => t.done).length;
  const objetivos = objetivosFor(project.id);
  const objDone = objetivos.filter((o) => o.stage === "done").length;
  const pct = own.length ? Math.round((done / own.length) * 100) : 0;
  const today = startOfDay(new Date());
  const nextTask = own
    .filter((t) => !t.done)
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))[0];
  const daysLeft = project.dueDate ? differenceInCalendarDays(new Date(project.dueDate), today) : null;
  const lastEntry = projectUpdatesFor(project.id)[0];

  return (
    <div className={cn(CARD, "flex flex-col gap-3")} style={{ borderLeft: `4px solid ${color}` }}>
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={onOpen} className="min-w-0 text-left">
          <p className="truncate font-semibold hover:underline">{project.title}</p>
          {project.description && <p className="line-clamp-1 text-xs text-muted-foreground">{project.description}</p>}
        </button>
        {daysLeft !== null && daysLeft >= 0 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            <Hourglass className="h-3 w-3" /> {daysLeft === 0 ? "hoy" : `${daysLeft} d`}
          </span>
        )}
      </div>

      <div>
        <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
          <span>{own.length === 0 ? "Sin tareas todavía" : `${done} de ${own.length} ${own.length === 1 ? "tarea hecha" : "tareas hechas"}`}{objetivos.length > 0 ? ` · ${objDone}/${objetivos.length} objetivos` : ""}</span>
          <span className="font-mono">{pct}%</span>
        </div>
        <Progress value={pct} className="h-1.5" />
      </div>

      {nextTask && <p className="text-xs"><span className="text-muted-foreground">Siguiente:</span> {nextTask.title}</p>}

      {lastEntry ? (
        <div className="flex gap-2 rounded-lg bg-muted/40 p-2">
          {lastEntry.photos?.[0] && <img src={lastEntry.photos[0]} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" />}
          <p className="line-clamp-2 text-xs text-muted-foreground">{lastEntry.text || "Foto del proceso"}</p>
        </div>
      ) : null}

      <div className="mt-auto flex gap-2">
        <Button size="sm" variant="outline" className="gap-1.5" onClick={onDiary}>
          <BookOpen className="h-3.5 w-3.5" /> Diario
        </Button>
        <Button size="sm" variant="ghost" onClick={onOpen}>Abrir</Button>
      </div>
    </div>
  );
}

