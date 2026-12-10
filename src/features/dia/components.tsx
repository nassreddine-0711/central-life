/* Piezas pequeñas compartidas por Ahora, Hoy, Bandeja y Más. */
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { MINIMUM_ITEMS, dayKey, useDia } from "./DiaContext";
import { useHealth } from "@/features/health/HealthContext";
import { fatLossLimit } from "@/features/health/comidas/limit";
import { formatTime, getPrayerTimes, PRAYER_LABEL, PRAYER_ORDER, type PrayerKey } from "./prayerTimes";

/** Estilo común de las tarjetas de estas pantallas. */
export const CARD = "rounded-2xl border border-border/60 bg-card/60 p-4 shadow-sm backdrop-blur-sm";

/** Pone en mayúscula la primera letra ("martes 8…" → "Martes 8…"). */
export const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function PageShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </header>
      {children}
    </div>
  );
}

export function PrayerToggle({ prayer, time, done, onToggle }: { prayer: PrayerKey; time: Date; done: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={done}
      title={done ? "Rezado. Toca para desmarcar" : "Marcar como rezado"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        done
          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
          : "border-border bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full border border-current" />}
      <span>{PRAYER_LABEL[prayer]}</span>
      <span className="font-mono opacity-70">{formatTime(time)}</span>
    </button>
  );
}

/** El día mínimo: los 5 rezos (opcional) y los hábitos mínimos. */
export function MinimumChecklist({ date, showPrayers = true }: { date: Date; showPrayers?: boolean }) {
  const dia = useDia();
  const times = getPrayerTimes(date);
  return (
    <div className="space-y-3">
      {showPrayers && (
        <div className="flex flex-wrap gap-2">
          {PRAYER_ORDER.map((p) => (
            <PrayerToggle key={p} prayer={p} time={times[p]} done={dia.isPrayerDone(date, p)} onToggle={() => dia.togglePrayer(date, p)} />
          ))}
        </div>
      )}
      <ul className="space-y-0.5">
        {MINIMUM_ITEMS.map((item) => {
          const reason = dia.autoReason(date, item.key);
          const auto = reason !== null;
          const done = dia.isMinimumDone(date, item.key);
          return (
            <li key={item.key}>
              <label className={cn("flex items-center gap-3 rounded-xl px-2 py-2", auto ? "cursor-default" : "cursor-pointer hover:bg-accent/20")}>
                <Checkbox checked={done} disabled={auto} onCheckedChange={() => dia.toggleMinimum(date, item.key)} />
                <span className={cn("flex-1 text-sm", done && "text-muted-foreground line-through")}>{item.label}</span>
                {(auto || item.hint) && (
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    {reason === "tarea" ? "Hecho al completar una tarea" : reason === "salud" ? "Marcado desde Salud" : item.hint}
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      <ComerBien date={date} />
    </div>
  );
}

/** Extra: "Comer bien". No cuenta para ganar el día; la pista sale de lo apuntado en Salud. */
function ComerBien({ date }: { date: Date }) {
  const dia = useDia();
  const { getDayStats, bmr, kcalDeficit } = useHealth();
  const done = dia.isComerBien(date);
  const s = getDayStats(dayKey(date));
  const limit = fatLossLimit(bmr, s.burned, kcalDeficit);
  const hint = s.consumed > 0
    ? `${s.consumed.toLocaleString("es-ES")} de ${limit.toLocaleString("es-ES")} kcal${s.consumed > limit ? " · te has pasado un poco" : ""}`
    : "Apunta lo que comes en Salud";
  return (
    <div className="border-t border-dashed pt-2">
      <p className="px-2 pb-1 text-[11px] text-muted-foreground">Extra · no cuenta para ganar el día</p>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-accent/20">
        <Checkbox checked={done} onCheckedChange={() => dia.toggleComerBien(date)} />
        <span className={cn("flex-1 text-sm", done && "text-muted-foreground line-through")}>Comer bien</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </label>
    </div>
  );
}

export function DayProgress({ date }: { date: Date }) {
  const s = useDia().status(date);
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
        <span>Día mínimo</span>
        <span className="font-mono">{s.done}/{s.total}</span>
      </div>
      <Progress value={(s.done / s.total) * 100} className="h-1.5" />
    </div>
  );
}

const WEEK_LETTERS = ["L", "M", "X", "J", "V", "S", "D"];

/** Días ganados de esta semana. No es una racha: fallar un día no borra los demás. */
export function WeekDays({ date }: { date: Date }) {
  const { days, wins } = useDia().week(date);
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex gap-2">
        {days.map((d, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <span
              className={cn(
                "h-3 w-3 rounded-full",
                d.won ? "bg-emerald-500" : d.future ? "border border-border" : "bg-muted-foreground/25",
                d.today && "ring-2 ring-primary/60 ring-offset-2 ring-offset-background",
              )}
            />
            <span className="text-[10px] text-muted-foreground">{WEEK_LETTERS[i]}</span>
          </div>
        ))}
      </div>
      <p className="text-right text-xs text-muted-foreground">
        {wins === 1 ? "1 día ganado" : `${wins} días ganados`} esta semana
      </p>
    </div>
  );
}

/** Un bloque fijo de la semana tipo (gym, piscina…). Se puede marcar como hecho
 *  (onToggleDone) o quitar solo ese día (onSkip). */
export function FixedPill({ title, start, end, onSkip, muted, done, onToggleDone, onOpen }: {
  title: string; start: string; end: string; onSkip?: () => void; muted?: boolean; done?: boolean; onToggleDone?: () => void;
  /** Si se pasa, el nombre abre la semana tipo para cambiar horas o días. */
  onOpen?: () => void;
}) {
  return (
    <div className={cn(
      "group/fx flex flex-wrap items-center gap-x-1.5 rounded-md border border-dashed border-border bg-muted/40 px-1.5 py-0.5 text-[11px] leading-tight",
      done && "border-solid border-emerald-500/40 bg-emerald-500/10",
      muted && "opacity-50 line-through",
    )}>
      {onToggleDone && !muted && (
        <button
          type="button"
          onClick={onToggleDone}
          aria-label={done ? "Marcar como no hecho" : "Marcar como hecho"}
          title={done ? "Hecho (toca para desmarcar)" : "Marcar como hecho"}
          className={cn(
            "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition-colors",
            done ? "border-emerald-500 bg-emerald-500 text-white" : "border-muted-foreground/60 hover:border-primary",
          )}
        >
          {done && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
        </button>
      )}
      {onOpen ? (
        <button type="button" onClick={onOpen} title="Cambiar en tu semana tipo" className="font-semibold hover:underline">{title}</button>
      ) : (
        <span className="font-semibold">{title}</span>
      )}
      <span className="whitespace-nowrap font-mono text-muted-foreground">{start}–{end}</span>
      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          title={muted ? "Volver a poner este día" : "Este día no"}
          className="ml-auto text-muted-foreground opacity-60 hover:text-foreground hover:opacity-100 md:opacity-0 md:group-hover/fx:opacity-100"
        >
          {muted ? "↺" : "×"}
        </button>
      )}
    </div>
  );
}

/** Colores de las fechas importantes: examen en rojo, entregas y presentaciones en naranja,
 *  cualquier otra cosa importante en azul. */
export const KEY_DATE_STYLE = {
  examen: "border-red-500/40 bg-red-500/15 text-red-600",
  entrega: "border-orange-500/40 bg-orange-500/15 text-orange-600",
  presentacion: "border-orange-500/40 bg-orange-500/15 text-orange-600",
  otro: "border-sky-500/40 bg-sky-500/15 text-sky-700",
} as const;
