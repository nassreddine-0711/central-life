/* ============================================================
   Añadir, cambiar o borrar cualquier cosa del Planificador (y de Hoy).
   Una sola ventana para todo, con tres tipos:
   - Tarea: algo que hacer en un tramo del día (puedes escribir varias,
     una por línea, como en tu Google Doc).
   - Cita o evento: algo con hora o que pasa un día concreto (médico,
     reunión con un cliente, cumpleaños…).
   - Fecha importante: examen, entrega, presentación u otra cosa que no
     puedes olvidar. Colorea el día y sale en la cuenta atrás.
   Al editar se puede cambiar de tipo, mover de día, borrar o abrir
   "Más opciones" (descripción, foto, repetir…).
============================================================ */
import { useEffect, useMemo, useState } from "react";
import { format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarClock, Flag, ListTodo, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { DAY_PART_LABEL, DAY_PART_ORDER, EVENT_TYPE_LABEL, type DayPart, type EventType, type Task } from "@/features/cerebro/types";
import { dayAnchorISO, partAt } from "../dayParts";
import { atTime } from "../semanaTipo";
import { plannableProjects, taskCategoryFor } from "./plannerUtils";

export type PlanItemType = "tarea" | "cita" | "fecha";
export type PlanDialogState =
  | { mode: "new"; date?: Date; part?: DayPart; type?: PlanItemType }
  | { mode: "edit"; taskId: string }
  | null;

const NONE = "__none";

const TYPES: { key: PlanItemType; label: string; hint: string; icon: typeof ListTodo }[] = [
  { key: "tarea", label: "Tarea", hint: "Algo que hacer", icon: ListTodo },
  { key: "cita", label: "Cita o evento", hint: "Médico, reunión, cumple…", icon: CalendarClock },
  { key: "fecha", label: "Fecha importante", hint: "Examen, entrega… colorea el día", icon: Flag },
];

const FECHA_CHIP: Record<EventType, string> = {
  examen: "Examen",
  entrega: "Entrega",
  presentacion: "Presentación",
  otro: "Otra",
};

export const typeOfTask = (t: Task): PlanItemType =>
  t.kind === "event" ? (t.eventType ? "fecha" : "cita") : "tarea";

export function PlanItemDialog({ state, onClose }: { state: PlanDialogState; onClose: () => void }) {
  const { tasks, projects, projectCategories, addTask, updateTask, delTask, updateProject, openTaskDialog } = useCerebro();
  const editing = state?.mode === "edit" ? tasks.find((t) => t.id === state.taskId) : undefined;
  const isEdit = !!editing;

  const [type, setType] = useState<PlanItemType>("tarea");
  const [eventType, setEventType] = useState<EventType>("examen");
  const [projectId, setProjectId] = useState<string>(NONE);
  const [text, setText] = useState("");
  const [day, setDay] = useState("");
  const [part, setPart] = useState<DayPart>("morning");
  const [time, setTime] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!state) return;
    setConfirmDelete(false);
    if (state.mode === "edit") {
      const t = tasks.find((x) => x.id === state.taskId);
      if (!t) return;
      setType(typeOfTask(t));
      setEventType(t.eventType ?? "examen");
      setProjectId(t.projectId ?? NONE);
      setText(t.title);
      setDay(format(t.date ? new Date(t.date) : new Date(), "yyyy-MM-dd"));
      setPart(t.dayPart ?? "morning");
      setTime(t.time ?? "");
    } else {
      setType(state.type ?? "tarea");
      setEventType("examen");
      setProjectId(NONE);
      setText("");
      setDay(format(state.date ?? new Date(), "yyyy-MM-dd"));
      setPart(state.part ?? "morning");
      setTime("");
    }
    // Solo al abrir: si la tarea cambia mientras está abierta no se pisa lo que escribes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const options = useMemo(() => {
    const list = plannableProjects(projects, projectCategories);
    const current = editing?.projectId ? projects.find((p) => p.id === editing.projectId) : undefined;
    return current && !list.some((p) => p.id === current.id) ? [current, ...list] : list;
  }, [projects, projectCategories, editing?.projectId]);
  const project = projectId === NONE ? undefined : projects.find((p) => p.id === projectId);

  const autoTitle = type === "fecha" ? `${EVENT_TYPE_LABEL[eventType]}${project ? ` ${project.title}` : ""}` : "";
  const multi = type === "tarea" && !isEdit;
  const lines = multi ? text.split("\n").map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean) : [];
  const hasTime = type !== "tarea" && !!time;

  const dateFromInput = () => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  };
  const autoPart = hasTime && day ? partAt(atTime(dateFromInput(), time)) : null;

  const canSave = !!day && (type === "fecha" ? true : multi ? lines.length > 0 : text.trim().length > 0);

  /** Un examen con asignatura marca el final de la asignatura (su cuenta atrás). */
  const syncProjectDue = (when: Date) => {
    if (type === "fecha" && eventType === "examen" && project && (!project.dueDate || new Date(project.dueDate) < when)) {
      updateProject(project.id, { dueDate: when.toISOString() });
    }
  };

  const save = () => {
    if (!canSave) return;
    const when = dateFromInput();
    const kind = type === "tarea" ? "task" : "event";
    const dayPart: DayPart = autoPart ?? (type === "fecha" && !hasTime ? "morning" : part);
    const category = taskCategoryFor(project, projectCategories);

    if (isEdit && editing) {
      updateTask(editing.id, {
        kind,
        eventType: type === "fecha" ? eventType : undefined,
        time: hasTime ? time : undefined,
        title: text.trim() || autoTitle,
        date: dayAnchorISO(when),
        dayPart,
        inbox: false,
        projectId: project?.id,
        ...(editing.projectId !== project?.id ? { category } : {}),
        ...(type === "fecha" ? { priority: "high" as const } : {}),
      });
      syncProjectDue(when);
      toast.success("Guardado");
      onClose();
      return;
    }

    if (multi) {
      // Fechas de creación seguidas para que salgan en el mismo orden en que se escribieron.
      const base = Date.now();
      lines.forEach((title, i) => addTask({
        createdAt: new Date(base + i).toISOString(),
        title, date: dayAnchorISO(when), dayPart, inbox: false,
        projectId: project?.id, category, priority: "med",
      }));
      toast.success(lines.length > 1 ? `${lines.length} tareas añadidas` : "Tarea añadida");
    } else {
      addTask({
        kind,
        eventType: type === "fecha" ? eventType : undefined,
        time: hasTime ? time : undefined,
        title: text.trim() || autoTitle,
        date: dayAnchorISO(when),
        dayPart,
        inbox: false,
        projectId: project?.id,
        category,
        priority: type === "fecha" ? "high" : "med",
      });
      syncProjectDue(when);
      toast.success(type === "fecha" ? "Fecha importante añadida" : "Añadido");
    }
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    if (!confirmDelete) { setConfirmDelete(true); return; }
    delTask(editing.id);
    toast.success(`Borrado: ${editing.title}`);
    onClose();
  };

  const moreOptions = () => {
    if (!editing) return;
    onClose();
    // Se abre la ventana completa (descripción, foto, prioridad, repetir…).
    setTimeout(() => openTaskDialog({ editId: editing.id }), 150);
  };

  const title = isEdit
    ? `Cambiar ${type === "tarea" ? "tarea" : type === "cita" ? "cita" : "fecha importante"}`
    : day ? `Añadir · ${format(dateFromInput(), "EEEE d 'de' MMMM", { locale: es })}` : "Añadir";

  return (
    <Dialog open={!!state && (state.mode === "new" || !!editing)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle className="first-letter:uppercase">{title}</DialogTitle></DialogHeader>

        <div className="space-y-4">
          {/* Tipo */}
          <div className="grid grid-cols-3 gap-1.5">
            {TYPES.map(({ key, label, hint, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setType(key)}
                aria-pressed={type === key}
                className={cn(
                  "flex flex-col items-start gap-0.5 rounded-xl border px-2.5 py-2 text-left transition",
                  type === key ? "border-primary bg-primary/10" : "border-border hover:border-primary/40",
                )}
              >
                <Icon className={cn("h-4 w-4", type === key ? "text-primary" : "text-muted-foreground")} />
                <span className="text-xs font-semibold leading-tight">{label}</span>
                <span className="text-[10px] leading-tight text-muted-foreground">{hint}</span>
              </button>
            ))}
          </div>

          {type === "fecha" && (
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(FECHA_CHIP) as EventType[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEventType(k)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition",
                    eventType === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {FECHA_CHIP[k]}
                </button>
              ))}
            </div>
          )}

          {/* Qué */}
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">
              {multi ? "Qué vas a hacer (una cosa por línea)" : type === "fecha" ? "Nombre (opcional)" : "Qué es"}
            </label>
            {multi ? (
              <Textarea
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(); }}
                placeholder={"Estudiar tema 3\nHacer la práctica 1"}
                rows={3}
              />
            ) : (
              <Input
                autoFocus={!isEdit}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") save(); }}
                placeholder={type === "fecha" ? autoTitle : type === "cita" ? "Ej. Médico, reunión con Miquel, cumple de mamá" : "Ej. Llamar al banco"}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Asignatura o proyecto (opcional)</label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Ninguno</SelectItem>
                {options.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Cuándo */}
          <div className={cn("grid gap-2", type !== "tarea" ? "grid-cols-2" : "grid-cols-1")}>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Día</label>
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
            </div>
            {type !== "tarea" && (
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Hora (opcional)</label>
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            )}
          </div>

          {type !== "fecha" && (
            autoPart ? (
              <p className="text-xs text-muted-foreground">Va en el tramo de <strong className="text-foreground">{DAY_PART_LABEL[autoPart].toLowerCase()}</strong> por la hora.</p>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Tramo del día</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {DAY_PART_ORDER.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPart(p)}
                      className={cn(
                        "rounded-lg border px-1 py-1.5 text-xs font-medium transition",
                        part === p ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40",
                      )}
                    >
                      {DAY_PART_LABEL[p]}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}

          {isEdit && editing?.seriesId && (
            <p className="text-xs text-muted-foreground">Esto se repite: los cambios y el borrado son solo para este día. Para cambiar la repetición, usa "Más opciones".</p>
          )}
          {isEdit && editing?.date && new Date(editing.date) < startOfDay(new Date()) && !editing.done && (
            <p className="text-xs text-muted-foreground">Es de un día que ya pasó. Cámbiale el día o bórralo.</p>
          )}

          {/* Botones */}
          {isEdit ? (
            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              <Button
                variant={confirmDelete ? "destructive" : "ghost"}
                size="sm"
                className={cn("gap-1.5", !confirmDelete && "text-destructive hover:text-destructive")}
                onClick={remove}
              >
                <Trash2 className="h-4 w-4" /> {confirmDelete ? "Sí, borrar" : "Borrar"}
              </Button>
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={moreOptions}>
                <Settings2 className="h-4 w-4" /> Más opciones
              </Button>
              <Button className="ml-auto" disabled={!canSave} onClick={save}>Guardar</Button>
            </div>
          ) : (
            <Button className="w-full" disabled={!canSave} onClick={save}>
              {multi && lines.length > 1 ? `Añadir ${lines.length} tareas` : "Añadir"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
