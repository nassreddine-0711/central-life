import { useMemo, useState } from "react";
import { format, isSameDay, isToday, eachDayOfInterval, startOfDay, addDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth, addMonths, subMonths, addWeeks, subWeeks, isSameWeek } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Flag, Trash2, Check, Award, Repeat, Pencil, Plus, Zap, Brain, X as XIcon, FolderKanban, StickyNote, CalendarClock, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Task, CAT_COLORS, PRIO_COLORS, describeRecurrence, COMPLEXITY_LABEL, DayPart, DAY_PART_LABEL, DAY_PART_ORDER } from "./types";
import { useKnowledge } from "@/features/knowledge/KnowledgeContext";
import { useCerebro } from "./CerebroContext";

export function Section({ title, children, icon, accent, action, className }: { title: string; children: React.ReactNode; icon?: React.ReactNode; accent?: string; action?: React.ReactNode; className?: string; }) {
  return (
    <div className={cn("rounded-xl border bg-card/80 p-3 sm:p-4 shadow-sm backdrop-blur-sm", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className={cn("flex min-w-0 items-center gap-2 text-sm font-semibold", accent)}>
          {icon}<span className="truncate">{title}</span>
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ msg }: { msg: string }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{msg}</p>;
}

export function TaskRow({ task, onToggle, onDelete, onUpdate, compact, dense, defaultExpanded, fading }: { task: Task; onToggle: (id: string) => void; onDelete: (id: string) => void; onUpdate: (id: string, p: Partial<Task>) => void; compact?: boolean; dense?: boolean; defaultExpanded?: boolean; fading?: boolean; }) {
  const { milestones } = useKnowledge();
  const { openTaskDialog, projects, convertTaskToNote, apunteFolders, folderPath } = useCerebro();
  const [expanded, setExpanded] = useState(!!defaultExpanded);
  const [lightbox, setLightbox] = useState(false);
  const [noteFolderOpen, setNoteFolderOpen] = useState(false);
  const [noteFolder, setNoteFolder] = useState<string>("__root");
  const folderOptions = useMemo(
    () => apunteFolders.map(f => ({ id: f.id, label: folderPath(f.id).map(x => x.name).join(" / ") })),
    [apunteFolders, folderPath]
  );
  const milestone = task.linkedMilestoneId ? milestones.find(m => m.id === task.linkedMilestoneId) : undefined;
  const project = task.projectId ? projects.find(p => p.id === task.projectId) : undefined;
  const hasExtras = !!(task.description || task.photo);
  const isEvent = task.kind === "event";
  return (
    <div className={cn(
      "group flex items-start gap-3 rounded-lg border bg-background/60 p-3 transition-all duration-300 hover:border-primary/40",
      dense && "gap-1.5 rounded-md p-1.5",
      isEvent && "border-2 border-violet-400 bg-violet-400/15 hover:border-violet-400 dark:bg-violet-400/20",
      task.done && "opacity-60",
      fading && "opacity-0 -translate-x-3 pointer-events-none",
    )}>
      <Checkbox className={cn("mt-0.5", dense && "h-3.5 w-3.5")} checked={task.done || fading} onCheckedChange={() => onToggle(task.id)} />
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          {task.photo && !expanded && !dense && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setLightbox(true); }}
              className="shrink-0"
              title="Ver foto"
            >
              <img
                src={task.photo}
                alt=""
                className="h-10 w-10 rounded-md border object-cover transition hover:opacity-80"
              />
            </button>
          )}
          {isEvent && <CalendarClock className={cn("mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500", dense && "h-3 w-3")} />}
          <p
            className={cn(
              "flex-1 font-medium cursor-pointer transition-all",
              dense ? "text-[10px]" : "text-sm",
              expanded ? "whitespace-pre-wrap break-words" : "truncate",
              (task.done || fading) && "line-through"
            )}
            onClick={() => setExpanded(v => !v)}
            title={task.title}
          >{task.time && <span className="mr-1.5 font-mono text-muted-foreground">{task.time}</span>}{task.title}</p>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {project && (
              <Badge variant="outline" className={cn("h-5 gap-1 border-primary/30 bg-primary/10 text-[10px] text-primary", dense && "h-4 gap-0.5 px-1 text-[9px]")}>
                <FolderKanban className={cn("h-2.5 w-2.5", dense && "h-2 w-2")} />
                <span className="max-w-[110px] truncate">{project.title}</span>
              </Badge>
            )}
            <Flag className={cn("h-3.5 w-3.5 shrink-0", dense && "h-3 w-3", PRIO_COLORS[task.priority])} />
          </div>
        </div>

        {expanded && task.photo && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setLightbox(true); }}
            className="mt-2 block"
            title="Ver foto"
          >
            <img
              src={task.photo}
              alt=""
              className="max-h-56 w-full max-w-xs rounded-lg border object-cover transition hover:opacity-90"
            />
          </button>
        )}
        {expanded && task.description && (
          <p className="mt-2 whitespace-pre-wrap break-words text-xs text-muted-foreground">
            {task.description}
          </p>
        )}
        {!expanded && !dense && hasExtras && task.description && (
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {task.description}
          </p>
        )}

        {!compact && (
          <div className={cn("mt-1 flex flex-wrap items-center gap-2 text-xs", dense && "gap-1")}>
            <Badge variant="outline" className={cn("h-5 border", CAT_COLORS[task.category], dense && "h-4 px-1 text-[9px]")}>{task.category}</Badge>
            {/* Complexity badge */}
            {task.complexity === "deep" ? (
              <Badge variant="outline" className={cn("h-5 gap-1 border-purple-500/40 bg-purple-500/10 text-[10px] text-purple-500", dense && "h-4 gap-0.5 px-1 text-[9px]")}>
                <Brain className={cn("h-2.5 w-2.5", dense && "h-2 w-2")} />{COMPLEXITY_LABEL["deep"]}
              </Badge>
            ) : (
              <Badge variant="outline" className={cn("h-5 gap-1 border-primary/30 bg-primary/10 text-[10px] text-primary", dense && "h-4 gap-0.5 px-1 text-[9px]")}>
                <Zap className={cn("h-2.5 w-2.5", dense && "h-2 w-2")} />{COMPLEXITY_LABEL["quick"]}
              </Badge>
            )}
            {task.date && <span className={cn("text-muted-foreground", dense && "text-[9px]")}>{format(new Date(task.date), "d MMM", { locale: es })}</span>}
            {task.recurrence && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="outline" className={cn("h-5 gap-1 border-primary/30 bg-primary/10 text-[10px] text-primary", dense && "h-4 gap-0.5 px-1 text-[9px]")}>
                    <Repeat className={cn("h-2.5 w-2.5", dense && "h-2 w-2")} />
                    {describeRecurrence(task.recurrence)}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>Tarea recurrente</TooltipContent>
              </Tooltip>
            )}
            {task.inbox && <Badge variant="secondary" className={cn("h-5", dense && "h-4 px-1 text-[9px]")}>Inbox</Badge>}
            {milestone && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="outline" className={cn("h-5 border-amber-400/40 bg-amber-400/10 text-[10px] text-amber-300", dense && "h-4 px-1 text-[9px]")}>
                    <Award className={cn("mr-1 h-2.5 w-2.5", dense && "h-2 w-2")} />
                    {milestone.title}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>Vinculada al hito: {milestone.title}</TooltipContent>
              </Tooltip>
            )}
          </div>
        )}
      </div>
      {task.inbox && !dense && (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onUpdate(task.id, { inbox: false, date: new Date().toISOString() })}>
                <Check className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clasificar para hoy</TooltipContent>
          </Tooltip>
          <Popover open={noteFolderOpen} onOpenChange={setNoteFolderOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button size="icon" variant="ghost" className="h-7 w-7">
                    <StickyNote className="h-3.5 w-3.5" />
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>Pasar a nota (Archivo)</TooltipContent>
            </Tooltip>
            <PopoverContent className="w-64 space-y-2 p-3" align="end">
              <label className="text-xs font-medium text-muted-foreground">¿A qué carpeta del Archivo?</label>
              <Select value={noteFolder} onValueChange={setNoteFolder}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__root">Archivo (raíz)</SelectItem>
                  {folderOptions.map(fo => <SelectItem key={fo.id} value={fo.id}>{fo.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                className="w-full"
                onClick={() => {
                  convertTaskToNote(task.id, noteFolder === "__root" ? null : noteFolder);
                  setNoteFolderOpen(false);
                }}
              >
                Pasar a nota
              </Button>
            </PopoverContent>
          </Popover>
        </>
      )}
      <Button
        size="icon" variant="ghost"
        className={cn("h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100", dense && "h-5 w-5")}
        onClick={() => openTaskDialog({ editId: task.id })}
        title="Editar tarea"
      >
        <Pencil className={cn("h-3.5 w-3.5", dense && "h-3 w-3")} />
      </Button>
      <Button size="icon" variant="ghost" className={cn("h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100", dense && "h-5 w-5")} onClick={() => onDelete(task.id)}>
        <Trash2 className={cn("h-3.5 w-3.5", dense && "h-3 w-3")} />
      </Button>

      {lightbox && task.photo && (
        <div
          onClick={() => setLightbox(false)}
          className="fixed inset-0 z-[100] grid cursor-zoom-out place-items-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <button
            onClick={(e) => { e.stopPropagation(); setLightbox(false); }}
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Cerrar"
          >
            <XIcon className="h-5 w-5" />
          </button>
          <img
            src={task.photo}
            alt={task.title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] cursor-default rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

export function TaskList({ tasks, fadingIds, onToggle, onDelete, onUpdate, columns = 1, compact, dense, defaultExpanded }: { tasks: Task[]; fadingIds?: Set<string>; onToggle: (id: string) => void; onDelete: (id: string) => void; onUpdate: (id: string, p: Partial<Task>) => void; columns?: 1 | 2; compact?: boolean; dense?: boolean; defaultExpanded?: boolean; }) {
  return (
    <div className={columns === 2 ? "grid grid-cols-1 gap-2 sm:grid-cols-2" : "space-y-2"}>
      {tasks.map(t => <TaskRow key={t.id} task={t} compact={compact} dense={dense} defaultExpanded={defaultExpanded} fading={fadingIds?.has(t.id)} onToggle={onToggle} onDelete={onDelete} onUpdate={onUpdate} />)}
    </div>
  );
}

function WeekDayColumns({ days, tasks, fadingIds, onToggle, onDelete, onUpdate, onNewTask, dense, compact, defaultExpanded, minColWidth }: { days: Date[]; tasks: Task[]; fadingIds?: Set<string>; onToggle: (id: string) => void; onDelete: (id: string) => void; onUpdate: (id: string, p: Partial<Task>) => void; onNewTask?: (date: Date) => void; dense?: boolean; compact?: boolean; defaultExpanded?: boolean; minColWidth: number; }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="flex items-start gap-2">
        {days.map(d => {
          const list = tasks.filter(t => !t.done && t.date && isSameDay(new Date(t.date), d));
          const today = isToday(d);
          return (
            <div
              key={d.toISOString()}
              style={{ minWidth: minColWidth }}
              className={cn(
                "flex flex-1 flex-col rounded-xl border bg-card/80 shadow-sm backdrop-blur-sm",
                dense ? "p-1.5" : "p-2.5",
                today && "border-primary/60 ring-1 ring-primary/20 bg-primary/[0.03]"
              )}
            >
              <div className={cn("flex items-center justify-between gap-1", dense ? "mb-1" : "mb-2")}>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {format(d, "EEE", { locale: es })}
                  </p>
                  <p className={cn("font-semibold capitalize", dense ? "text-xs" : "text-sm", today ? "text-primary" : "text-foreground")}>
                    {format(d, "d MMM", { locale: es })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {today && <Badge className="h-5 bg-primary/15 px-1.5 text-[10px] text-primary hover:bg-primary/15">Hoy</Badge>}
                  {onNewTask && (
                    <Button variant="ghost" size="icon" className={dense ? "h-5 w-5" : "h-6 w-6"} onClick={() => onNewTask(d)} title="Nueva tarea este día">
                      <Plus className={dense ? "h-3 w-3" : "h-3.5 w-3.5"} />
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex-1">
                {list.length === 0 ? (
                  onNewTask ? (
                    <button
                      type="button"
                      onClick={() => onNewTask(d)}
                      className={cn("w-full rounded-lg border border-dashed border-border text-center text-muted-foreground transition hover:border-primary/40 hover:text-primary", dense ? "py-3 text-[10px]" : "py-5 text-xs")}
                    >
                      {dense ? "Sin tareas" : "Sin tareas. Toca para añadir."}
                    </button>
                  ) : <p className={cn("text-center text-muted-foreground", dense ? "py-3 text-[10px]" : "py-5 text-xs")}>Sin tareas.</p>
                ) : <TaskList tasks={list} fadingIds={fadingIds} onToggle={onToggle} onDelete={onDelete} onUpdate={onUpdate} compact={compact} dense={dense} defaultExpanded={defaultExpanded} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WeekView({ tasks, fadingIds, onToggle, onDelete, onUpdate, onNewTask }: { tasks: Task[]; fadingIds?: Set<string>; onToggle: (id: string) => void; onDelete: (id: string) => void; onUpdate: (id: string, p: Partial<Task>) => void; onNewTask?: (date: Date) => void; }) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [fullscreen, setFullscreen] = useState(false);
  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const isCurrentWeek = isSameWeek(weekStart, new Date(), { weekStartsOn: 1 });

  const sameMonth = isSameMonth(weekStart, weekEnd);
  const rangeLabel = sameMonth
    ? `${format(weekStart, "d", { locale: es })} – ${format(weekEnd, "d MMM yyyy", { locale: es })}`
    : `${format(weekStart, "d MMM", { locale: es })} – ${format(weekEnd, "d MMM yyyy", { locale: es })}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setWeekStart(w => subWeeks(w, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setWeekStart(w => addWeeks(w, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          {!isCurrentWeek && (
            <Button variant="outline" size="sm" className="h-8" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}>
              Hoy
            </Button>
          )}
        </div>
        <h3 className="text-sm font-semibold capitalize text-foreground">{rangeLabel}</h3>
        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setFullscreen(true)} title="Ver semana en pantalla completa">
          <Maximize2 className="h-3.5 w-3.5" /> Ampliar
        </Button>
      </div>

      <WeekDayColumns
        days={days}
        tasks={tasks}
        fadingIds={fadingIds}
        onToggle={onToggle}
        onDelete={onDelete}
        onUpdate={onUpdate}
        onNewTask={onNewTask}
        dense
        defaultExpanded
        minColWidth={150}
      />

      <Dialog open={fullscreen} onOpenChange={setFullscreen}>
        <DialogContent className="flex h-[95vh] w-[98vw] max-w-none flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle className="capitalize">{rangeLabel}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-auto">
            <WeekDayColumns
              days={days}
              tasks={tasks}
              fadingIds={fadingIds}
              onToggle={onToggle}
              onDelete={onDelete}
              onUpdate={onUpdate}
              onNewTask={onNewTask}
              defaultExpanded
              minColWidth={300}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PriorityDot({ color, count }: { color: string; count: number }) {
  if (count <= 1) return <span className={cn("h-1.5 w-1.5 rounded-full", color)} />;
  return (
    <span className={cn("flex h-3.5 min-w-[14px] items-center justify-center rounded-full px-1 text-[9px] font-bold text-white", color)}>
      {count}
    </span>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-2 w-2 rounded-full", color)} />
      {label}
    </span>
  );
}

export function MonthView({ tasks, fadingIds, onToggle, onDelete, onUpdate, onNewTask }: { tasks: Task[]; fadingIds?: Set<string>; onToggle: (id: string) => void; onDelete: (id: string) => void; onUpdate: (id: string, p: Partial<Task>) => void; onNewTask?: (date: Date, dayPart: DayPart) => void; }) {
  const [month, setMonth] = useState<Date>(new Date());
  const [selected, setSelected] = useState<Date>(new Date());

  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach(t => {
      if (!t.date) return;
      const k = format(new Date(t.date), "yyyy-MM-dd");
      const arr = map.get(k) ?? [];
      arr.push(t);
      map.set(k, arr);
    });
    return map;
  }, [tasks]);

  const countsFor = (d: Date) => {
    const list = tasksByDay.get(format(d, "yyyy-MM-dd")) ?? [];
    const pending = list.filter(t => !t.done);
    return {
      total: pending.length,
      high: pending.filter(t => t.priority === "high").length,
      med: pending.filter(t => t.priority === "med").length,
      low: pending.filter(t => t.priority === "low").length,
    };
  };

  const dayList = tasks.filter(t => !t.done && t.date && isSameDay(new Date(t.date), selected));
  const dayListByPart = useMemo(() => {
    const map = new Map<DayPart, Task[]>();
    DAY_PART_ORDER.forEach(dp => map.set(dp, []));
    dayList.forEach(t => {
      const dp = t.dayPart ?? "morning";
      (map.get(dp) ?? map.get("morning")!).push(t);
    });
    return map;
  }, [dayList]);
  const weekDays = ["lu", "ma", "mi", "ju", "vi", "sá", "do"];

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="rounded-xl border bg-card/80 p-4 shadow-sm backdrop-blur-sm">
        <div className="mb-3 flex items-center justify-between">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonth(m => subMonths(m, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h3 className="text-sm font-semibold capitalize">{format(month, "MMMM yyyy", { locale: es })}</h3>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonth(m => addMonths(m, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="mb-2 grid grid-cols-7 gap-1">
          {weekDays.map(d => (
            <div key={d} className="py-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {days.map(d => {
            const inMonth = isSameMonth(d, month);
            const isSel = isSameDay(d, selected);
            const today = isToday(d);
            const c = countsFor(d);
            return (
              <button
                key={d.toISOString()}
                onClick={() => setSelected(d)}
                className={cn(
                  "group relative flex aspect-square flex-col items-center justify-start rounded-lg border border-transparent p-1.5 text-sm transition-all",
                  "hover:border-primary/50 hover:bg-accent/40",
                  inMonth ? "bg-background" : "bg-muted/20 text-muted-foreground/50",
                  isSel && "border-primary bg-primary/10 ring-2 ring-primary/30",
                  !isSel && today && "border-primary/60",
                )}
              >
                <span className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                  today && "bg-primary text-primary-foreground",
                  isSel && !today && "font-bold text-primary",
                )}>
                  {format(d, "d")}
                </span>
                {c.total > 0 && (
                  <div className="mt-auto flex items-center gap-1 pt-1">
                    {c.high > 0 && <PriorityDot color="bg-rose-500" count={c.high} />}
                    {c.med > 0 && <PriorityDot color="bg-amber-500" count={c.med} />}
                    {c.low > 0 && <PriorityDot color="bg-sky-500" count={c.low} />}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 border-t pt-3 text-[11px] text-muted-foreground">
          <LegendItem color="bg-rose-500" label="Alta" />
          <LegendItem color="bg-amber-500" label="Media" />
          <LegendItem color="bg-sky-500" label="Normal" />
        </div>
      </div>
      <Section title={format(selected, "EEEE d MMMM", { locale: es })} action={
        onNewTask && (
          <Button variant="outline" size="sm" onClick={() => onNewTask(selected, "morning")}>
            <Plus className="h-4 w-4" /> Nueva tarea
          </Button>
        )
      }>
        {dayList.length === 0 ? <Empty msg="Sin tareas en este día." /> : (
          <div className="space-y-4">
            {DAY_PART_ORDER.map(dp => {
              const items = dayListByPart.get(dp) ?? [];
              return (
                <div key={dp}>
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{DAY_PART_LABEL[dp]} · {items.length}</h4>
                    {onNewTask && (
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onNewTask(selected, dp)} title={`Nueva tarea · ${DAY_PART_LABEL[dp]}`}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  {items.length === 0 ? (
                    <p className="py-1 text-xs text-muted-foreground/70">Sin tareas.</p>
                  ) : (
                    <TaskList tasks={items} fadingIds={fadingIds} onToggle={onToggle} onDelete={onDelete} onUpdate={onUpdate} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}