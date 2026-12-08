/* ============================================================
   AHORA — la pantalla principal. Una sola cosa a la vista:
   el rezo de este momento y lo que toca hacer ahora.
============================================================ */
import { Link } from "react-router-dom";
import { addDays, format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { Check, Clock, Moon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { DAY_PART_LABEL, type Task } from "@/features/cerebro/types";
import { useDia, useNow } from "@/features/dia/DiaContext";
import { formatIn, formatTime, getPrayerTimes, PRAYER_LABEL, PRAYER_ORDER } from "@/features/dia/prayerTimes";
import {
  currentPart, currentPrayer, dayAnchorISO, nextPart, nextPrayer, PART_END_PRAYER, sortTasks,
} from "@/features/dia/dayParts";
import { CARD, cap, DayProgress, MinimumChecklist, PageShell, WeekDays } from "@/features/dia/components";

export default function Ahora() {
  const now = useNow();
  const { tasks, toggleTask, updateTask } = useCerebro();
  const dia = useDia();

  const times = getPrayerTimes(now);
  const part = currentPart(now, times);
  const prayer = currentPrayer(now, times);
  const next = nextPrayer(now, times);
  const status = dia.status(now);
  const badDay = !!dia.log(now).badDay;

  const partTasks = part
    ? tasks
        .filter((t) => !t.done && !t.inbox && t.date && isSameDay(new Date(t.date), now) && (t.dayPart ?? "morning") === part)
        .sort(sortTasks)
    : [];
  const task = partTasks[0];
  const inbox = tasks
    .filter((t) => t.inbox && !t.done)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 3);

  const prayerPending = prayer !== null && !dia.isPrayerDone(now, prayer);
  const missedEarlier = prayer !== null
    && PRAYER_ORDER.slice(0, PRAYER_ORDER.indexOf(prayer)).some((p) => !dia.isPrayerDone(now, p));

  const endPrayer = part ? PART_END_PRAYER[part] : null;
  const tramoLine = part
    ? `${DAY_PART_LABEL[part]} · ${endPrayer ? `hasta ${PRAYER_LABEL[endPrayer]} (${formatTime(times[endPrayer])})` : "hasta que te acuestes"}`
    : "Todavía no es la hora del Fajr";

  const later = (t: Task) => {
    const np = nextPart(t.dayPart ?? "morning");
    if (np) {
      updateTask(t.id, { dayPart: np });
      toast(`Movida a ${DAY_PART_LABEL[np].toLowerCase()}`);
    } else {
      updateTask(t.id, { date: dayAnchorISO(addDays(now, 1)), dayPart: "morning" });
      toast("Movida al día siguiente");
    }
  };
  const doNow = (t: Task) => updateTask(t.id, { inbox: false, date: dayAnchorISO(now), dayPart: part ?? "morning" });

  return (
    <PageShell title="Ahora" subtitle={cap(format(now, "EEEE d 'de' MMMM", { locale: es }))}>
      <p className="-mt-3 mb-5 text-sm text-muted-foreground">{tramoLine}</p>

      {status.won && (
        <div className={cn(CARD, "mb-4 border-emerald-500/30 bg-emerald-500/10")}>
          <p className="font-semibold text-emerald-500">Día ganado.</p>
          <p className="text-sm text-muted-foreground">Todo lo que hagas a partir de aquí es extra.</p>
        </div>
      )}

      {/* El rezo: el ancla de cada tramo */}
      {prayerPending && prayer ? (
        <div className={cn(CARD, "mb-4 flex flex-wrap items-center justify-between gap-3 border-primary/40")}>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Es la hora de</p>
            <p className="text-xl font-semibold">
              {PRAYER_LABEL[prayer]} <span className="font-mono text-base font-normal text-muted-foreground">{formatTime(times[prayer])}</span>
            </p>
            {missedEarlier && (
              <p className="mt-1 text-xs text-muted-foreground">Si se te pasó alguno antes, no pasa nada. Empiezas de cero con este.</p>
            )}
          </div>
          <Button onClick={() => dia.togglePrayer(now, prayer)} className="gap-2">
            <Check className="h-4 w-4" /> Ya he rezado
          </Button>
        </div>
      ) : (
        <div className={cn(CARD, "mb-4 flex items-center justify-between gap-3 py-3")}>
          <p className="flex items-center gap-2 text-sm">
            <Clock className="h-4 w-4 text-muted-foreground" />
            Próximo rezo: <strong>{PRAYER_LABEL[next.key]}</strong>
            <span className="font-mono text-muted-foreground">{formatTime(next.at)}</span>
          </p>
          <span className="shrink-0 text-xs text-muted-foreground">{formatIn(next.at.getTime() - now.getTime())}</span>
        </div>
      )}

      {/* Lo que toca */}
      {badDay ? (
        <div className={cn(CARD, "mb-4")}>
          <p className="font-semibold">Hoy es día malo. Solo cuenta esto.</p>
          <p className="mb-4 text-sm text-muted-foreground">Si lo cumples, el día está ganado.</p>
          <MinimumChecklist date={now} />
        </div>
      ) : part === null ? (
        <div className={cn(CARD, "mb-4 py-10 text-center")}>
          <Moon className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="text-lg font-semibold">Ahora toca descansar.</p>
          <p className="text-sm text-muted-foreground">Lo siguiente es el Fajr, a las {formatTime(times.fajr)}.</p>
        </div>
      ) : task ? (
        <div className={cn(CARD, "mb-4 p-6")}>
          <p className="text-xs text-muted-foreground">Ahora toca</p>
          <p className="mt-2 break-words text-2xl font-semibold leading-snug md:text-3xl">{task.title}</p>
          {task.description && (
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{task.description}</p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="lg" onClick={() => toggleTask(task.id)} className="gap-2">
              <Check className="h-4 w-4" /> Hecho
            </Button>
            <Button size="lg" variant="ghost" onClick={() => later(task)}>Más tarde</Button>
          </div>
          {partTasks.length > 1 && (
            <p className="mt-4 text-xs text-muted-foreground">
              {partTasks.length - 1 === 1 ? "1 más en este tramo" : `${partTasks.length - 1} más en este tramo`}
            </p>
          )}
        </div>
      ) : (
        <div className={cn(CARD, "mb-4")}>
          <p className="font-semibold">Nada pendiente en este tramo.</p>
          {inbox.length > 0 ? (
            <>
              <p className="mb-3 text-sm text-muted-foreground">¿Coges algo de la Bandeja?</p>
              <ul className="space-y-2">
                {inbox.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/40 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm">{t.title}</span>
                    <Button size="sm" variant="outline" className="shrink-0" onClick={() => doNow(t)}>Hacerlo ahora</Button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Puedes descansar sin culpa, o apuntar algo en Hoy.</p>
          )}
        </div>
      )}

      {/* Pie: día mínimo, semana y día malo */}
      <div className={cn(CARD, "space-y-4")}>
        <Link to="/hoy" className="block rounded-lg transition-opacity hover:opacity-80">
          <DayProgress date={now} />
        </Link>
        <WeekDays date={now} />
        <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-border/50 pt-3">
          <span>
            <span className="block text-sm font-medium">Día malo</span>
            <span className="block text-xs text-muted-foreground">Esconde todo y deja solo tu día mínimo.</span>
          </span>
          <Switch checked={badDay} onCheckedChange={(v) => dia.setBadDay(now, v)} />
        </label>
      </div>
    </PageShell>
  );
}
