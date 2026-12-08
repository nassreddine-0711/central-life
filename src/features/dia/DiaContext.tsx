/* ============================================================
   Estado del día: rezos marcados, día mínimo, modo "día malo",
   días libres, semana tipo y revisión semanal.
   - Rezos y día mínimo: por fecha (yyyy-MM-dd) en Supabase ("dia_log").
   - Semana tipo: en Supabase ("semana_tipo").
   - Agua y movimiento se conectan con Salud: si lo registras allí, aquí
     sale marcado; si marcas el agua aquí, se apunta también en Salud.
   Sin rachas: solo "días ganados" de la semana.
============================================================ */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addDays, format, isSameDay, parseISO, startOfDay, startOfWeek } from "date-fns";
import type { DayPart } from "@/features/cerebro/types";
import { useSupabaseSync } from "@/hooks/useSupabaseSync";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { useHealth } from "@/features/health/HealthContext";
import { PRAYER_ORDER, type PrayerKey } from "./prayerTimes";
import { partAt } from "./dayParts";
import {
  atTime, DEFAULT_FIXED_BLOCKS, fxActivityId, isDefaultBlocks, kcalFor, niceTitle, weekdayIndex, type FixedBlock,
} from "./semanaTipo";

export type MinimumKey = "tarea" | "movimiento" | "agua" | "dientes" | "sinMovil";

export const MINIMUM_ITEMS: { key: MinimumKey; label: string; hint?: string }[] = [
  { key: "tarea", label: "1 tarea pequeña", hint: "Se marca sola al completar una tarea" },
  { key: "movimiento", label: "15 min de movimiento", hint: "Cinta, nadar, gym… lo que sea" },
  { key: "agua", label: "Beber agua", hint: "Se apunta también en Salud" },
  { key: "dientes", label: "Cepillarte los dientes" },
  { key: "sinMovil", label: "Dormir sin móvil en el cuarto" },
];

export interface DayLog {
  prayers?: Partial<Record<PrayerKey, boolean>>;
  minimum?: Partial<Record<MinimumKey, boolean>>;
  badDay?: boolean;
  /** Día libre / de descanso (verde en el Planificador). */
  rest?: boolean;
  /** Bloques de la semana tipo que ese día no tocan (p. ej. no hay gym por un examen). */
  skipFixed?: string[];
  /** Bloques fijos hechos ese día que no apuntan calorías (p. ej. Jumu'a). Los que sí
   *  apuntan calorías se dan por hechos si su actividad está en Salud. */
  fixedDone?: string[];
  /** La revisión semanal se hizo este día. */
  reviewDone?: boolean;
  /** Extra: comí bien (no cuenta para ganar el día). */
  comerBien?: boolean;
  /** Ese día se descargaron los avisos para el calendario, que llegan hasta esta fecha (yyyy-MM-dd). */
  avisosUntil?: string;
}
type DiaState = Record<string, DayLog>;

export interface DayStatus {
  prayersDone: number;
  minimumDone: number;
  done: number;
  total: number;
  won: boolean;
}

export interface FixedOccurrence {
  block: FixedBlock;
  start: Date;
  end: Date;
  part: DayPart;
}

/** Por qué un punto del día mínimo sale marcado solo. */
export type AutoReason = "tarea" | "salud" | null;

const MODULE = "dia_log";
const BLOCKS_MODULE = "semana_tipo";
export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");

function loadLocal<T>(key: string, fallback: T, valid: (v: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return valid(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}
const isObject = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);

interface DiaCtx {
  log: (d: Date) => DayLog;
  isPrayerDone: (d: Date, k: PrayerKey) => boolean;
  isMinimumDone: (d: Date, k: MinimumKey) => boolean;
  autoReason: (d: Date, k: MinimumKey) => AutoReason;
  /** true si se completó alguna tarea ese día. */
  taskDoneOn: (d: Date) => boolean;
  togglePrayer: (d: Date, k: PrayerKey) => void;
  toggleMinimum: (d: Date, k: MinimumKey) => void;
  setBadDay: (d: Date, on: boolean) => void;
  status: (d: Date) => DayStatus;
  week: (d: Date) => { days: { date: Date; won: boolean; future: boolean; today: boolean }[]; wins: number };
  /** Todos los días ganados (yyyy-MM-dd). */
  wonDays: () => string[];
  /* Semana tipo */
  fixedBlocks: FixedBlock[];
  setFixedBlocks: (v: FixedBlock[]) => void;
  /** Bloques fijos de ese día (sin los que se han quitado para ese día), por hora. */
  fixedOn: (d: Date) => FixedOccurrence[];
  /** Bloques fijos quitados ese día. */
  skippedOn: (d: Date) => FixedOccurrence[];
  toggleSkipFixed: (d: Date, blockId: string) => void;
  isFixedDone: (d: Date, block: FixedBlock) => boolean;
  /** Marca/desmarca un bloque fijo como hecho. Si tiene calorías, se apunta (o se quita) en Salud. */
  toggleFixedDone: (d: Date, block: FixedBlock) => void;
  /* Días libres y revisión semanal */
  isRest: (d: Date) => boolean;
  setRest: (d: Date, on: boolean) => void;
  markReviewDone: (d: Date) => void;
  /** ¿Se hizo la revisión semanal en la semana (lunes–domingo) de esta fecha? */
  reviewDoneInWeekOf: (d: Date) => boolean;
  /* Extra que no cuenta para ganar el día */
  isComerBien: (d: Date) => boolean;
  toggleComerBien: (d: Date) => void;
  /* Avisos en el calendario del móvil */
  /** Hasta qué día llegan los avisos descargados (el más lejano), o null si nunca se descargaron. */
  avisosUntil: string | null;
  markAvisosExported: (until: Date) => void;
}

const Ctx = createContext<DiaCtx | null>(null);

export function useDia() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDia must be used within DiaProvider");
  return c;
}

export function DiaProvider({ children }: { children: ReactNode }) {
  const { tasks } = useCerebro();
  const health = useHealth();

  const [state, setState] = useState<DiaState>(() => loadLocal<DiaState>(MODULE, {}, isObject));
  const [fixedBlocks, setFixedBlocksState] = useState<FixedBlock[]>(() =>
    loadLocal<FixedBlock[]>(BLOCKS_MODULE, DEFAULT_FIXED_BLOCKS, Array.isArray),
  );

  useEffect(() => {
    try { localStorage.setItem(MODULE, JSON.stringify(state)); } catch { /* sin espacio: la nube sigue guardando */ }
  }, [state]);
  useEffect(() => {
    try { localStorage.setItem(BLOCKS_MODULE, JSON.stringify(fixedBlocks)); } catch { /* idem */ }
  }, [fixedBlocks]);

  const setStateCb = useCallback((v: DiaState) => setState(isObject(v) ? v : {}), []);
  useSupabaseSync<DiaState>(MODULE, state, setStateCb, { isDefault: (v) => Object.keys(v ?? {}).length === 0 });
  const setBlocksCb = useCallback((v: FixedBlock[]) => setFixedBlocksState(Array.isArray(v) ? v : DEFAULT_FIXED_BLOCKS), []);
  useSupabaseSync<FixedBlock[]>(BLOCKS_MODULE, fixedBlocks, setBlocksCb, { isDefault: isDefaultBlocks });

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

  const { getDayStats, hydrationGoal, setGlassesOn, addActivityOn, removeActivityOn } = health;
  const weightKg = health.weights.length ? health.weights[health.weights.length - 1].weight : undefined;

  const log = useCallback((d: Date): DayLog => state[dayKey(d)] ?? {}, [state]);
  const taskDoneOn = useCallback((d: Date) => taskDays.has(dayKey(d)), [taskDays]);
  const isPrayerDone = useCallback((d: Date, k: PrayerKey) => !!state[dayKey(d)]?.prayers?.[k], [state]);

  const autoReason = useCallback((d: Date, k: MinimumKey): AutoReason => {
    if (k === "tarea") return taskDays.has(dayKey(d)) ? "tarea" : null;
    if (k === "agua" || k === "movimiento") {
      const s = getDayStats(dayKey(d));
      if (k === "agua" && s.hydrationGoalMet) return "salud";
      if (k === "movimiento" && s.activities.length > 0) return "salud";
    }
    return null;
  }, [taskDays, getDayStats]);

  const isMinimumDone = useCallback(
    (d: Date, k: MinimumKey) => !!state[dayKey(d)]?.minimum?.[k] || autoReason(d, k) !== null,
    [state, autoReason],
  );

  const patchDay = useCallback((d: Date, fn: (prev: DayLog) => DayLog) => {
    const k = dayKey(d);
    setState((prev) => ({ ...prev, [k]: fn(prev[k] ?? {}) }));
  }, []);

  const togglePrayer = useCallback((d: Date, p: PrayerKey) => {
    patchDay(d, (l) => ({ ...l, prayers: { ...(l.prayers ?? {}), [p]: !l.prayers?.[p] } }));
  }, [patchDay]);

  const toggleMinimum = useCallback((d: Date, m: MinimumKey) => {
    const turningOn = !state[dayKey(d)]?.minimum?.[m];
    patchDay(d, (l) => ({ ...l, minimum: { ...(l.minimum ?? {}), [m]: !l.minimum?.[m] } }));
    // El agua marcada aquí también queda apuntada en Salud (con el objetivo de vasos del día).
    if (m === "agua" && turningOn && !getDayStats(dayKey(d)).hydrationGoalMet) {
      setGlassesOn(dayKey(d), hydrationGoal);
    }
  }, [patchDay, state, getDayStats, setGlassesOn, hydrationGoal]);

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

  const wonDays = useCallback(() => Object.keys(state).filter((k) => {
    const [y, m, d] = k.split("-").map(Number);
    return !!y && status(new Date(y, m - 1, d, 12)).won;
  }), [state, status]);

  /* ---------- Semana tipo ---------- */
  const setFixedBlocks = useCallback((v: FixedBlock[]) => setFixedBlocksState(v), []);

  const occurrences = useCallback((d: Date): FixedOccurrence[] => {
    const wd = weekdayIndex(d);
    return fixedBlocks
      .filter((b) => b.days.includes(wd))
      .map((block) => {
        const start = atTime(d, block.start);
        return { block, start, end: atTime(d, block.end), part: partAt(start) };
      })
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [fixedBlocks]);

  const fixedOn = useCallback((d: Date) => {
    const skip = state[dayKey(d)]?.skipFixed ?? [];
    return occurrences(d).filter((o) => !skip.includes(o.block.id));
  }, [occurrences, state]);

  const skippedOn = useCallback((d: Date) => {
    const skip = state[dayKey(d)]?.skipFixed ?? [];
    return occurrences(d).filter((o) => skip.includes(o.block.id));
  }, [occurrences, state]);

  const toggleSkipFixed = useCallback((d: Date, blockId: string) => {
    patchDay(d, (l) => {
      const cur = l.skipFixed ?? [];
      return { ...l, skipFixed: cur.includes(blockId) ? cur.filter((x) => x !== blockId) : [...cur, blockId] };
    });
  }, [patchDay]);

  const isFixedDone = useCallback((d: Date, block: FixedBlock) => {
    const k = dayKey(d);
    if (kcalFor(block) > 0) return getDayStats(k).activities.some((a) => a.id === fxActivityId(block.id));
    return !!state[k]?.fixedDone?.includes(block.id);
  }, [getDayStats, state]);

  const toggleFixedDone = useCallback((d: Date, block: FixedBlock) => {
    const k = dayKey(d);
    const done = isFixedDone(d, block);
    const kcal = kcalFor(block, weightKg);
    if (kcal > 0) {
      if (done) removeActivityOn(k, fxActivityId(block.id));
      else addActivityOn(k, { id: fxActivityId(block.id), type: niceTitle(block.title), kcal });
    } else {
      patchDay(d, (l) => {
        const cur = l.fixedDone ?? [];
        return { ...l, fixedDone: done ? cur.filter((x) => x !== block.id) : [...cur, block.id] };
      });
    }
    // Si estaba quitado para ese día y se marca como hecho, vuelve a contar.
    if (!done && (state[k]?.skipFixed ?? []).includes(block.id)) {
      patchDay(d, (l) => ({ ...l, skipFixed: (l.skipFixed ?? []).filter((x) => x !== block.id) }));
    }
  }, [isFixedDone, removeActivityOn, addActivityOn, patchDay, state, weightKg]);

  /* ---------- Días libres y revisión semanal ---------- */
  const isRest = useCallback((d: Date) => !!state[dayKey(d)]?.rest, [state]);
  const setRest = useCallback((d: Date, on: boolean) => patchDay(d, (l) => ({ ...l, rest: on })), [patchDay]);
  const markReviewDone = useCallback((d: Date) => patchDay(d, (l) => ({ ...l, reviewDone: true })), [patchDay]);
  const reviewDoneInWeekOf = useCallback((d: Date) => {
    const start = startOfWeek(d, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i)).some((x) => !!state[dayKey(x)]?.reviewDone);
  }, [state]);

  const isComerBien = useCallback((d: Date) => !!state[dayKey(d)]?.comerBien, [state]);
  const toggleComerBien = useCallback((d: Date) => patchDay(d, (l) => ({ ...l, comerBien: !l.comerBien })), [patchDay]);
  const avisosUntil = useMemo(() => {
    let max: string | null = null;
    for (const l of Object.values(state)) if (l?.avisosUntil && (!max || l.avisosUntil > max)) max = l.avisosUntil;
    return max;
  }, [state]);
  const markAvisosExported = useCallback((until: Date) => {
    patchDay(new Date(), (l) => ({ ...l, avisosUntil: dayKey(until) }));
  }, [patchDay]);

  const value = useMemo<DiaCtx>(() => ({
    log, isPrayerDone, isMinimumDone, autoReason, taskDoneOn, togglePrayer, toggleMinimum, setBadDay, status, week, wonDays,
    fixedBlocks, setFixedBlocks, fixedOn, skippedOn, toggleSkipFixed, isFixedDone, toggleFixedDone,
    isRest, setRest, markReviewDone, reviewDoneInWeekOf, isComerBien, toggleComerBien, avisosUntil, markAvisosExported,
  }), [log, isPrayerDone, isMinimumDone, autoReason, taskDoneOn, togglePrayer, toggleMinimum, setBadDay, status, week, wonDays,
    fixedBlocks, setFixedBlocks, fixedOn, skippedOn, toggleSkipFixed, isFixedDone, toggleFixedDone,
    isRest, setRest, markReviewDone, reviewDoneInWeekOf, isComerBien, toggleComerBien, avisosUntil, markAvisosExported]);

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
