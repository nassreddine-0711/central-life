/* ============================================================
   HOY — el día partido en tramos por los rezos. Como mucho 1–3
   cosas por tramo. Si un tramo sale mal, el siguiente empieza limpio.
============================================================ */
import { useState } from "react";
import { format, isSameDay, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { TaskList } from "@/features/cerebro/TaskComponents";
import { DAY_PART_LABEL, DAY_PART_ORDER, type DayPart } from "@/features/cerebro/types";
import { useDia, useNow } from "@/features/dia/DiaContext";
import { formatTime, getPrayerTimes } from "@/features/dia/prayerTimes";
import { currentPart, dayAnchorISO, PART_PRAYERS, partRange, sortTasks } from "@/features/dia/dayParts";
import { CARD, cap, FixedPill, KEY_DATE_STYLE, MinimumChecklist, PageShell, PrayerToggle, WeekDays } from "@/features/dia/components";
import { useInboxActions } from "@/features/dia/review";
import { PlanItemDialog, type PlanDialogState } from "@/features/dia/planner/PlanItemDialog";

export default function Hoy() {
  const now = useNow();
  const { tasks, toggleTask, delTask, updateTask, addTask, fadingIds } = useCerebro();
  const dia = useDia();
  const actions = useInboxActions();
  const [drafts, setDrafts] = useState<Partial<Record<DayPart, string>>>({});
  const [dialog, setDialog] = useState<PlanDialogState>(null);

  const times = getPrayerTimes(now);
  const part = currentPart(now, times);
  const status = dia.status(now);
  const badDay = !!dia.log(now).badDay;
  const todayStart = startOfDay(now);

  const today = tasks.filter((t) => !t.done && !t.inbox && t.date && isSameDay(new Date(t.date), now));
  // Las fechas clave (examen, entrega…) van arriba, no mezcladas en los tramos.
  const keyDates = today.filter((t) => t.kind === "event" && t.eventType);
  const tasksOf = (p: DayPart) => today.filter((t) => !t.eventType && (t.dayPart ?? "morning") === p).sort(sortTasks);
  const fixed = dia.fixedOn(now);
  const skipped = dia.skippedOn(now);

  // Cosas de días anteriores que se quedaron sin hacer (sin contar repeticiones
  // de tareas recurrentes ni tareas de proyecto, que tienen su propio sitio).
  const overdue = tasks.filter(
    (t) => !t.done && !t.inbox && !t.seriesId && !t.projectId && t.date && new Date(t.date) < todayStart,
  );

  const add = (p: DayPart) => {
    const title = (drafts[p] ?? "").trim();
    if (!title) return;
    addTask({ title, date: dayAnchorISO(now), dayPart: p, inbox: false });
    setDrafts((d) => ({ ...d, [p]: "" }));
  };

  const overdueToInbox = () => {
    const n = overdue.length;
    overdue.forEach((t) => actions.toBandeja(t));
    toast(n === 1 ? "1 cosa pasada a la Bandeja" : `${n} cosas pasadas a la Bandeja`);
  };

  return (
    <PageShell title="Hoy" subtitle={cap(format(now, "EEEE d 'de' MMMM", { locale: es }))}>
      {badDay ? (
        <div className={cn(CARD, "mb-4 flex flex-wrap items-center justify-between gap-3 border-amber-500/30 bg-amber-500/10 py-3")}>
          <p className="text-sm">Día malo: las tareas están escondidas. Hoy solo cuenta tu mínimo.</p>
          <Button size="sm" variant="outline" onClick={() => dia.setBadDay(now, false)}>Desactivar</Button>
        </div>
      ) : overdue.length > 0 && (
        <div className={cn(CARD, "mb-4 flex flex-wrap items-center justify-between gap-3 py-3")}>
          <p className="text-sm">
            {overdue.length === 1 ? "Tienes 1 cosa de días anteriores." : `Tienes ${overdue.length} cosas de días anteriores.`}
          </p>
          <Button size="sm" variant="outline" onClick={overdueToInbox}>Mandar a la Bandeja</Button>
        </div>
      )}

      {keyDates.length > 0 && (
        <div className="mb-4 space-y-2">
          {keyDates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDialog({ mode: "edit", taskId: t.id })}
              title="Toca para cambiarlo o borrarlo"
              className={cn("block w-full rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-opacity hover:opacity-80", KEY_DATE_STYLE[t.eventType ?? "examen"])}
            >
              Hoy: {t.time ? `${t.time} · ` : ""}{t.title}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {DAY_PART_ORDER.map((p) => {
          const r = partRange(p, times);
          const list = tasksOf(p);
          const isNow = p === part;
          const isPast = !!r.end && now >= r.end;
          return (
            <section
              key={p}
              className={cn(CARD, isNow && "border-primary/50 ring-1 ring-primary/20", isPast && "opacity-75")}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-base font-semibold">{DAY_PART_LABEL[p]}</h2>
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatTime(r.start)}{r.end ? ` – ${formatTime(r.end)}` : ""}
                  </span>
                  {isNow && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                      Ahora
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PART_PRAYERS[p].map((k) => (
                    <PrayerToggle key={k} prayer={k} time={times[k]} done={dia.isPrayerDone(now, k)} onToggle={() => dia.togglePrayer(now, k)} />
                  ))}
                </div>
              </div>

              {(fixed.some((o) => o.part === p) || skipped.some((o) => o.part === p)) && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {fixed.filter((o) => o.part === p).map((o) => (
                    <FixedPill
                      key={o.block.id}
                      title={o.block.title}
                      start={o.block.start}
                      end={o.block.end}
                      done={dia.isFixedDone(now, o.block)}
                      onToggleDone={() => dia.toggleFixedDone(now, o.block)}
                      onSkip={() => dia.toggleSkipFixed(now, o.block.id)}
                    />
                  ))}
                  {skipped.filter((o) => o.part === p).map((o) => (
                    <FixedPill key={o.block.id} title={o.block.title} start={o.block.start} end={o.block.end} muted onSkip={() => dia.toggleSkipFixed(now, o.block.id)} />
                  ))}
                </div>
              )}

              {!badDay && (
                <div className="mt-3">
                  {list.length > 0 && (
                    <TaskList tasks={list} fadingIds={fadingIds} onToggle={toggleTask} onDelete={delTask} onUpdate={updateTask} compact defaultExpanded />
                  )}
                  {list.length > 3 && (
                    <p className="mt-2 text-xs text-amber-500">
                      Más de 3 cosas en un tramo suele ser demasiado. Pasa alguna a otro tramo o a la Bandeja.
                    </p>
                  )}
                  <div className={cn("flex gap-1.5", list.length > 0 && "mt-2")}>
                    <Input
                      value={drafts[p] ?? ""}
                      onChange={(e) => setDrafts((d) => ({ ...d, [p]: e.target.value }))}
                      onKeyDown={(e) => e.key === "Enter" && add(p)}
                      placeholder="Añadir aquí…"
                      className="h-9 border-dashed bg-transparent text-sm"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 shrink-0 px-2 text-xs text-muted-foreground"
                      onClick={() => setDialog({ mode: "new", date: now, part: p, type: "cita" })}
                      title="Añadir una cita con hora o una fecha importante"
                    >
                      + Cita
                    </Button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section className={cn(CARD, "mt-4")}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Día mínimo</h2>
          <span className="font-mono text-xs text-muted-foreground">{status.done}/{status.total}</span>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">
          Rezos: {status.prayersDone}/5 (se marcan arriba, en cada tramo). Si completas todo, el día está ganado.
        </p>
        <MinimumChecklist date={now} showPrayers={false} />
      </section>

      <PlanItemDialog state={dialog} onClose={() => setDialog(null)} />

      <section className={cn(CARD, "mt-4 space-y-4")}>
        <WeekDays date={now} />
        <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-border/50 pt-3">
          <span>
            <span className="block text-sm font-medium">Día malo</span>
            <span className="block text-xs text-muted-foreground">Esconde las tareas y deja solo tu día mínimo.</span>
          </span>
          <Switch checked={badDay} onCheckedChange={(v) => dia.setBadDay(now, v)} />
        </label>
      </section>
    </PageShell>
  );
}
