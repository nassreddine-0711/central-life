/* ============================================================
   AHORA — la pantalla principal. Una sola cosa a la vista:
   el rezo de este momento y lo que toca hacer ahora.
============================================================ */
import { Link } from "react-router-dom";
import { addDays, differenceInCalendarDays, format, isSameDay, parseISO, startOfDay, subDays } from "date-fns";
import { es } from "date-fns/locale";
import { Bell, CalendarRange, Check, ClipboardCheck, Clock, Moon } from "lucide-react";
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
import { CARD, cap, DayProgress, KEY_DATE_STYLE, MinimumChecklist, PageShell, WeekDays } from "@/features/dia/components";
import { inboxBucket, isInboxTask, newestFirst } from "@/features/dia/inbox";
import { daysLeftLabel } from "@/features/dia/planner/plannerUtils";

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
  const inbox = tasks.filter((t) => isInboxTask(t) && inboxBucket(t, now) === "bandeja").sort(newestFirst).slice(0, 3);

  // Lo fijo de la semana tipo que está pasando ahora mismo (gym, piscina…), si aún no está hecho.
  const todayFixed = dia.fixedOn(now);
  const fixedNow = todayFixed.find((o) => now >= o.start && now < o.end && !dia.isFixedDone(now, o.block));
  // Lo último fijo que ya terminó y no se ha marcado: se pregunta si se hizo.
  const fixedAsk = todayFixed.filter((o) => o.end <= now && !dia.isFixedDone(now, o.block)).pop();

  // La próxima fecha clave (examen, entrega…): da urgencia, que es lo que te mueve.
  const nextKeyDate = tasks
    .filter((t) => t.kind === "event" && t.eventType && !t.done && t.date && new Date(t.date) >= startOfDay(now))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))[0];

  // Revisión semanal: el domingo (o el lunes, si se quedó sin hacer).
  const weekday = now.getDay(); // 0 = domingo
  const reviewDue = (weekday === 0 && !dia.reviewDoneInWeekOf(now))
    || (weekday === 1 && !dia.reviewDoneInWeekOf(subDays(now, 1)));

  // Avisos del calendario a punto de acabarse (solo si alguna vez se descargaron).
  const avisosLeft = dia.avisosUntil ? differenceInCalendarDays(parseISO(dia.avisosUntil), startOfDay(now)) : null;
  const avisosDue = avisosLeft !== null && avisosLeft <= 5 && avisosLeft > -30;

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

      {fixedAsk && !fixedNow && (
        <div className={cn(CARD, "mb-4 flex flex-wrap items-center justify-between gap-3 py-3")}>
          <p className="text-sm">
            ¿Hiciste <strong>{fixedAsk.block.title}</strong>{" "}
            <span className="font-mono text-xs text-muted-foreground">{fixedAsk.block.start}–{fixedAsk.block.end}</span>?
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => dia.toggleFixedDone(now, fixedAsk.block)} className="gap-1.5">
              <Check className="h-3.5 w-3.5" /> Sí
            </Button>
            <Button size="sm" variant="outline" onClick={() => dia.toggleSkipFixed(now, fixedAsk.block.id)}>No</Button>
          </div>
        </div>
      )}

      {reviewDue && !badDay && (
        <Link to="/revision" className={cn(CARD, "mb-4 flex items-center justify-between gap-3 border-primary/40 transition-colors hover:bg-primary/5")}>
          <span className="flex items-center gap-3">
            <ClipboardCheck className="h-5 w-5 shrink-0 text-primary" />
            <span>
              <span className="block font-semibold">Toca la revisión semanal</span>
              <span className="block text-xs text-muted-foreground">Unos 15 minutos para ordenar la semana que viene.</span>
            </span>
          </span>
        </Link>
      )}

      {avisosDue && !badDay && (
        <Link to="/avisos" className={cn(CARD, "mb-4 flex items-center gap-3 border-amber-500/40 transition-colors hover:bg-amber-500/5")}>
          <Bell className="h-5 w-5 shrink-0 text-amber-500" />
          <span>
            <span className="block font-semibold">{avisosLeft! < 0 ? "Tus avisos de rezos se acabaron" : `Tus avisos de rezos se acaban ${avisosLeft === 0 ? "hoy" : `en ${avisosLeft} días`}`}</span>
            <span className="block text-xs text-muted-foreground">Descarga uno nuevo e impórtalo en Google Calendar (2 minutos).</span>
          </span>
        </Link>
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
      ) : fixedNow ? (
        <div className={cn(CARD, "mb-4 p-6")}>
          <p className="text-xs text-muted-foreground">Ahora toca</p>
          <p className="mt-2 text-2xl font-semibold md:text-3xl">{fixedNow.block.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">Hasta las {fixedNow.block.end}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="lg" onClick={() => dia.toggleFixedDone(now, fixedNow.block)} className="gap-2">
              <Check className="h-4 w-4" /> Hecho
            </Button>
            <Button size="lg" variant="ghost" onClick={() => dia.toggleSkipFixed(now, fixedNow.block.id)}>Hoy no</Button>
          </div>
          {task && <p className="mt-4 text-xs text-muted-foreground">Después: {task.title}</p>}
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

      {nextKeyDate && !badDay && (
        <Link
          to="/planificador"
          className={cn("mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-opacity hover:opacity-80", KEY_DATE_STYLE[nextKeyDate.eventType ?? "examen"])}
        >
          <span className="flex min-w-0 items-center gap-2">
            <CalendarRange className="h-4 w-4 shrink-0" />
            <span className="truncate text-sm font-semibold">{nextKeyDate.title}</span>
          </span>
          <span className="shrink-0 text-xs font-medium">{daysLeftLabel(new Date(nextKeyDate.date!), now)}</span>
        </Link>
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
