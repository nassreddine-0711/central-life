/* ============================================================
   Estado del día: rezos marcados, día mínimo y modo "día malo".
   Se guarda por fecha (yyyy-MM-dd) en Supabase (módulo "dia_log"),
   con copia en el navegador. Sin rachas: solo "días ganados" de la
   semana, que no se pierden por fallar un día.
============================================================ */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addDays, format, isSameDay, parseISO, startOfDay, startOfWeek } from "date-fns";
import { useSupabaseSync } from "@/hooks/useSupabaseSync";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { PRAYER_ORDER, type PrayerKey } from "./prayerTimes";

export type MinimumKey = "tarea" | "movimiento" | "agua" | "dientes" | "sinMovil";

export const MINIMUM_ITEMS: { key: MinimumKey; label: string; hint?: string }[] = [
  { key: "tarea", label: "1 tarea pequeña", hint: "Se marca sola al completar una tarea" },
  { key: "movimiento", label: "15 min de movimiento", hint: "Cinta, nadar, gym… lo que sea" },
  { key: "agua", label: "Beber agua" },
  { key: "dientes", label: "Cepillarte los dientes" },
  { key: "sinMovil", label: "Dormir sin móvil en el cuarto" },
];

export interface DayLog {
  prayers?: Partial<Record<PrayerKey, boolean>>;
  minimum?: Partial<Record<MinimumKey, boolean>>;
  badDay?: boolean;
}
type DiaState = Record<string, DayLog>;

export interface DayStatus {
  prayersDone: number;
  minimumDone: number;
  done: number;
  total: number;
  won: boolean;
}

const MODULE = "dia_log";
export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

function loadLocal(): DiaState {
  try {
    const raw = localStorage.getItem(MODULE);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

interface DiaCtx {
  log: (d: Date) => DayLog;
  isPrayerDone: (d: Date, k: PrayerKey) => boolean;
  isMinimumDone: (d: Date, k: MinimumKey) => boolean;
  /** true si "1 tarea pequeña" está hecha porque se completó una tarea ese día. */
  taskDoneOn: (d: Date) => boolean;
  togglePrayer: (d: Date, k: PrayerKey) => void;
  toggleMinimum: (d: Date, k: MinimumKey) => void;
  setBadDay: (d: Date, on: boolean) => void;
  status: (d: Date) => DayStatus;
  week: (d: Date) => { days: { date: Date; won: boolean; future: boolean; today: boolean }[]; wins: number };
}

const Ctx = createContext<DiaCtx | null>(null);

export function useDia() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDia must be used within DiaProvider");
  return c;
}

export function DiaProvider({ children }: { children: ReactNode }) {
  const { tasks } = useCerebro();
  const [state, setState] = useState<DiaState>(loadLocal);

  useEffect(() => {
    try { localStorage.setItem(MODULE, JSON.stringify(state)); } catch { /* sin espacio: la nube sigue guardando */ }
  }, [state]);

  const setStateCb = useCallback((v: DiaState) => setState(v && typeof v === "object" ? v : {}), []);
  useSupabaseSync<DiaState>(MODULE, state, setStateCb, { isDefault: (v) => Object.keys(v ?? {}).length === 0 });

  // Días (yyyy-MM-dd) en los que se completó alguna tarea.
  const taskDays = useMemo(() => {
    const s = new Set<string>();
    tasks.forEach((t) => {
      if (t.done && t.completedAt) {
        try { s.add(dayKey(parseISO(t.completedAt))); } catch { /* fecha rara: se ignora */ }
      }
    });
    return s;
  }, [tasks]);

  const log = useCallback((d: Date): DayLog => state[dayKey(d)] ?? {}, [state]);
  const taskDoneOn = useCallback((d: Date) => taskDays.has(dayKey(d)), [taskDays]);
  const isPrayerDone = useCallback((d: Date, k: PrayerKey) => !!state[dayKey(d)]?.prayers?.[k], [state]);
  const isMinimumDone = useCallback(
    (d: Date, k: MinimumKey) => !!state[dayKey(d)]?.minimum?.[k] || (k === "tarea" && taskDays.has(dayKey(d))),
    [state, taskDays],
  );

  const patchDay = useCallback((d: Date, fn: (prev: DayLog) => DayLog) => {
    const k = dayKey(d);
    setState((prev) => ({ ...prev, [k]: fn(prev[k] ?? {}) }));
  }, []);

  const togglePrayer = useCallback((d: Date, p: PrayerKey) => {
    patchDay(d, (l) => ({ ...l, prayers: { ...(l.prayers ?? {}), [p]: !l.prayers?.[p] } }));
  }, [patchDay]);

  const toggleMinimum = useCallback((d: Date, m: MinimumKey) => {
    patchDay(d, (l) => ({ ...l, minimum: { ...(l.minimum ?? {}), [m]: !l.minimum?.[m] } }));
  }, [patchDay]);

  const setBadDay = useCallback((d: Date, on: boolean) => {
    patchDay(d, (l) => ({ ...l, badDay: on }));
  }, [patchDay]);

  const status = useCallback((d: Date): DayStatus => {
    const prayersDone = PRAYER_ORDER.filter((p) => isPrayerDone(d, p)).length;
    const minimumDone = MINIMUM_ITEMS.filter((m) => isMinimumDone(d, m.key)).length;
    const total = PRAYER_ORDER.length + MINIMUM_ITEMS.length;
    const done = prayersDone + minimumDone;
    return { prayersDone, minimumDone, done, total, won: done === total };
  }, [isPrayerDone, isMinimumDone]);

  const week = useCallback((d: Date) => {
    const start = startOfWeek(d, { weekStartsOn: 1 });
    const todayStart = startOfDay(new Date());
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      const future = date > todayStart;
      return { date, future, today: isSameDay(date, todayStart), won: !future && status(date).won };
    });
    return { days, wins: days.filter((x) => x.won).length };
  }, [status]);

  const value = useMemo<DiaCtx>(() => ({
    log, isPrayerDone, isMinimumDone, taskDoneOn, togglePrayer, toggleMinimum, setBadDay, status, week,
  }), [log, isPrayerDone, isMinimumDone, taskDoneOn, togglePrayer, toggleMinimum, setBadDay, status, week]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** La hora actual, refrescada cada 30 s y al volver a la pestaña. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    const onVisible = () => { if (document.visibilityState === "visible") setNow(new Date()); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);
  return now;
}
