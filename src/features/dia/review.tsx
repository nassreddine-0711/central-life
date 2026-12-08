/* Piezas para procesar cosas del Inbox (revisión semanal, Inbox general). */
import { useState } from "react";
import { addDays, format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { DAY_PART_LABEL, DAY_PART_ORDER, type DayPart, type Task } from "@/features/cerebro/types";
import { dayAnchorISO } from "./dayParts";
import { plannableProjects, taskCategoryFor } from "./planner/plannerUtils";

const NONE = "__none";

/** Acciones comunes sobre una cosa del Inbox. */
export function useInboxActions() {
  const { projects, projectCategories, apunteFolders, addApunteFolder, convertTaskToNote, updateTask, delTask } = useCerebro();

  const ideasFolderId = () => {
    const f = apunteFolders.find((x) => !x.parentId && !x.projectId && x.name.trim().toLowerCase() === "ideas");
    return (f ?? addApunteFolder("Ideas", null)).id;
  };

  return {
    /** Le pone día y tramo (y proyecto si se elige): sale del Inbox y aparece en el Planificador. */
    schedule: (t: Task, date: Date, part: DayPart, projectId?: string) => {
      const project = projectId ? projects.find((p) => p.id === projectId) : undefined;
      updateTask(t.id, {
        inbox: false,
        date: dayAnchorISO(date),
        dayPart: part,
        ...(project ? { projectId: project.id, category: taskCategoryFor(project, projectCategories) } : {}),
      });
    },
    /** A un proyecto, sin fecha: queda en sus tareas pendientes. */
    toProject: (t: Task, projectId: string) => {
      const project = projects.find((p) => p.id === projectId);
      if (!project) return;
      updateTask(t.id, {
        inbox: false,
        projectId: project.id,
        stage: "todo",
        category: taskCategoryFor(project, projectCategories),
      });
    },
    /** Se guarda como nota en la carpeta "Ideas" del Archivo. */
    toIdeas: (t: Task) => convertTaskToNote(t.id, ideasFolderId()),
    /** Vuelve a la Bandeja (y cuenta otra vez 7 días). */
    toBandeja: (t: Task) => updateTask(t.id, { inbox: true, inboxKind: "bandeja", inboxAt: new Date().toISOString(), date: undefined }),
    toGeneral: (t: Task) => updateTask(t.id, { inbox: true, inboxKind: "general" }),
    remove: (t: Task) => delTask(t.id),
  };
}

/** Elegir día, tramo y (opcional) proyecto. */
export function ScheduleForm({ onConfirm, onCancel, defaultProjectId }: {
  onConfirm: (date: Date, part: DayPart, projectId?: string) => void;
  onCancel: () => void;
  defaultProjectId?: string;
}) {
  const { projects, projectCategories } = useCerebro();
  const [day, setDay] = useState(() => format(addDays(new Date(), 1), "yyyy-MM-dd"));
  const [part, setPart] = useState<DayPart>("morning");
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? NONE);

  const confirm = () => {
    if (!day) return;
    const [y, m, d] = day.split("-").map(Number);
    onConfirm(new Date(y, m - 1, d, 12), part, projectId === NONE ? undefined : projectId);
  };

  return (
    <div className="space-y-2 rounded-xl border border-border/60 bg-background/40 p-3">
      <div className="grid grid-cols-2 gap-2">
        <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        <Select value={part} onValueChange={(v) => setPart(v as DayPart)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {DAY_PART_ORDER.map((p) => <SelectItem key={p} value={p}>{DAY_PART_LABEL[p]}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Select value={projectId} onValueChange={setProjectId}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Sin asignatura ni proyecto</SelectItem>
          {plannableProjects(projects, projectCategories).map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
        </SelectContent>
      </Select>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={confirm} disabled={!day}>Guardar</Button>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  );
}

/** Elegir un proyecto. */
export function ProjectPicker({ onConfirm, onCancel }: { onConfirm: (projectId: string) => void; onCancel: () => void }) {
  const { projects, projectCategories } = useCerebro();
  const options = plannableProjects(projects, projectCategories);
  const [projectId, setProjectId] = useState<string>(options[0]?.id ?? "");
  if (options.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no tienes proyectos. Créalos en Más → Proyectos.</p>;
  }
  return (
    <div className="space-y-2 rounded-xl border border-border/60 bg-background/40 p-3">
      <Select value={projectId} onValueChange={setProjectId}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
        </SelectContent>
      </Select>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => projectId && onConfirm(projectId)}>Guardar</Button>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </div>
  );
}
