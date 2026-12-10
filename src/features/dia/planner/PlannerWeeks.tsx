/* ============================================================
   Planificador: tu Google Doc de exámenes dentro de la web.
   Semanas una debajo de otra; cada día con sus 4 tramos (los de los
   rezos). Dentro, bloques con el título de la asignatura/proyecto en
   negrita y sus puntos debajo, que se tachan al hacerlos. Los días de
   examen salen en rojo, entregas y presentaciones en naranja, los
   días libres en verde y los pasados en gris. Las tareas se arrastran
   de un hueco a otro.
============================================================ */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { addDays, addWeeks, format, isSameMonth, isToday, startOfDay, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { CalendarClock, Check, Plus } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { DAY_PART_LABEL, DAY_PART_ORDER, type DayPart, type Project, type Task } from "@/features/cerebro/types";
import { dayKey, useDia } from "../DiaContext";
import { dayAnchorISO, sortTasks } from "../dayParts";
import { FixedPill, KEY_DATE_STYLE } from "../components";
import { keyDatesOn, projectColor } from "./plannerUtils";

type AddTarget = { date: Date; part?: DayPart; type?: "tarea" | "cita" | "fecha" };

interface Props {
  /** Semanas antes de la actual que se enseñan (0 = empieza en esta semana). */
  pastWeeks: number;
  /** Semanas desde la actual en adelante. */
  weeks: number;
  /** Abrir "Añadir" en un día (y tramo). */
  onAdd: (t: AddTarget) => void;
  /** Abrir una cosa para cambiarla o borrarla. */
  onEdit: (taskId: string) => void;
  /** Abrir la semana tipo (gym, piscina…). */
  onEditFixed: () => void;
}

const cellId = (d: Date, part: DayPart) => `${dayKey(d)}|${part}`;

export function PlannerWeeks({ pastWeeks, weeks, onAdd, onEdit, onEditFixed }: Props) {
  const { tasks, projects, projectCategories, updateTask } = useCerebro();
  const isMobile = useIsMobile();
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  );

  const thisWeek = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStarts = Array.from({ length: pastWeeks + weeks }, (_, i) => addWeeks(thisWeek, i - pastWeeks));

  // Tareas por hueco (día + tramo). Las fechas clave van en la cabecera del día, no aquí.
  const byCell = useMemo(() => {
    const m = new Map<string, Task[]>();
    tasks.forEach((t) => {
      if (t.inbox || !t.date) return;
      if (t.kind === "event" && t.eventType) return;
      const k = cellId(new Date(t.date), t.dayPart ?? "morning");
      const list = m.get(k);
      if (list) list.push(t); else m.set(k, [t]);
    });
    m.forEach((list) => list.sort(sortTasks));
    return m;
  }, [tasks]);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const colorOf = (p: Project | undefined) => projectColor(p, projectCategories);

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (!e.over) return;
    const [k, part] = String(e.over.id).split("|");
    const [y, m, d] = k.split("-").map(Number);
    updateTask(String(e.active.id), { date: dayAnchorISO(new Date(y, m - 1, d, 12)), dayPart: part as DayPart });
  };
  const activeTask = activeId ? tasks.find((t) => t.id === activeId) : undefined;

  const shared = { byCell, projectById, colorOf, onAdd, onEdit, onEditFixed };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="space-y-6">
        {weekStarts.map((ws) => (
          <section key={ws.toISOString()}>
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{weekLabel(ws)}</h3>
            {isMobile ? <MobileWeek weekStart={ws} {...shared} /> : <DesktopWeek weekStart={ws} {...shared} />}
          </section>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {activeTask ? (
          <div className="rounded-md border border-primary/40 bg-card px-2 py-1 text-xs font-medium shadow-lg">{activeTask.title}</div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function weekLabel(ws: Date): string {
  const we = addDays(ws, 6);
  return isSameMonth(ws, we)
    ? `Semana del ${format(ws, "d")} al ${format(we, "d 'de' MMMM", { locale: es })}`
    : `Semana del ${format(ws, "d MMM", { locale: es })} al ${format(we, "d MMM", { locale: es })}`;
}

interface Shared {
  byCell: Map<string, Task[]>;
  projectById: Map<string, Project>;
  colorOf: (p: Project | undefined) => string;
  onAdd: (t: AddTarget) => void;
  onEdit: (taskId: string) => void;
  onEditFixed: () => void;
}

/* ---------- Estado de un día (para colorearlo) ---------- */
function useDayLook(day: Date) {
  const { tasks } = useCerebro();
  const dia = useDia();
  const keyDates = keyDatesOn(tasks, day);
  const hasExam = keyDates.some((t) => t.eventType === "examen");
  const hasDelivery = keyDates.some((t) => t.eventType === "entrega" || t.eventType === "presentacion");
  const hasOther = keyDates.some((t) => t.eventType === "otro");
  const rest = dia.isRest(day);
  const past = day < startOfDay(new Date());
  const bg = hasExam ? "bg-red-500/10" : hasDelivery ? "bg-orange-500/10" : hasOther ? "bg-sky-500/10"
    : rest ? "bg-emerald-500/10" : past ? "bg-muted/50" : "";
  return { keyDates, rest, past, bg };
}

/* ---------- Ordenador: tabla de 7 columnas x 4 tramos, como el doc ---------- */
function DesktopWeek({ weekStart, ...s }: Shared & { weekStart: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card/60">
      <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))]">
        <div className="bg-muted/60" />
        {days.map((d) => <DayHeader key={d.toISOString()} day={d} onAdd={s.onAdd} onEdit={s.onEdit} className="border-l border-border" />)}
        {DAY_PART_ORDER.map((part) => (
          <PartRow key={part} part={part} days={days} {...s} />
        ))}
      </div>
    </div>
  );
}

function PartRow({ part, days, ...s }: Shared & { part: DayPart; days: Date[] }) {
  return (
    <>
      <div className="border-t border-border bg-muted/60 px-2 py-2 text-xs font-semibold text-muted-foreground">
        {DAY_PART_LABEL[part]}
      </div>
      {days.map((d) => (
        <DesktopCell key={d.toISOString()} day={d} part={part} {...s} />
      ))}
    </>
  );
}

function DesktopCell({ day, part, ...s }: Shared & { day: Date; part: DayPart }) {
  const look = useDayLook(day);
  return (
    <DropCell id={cellId(day, part)} className={cn("min-h-[92px] border-l border-t border-border p-1.5", look.bg)}>
      <CellContent day={day} part={part} {...s} />
      <button
        type="button"
        onClick={() => s.onAdd({ date: day, part })}
        aria-label={`Añadir el ${format(day, "EEEE d", { locale: es })} por la ${DAY_PART_LABEL[part].toLowerCase()}`}
        className="mt-1 flex w-full items-center justify-center rounded-md border border-dashed border-border/70 py-0.5 text-muted-foreground opacity-30 transition-opacity hover:text-foreground hover:opacity-100 group-hover/cell:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </DropCell>
  );
}

/* ---------- Móvil: un día debajo de otro ---------- */
function MobileWeek({ weekStart, ...s }: Shared & { weekStart: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  return (
    <div className="space-y-2">
      {days.map((d) => <MobileDay key={d.toISOString()} day={d} {...s} />)}
    </div>
  );
}

function MobileDay({ day, ...s }: Shared & { day: Date }) {
  const look = useDayLook(day);
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-card/60", look.bg)}>
      <DayHeader day={day} onAdd={s.onAdd} onEdit={s.onEdit} long />
      <div className="divide-y divide-border/60 border-t border-border/60">
        {DAY_PART_ORDER.map((part) => (
          <DropCell key={part} id={cellId(day, part)} className="flex items-start gap-2 px-2.5 py-2">
            <span className="w-[68px] shrink-0 pt-0.5 text-[11px] font-medium text-muted-foreground">{DAY_PART_LABEL[part]}</span>
            <div className="min-w-0 flex-1">
              <CellContent day={day} part={part} {...s} />
            </div>
            <button
              type="button"
              onClick={() => s.onAdd({ date: day, part })}
              aria-label={`Añadir el ${format(day, "EEEE d", { locale: es })} por la ${DAY_PART_LABEL[part].toLowerCase()}`}
              className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent/30 hover:text-foreground"
            >
              <Plus className="h-4 w-4" />
            </button>
          </DropCell>
        ))}
      </div>
    </div>
  );
}

/* ---------- Cabecera del día: fecha, fechas importantes y menú ---------- */
function DayHeader({ day, onAdd, onEdit, long, className }: {
  day: Date; onAdd: (t: AddTarget) => void; onEdit: (id: string) => void; long?: boolean; className?: string;
}) {
  const dia = useDia();
  const look = useDayLook(day);
  const today = isToday(day);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn("w-full px-2 py-1.5 text-left transition-colors hover:bg-accent/20", look.bg, className)}
        >
          <div className="flex items-baseline gap-1.5">
            <span className={cn("text-xs font-semibold capitalize", today ? "text-primary" : "text-muted-foreground")}>
              {format(day, long ? "EEEE" : "EEE", { locale: es })}
            </span>
            <span className={cn(
              "text-sm font-bold",
              today && "rounded-full bg-primary px-1.5 text-primary-foreground",
            )}>
              {format(day, "d")}
            </span>
            {(long || day.getDate() === 1 || day.getDay() === 1) && (
              <span className="text-[11px] text-muted-foreground">{format(day, "MMM", { locale: es })}</span>
            )}
            {look.rest && <span className="ml-auto text-[10px] font-semibold text-emerald-600">LIBRE</span>}
          </div>
          {look.keyDates.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {look.keyDates.map((t) => (
                <span
                  key={t.id}
                  title={t.title}
                  className={cn(
                    "max-w-full truncate rounded border px-1 py-px text-[10px] font-semibold",
                    KEY_DATE_STYLE[t.eventType ?? "examen"],
                    t.done && "line-through opacity-60",
                  )}
                >
                  {t.time ? `${t.time} ` : ""}{t.title}
                </span>
              ))}
            </div>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel className="capitalize">{format(day, "EEEE d 'de' MMMM", { locale: es })}</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onAdd({ date: day })}>Añadir algo este día…</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAdd({ date: day, type: "fecha" })}>Añadir examen, entrega u otra fecha importante…</DropdownMenuItem>
        <DropdownMenuItem onClick={() => dia.setRest(day, !look.rest)}>
          {look.rest ? "Quitar día libre" : "Marcar como día libre"}
        </DropdownMenuItem>
        {look.keyDates.length > 0 && <DropdownMenuSeparator />}
        {look.keyDates.map((t) => (
          <DropdownMenuItem key={t.id} onClick={() => onEdit(t.id)}>
            Cambiar o borrar «{t.title}»
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ---------- Contenido de un hueco: cosas fijas + bloques por asignatura ---------- */
function CellContent({ day, part, byCell, projectById, colorOf, onEdit, onEditFixed }: Shared & { day: Date; part: DayPart }) {
  const dia = useDia();
  const fixed = dia.fixedOn(day).filter((o) => o.part === part);
  const skipped = dia.skippedOn(day).filter((o) => o.part === part);
  const items = byCell.get(cellId(day, part)) ?? [];

  // Agrupa por proyecto, en el orden en que aparece cada uno.
  const groups: { project?: Project; tasks: Task[] }[] = [];
  items.forEach((t) => {
    const p = t.projectId ? projectById.get(t.projectId) : undefined;
    if (!p) { groups.push({ tasks: [t] }); return; }
    const g = groups.find((x) => x.project?.id === p.id);
    if (g) g.tasks.push(t); else groups.push({ project: p, tasks: [t] });
  });

  return (
    <div className="space-y-1.5">
      {fixed.map((o) => (
        <FixedPill
          key={o.block.id}
          title={o.block.title}
          start={o.block.start}
          end={o.block.end}
          done={dia.isFixedDone(day, o.block)}
          onToggleDone={() => dia.toggleFixedDone(day, o.block)}
          onSkip={() => dia.toggleSkipFixed(day, o.block.id)}
          onOpen={onEditFixed}
        />
      ))}
      {skipped.map((o) => (
        <FixedPill key={o.block.id} title={o.block.title} start={o.block.start} end={o.block.end} muted onSkip={() => dia.toggleSkipFixed(day, o.block.id)} onOpen={onEditFixed} />
      ))}
      {groups.map((g, i) =>
        g.project ? (
          <div key={g.project.id}>
            <Link
              to={`/proyectos?p=${g.project.id}`}
              title={`Abrir ${g.project.title}`}
              className="block text-[11px] font-bold uppercase underline decoration-2 underline-offset-2 hover:opacity-80"
              style={{ color: colorOf(g.project), textDecorationColor: colorOf(g.project) }}
            >
              {g.project.title}
            </Link>
            <div className="mt-0.5 space-y-0.5">
              {g.tasks.map((t) => <PlannerItem key={t.id} task={t} onEdit={onEdit} />)}
            </div>
          </div>
        ) : (
          <PlannerItem key={g.tasks[0].id + i} task={g.tasks[0]} onEdit={onEdit} standalone />
        ),
      )}
    </div>
  );
}

function DropCell({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("group/cell", className, isOver && "bg-primary/10 ring-1 ring-inset ring-primary/40")}>
      {children}
    </div>
  );
}

function PlannerItem({ task, standalone, onEdit }: { task: Task; standalone?: boolean; onEdit: (id: string) => void }) {
  const { toggleTask } = useCerebro();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  const isEvent = task.kind === "event";
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={cn("flex items-start gap-1 rounded text-[11px] leading-snug", isDragging && "opacity-30")}
    >
      <button
        type="button"
        onClick={() => toggleTask(task.id)}
        aria-label={task.done ? "Marcar como pendiente" : "Marcar como hecha"}
        className={cn(
          "mt-[2px] flex h-3 w-3 shrink-0 items-center justify-center rounded-full border transition-colors",
          task.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/50 hover:border-primary",
        )}
      >
        {task.done && <Check className="h-2 w-2" strokeWidth={4} />}
      </button>
      <button
        type="button"
        onClick={() => onEdit(task.id)}
        title="Toca para cambiarlo o borrarlo"
        className={cn(
          "min-w-0 flex-1 break-words text-left hover:underline",
          standalone && !isEvent && "font-semibold uppercase",
          isEvent && "text-violet-600",
          task.done && "text-muted-foreground line-through",
        )}
      >
        {isEvent && <CalendarClock className="mr-0.5 inline h-3 w-3 align-[-2px]" />}
        {task.time && <span className="mr-1 font-mono">{task.time}</span>}
        {task.title}
      </button>
    </div>
  );
}
