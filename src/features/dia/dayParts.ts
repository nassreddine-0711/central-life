/* ============================================================
   Tramos del día, marcados por los rezos:
     Mañana    = Fajr    → Dhuhr
     Mediodía  = Dhuhr   → Asr
     Tarde     = Asr     → Maghrib
     Noche     = Maghrib → dormir (incluye Isha)
   Usan los mismos valores que ya tenían las tareas ("morning",
   "midday", "afternoon", "evening"), así que no hay que migrar nada.
============================================================ */
import { addDays } from "date-fns";
import { DAY_PART_ORDER, type DayPart, type Priority, type Task } from "@/features/cerebro/types";
import { getPrayerTimes, PRAYER_ORDER, type PrayerKey, type PrayerTimes } from "./prayerTimes";

/** Rezos que abren cada tramo (la noche incluye Maghrib e Isha). */
export const PART_PRAYERS: Record<DayPart, PrayerKey[]> = {
  morning: ["fajr"],
  midday: ["dhuhr"],
  afternoon: ["asr"],
  evening: ["maghrib", "isha"],
};

/** Inicio y fin de cada tramo. La noche no tiene fin fijo (hasta que duermas). */
export function partRange(part: DayPart, t: PrayerTimes): { start: Date; end: Date | null } {
  switch (part) {
    case "morning": return { start: t.fajr, end: t.dhuhr };
    case "midday": return { start: t.dhuhr, end: t.asr };
    case "afternoon": return { start: t.asr, end: t.maghrib };
    case "evening": return { start: t.maghrib, end: null };
  }
}

/** Tramo en el que estamos ahora. Antes del Fajr devuelve null: es hora de dormir. */
export function currentPart(now: Date, t: PrayerTimes): DayPart | null {
  if (now < t.fajr) return null;
  if (now < t.dhuhr) return "morning";
  if (now < t.asr) return "midday";
  if (now < t.maghrib) return "afternoon";
  return "evening";
}

/** Tramo al que pertenece un momento concreto (antes del Fajr cuenta como mañana). */
export function partAt(d: Date): DayPart {
  return currentPart(d, getPrayerTimes(d)) ?? "morning";
}

/** El rezo "de ahora": el último cuya hora ya ha llegado hoy. */
export function currentPrayer(now: Date, t: PrayerTimes): PrayerKey | null {
  let cur: PrayerKey | null = null;
  for (const k of PRAYER_ORDER) if (now >= t[k]) cur = k;
  return cur;
}

/** El siguiente rezo (si ya pasó el Isha, el Fajr de mañana). */
export function nextPrayer(now: Date, t: PrayerTimes): { key: PrayerKey; at: Date } {
  for (const k of PRAYER_ORDER) if (t[k] > now) return { key: k, at: t[k] };
  return { key: "fajr", at: getPrayerTimes(addDays(now, 1)).fajr };
}

/** El tramo siguiente, o null si ya es de noche. */
export function nextPart(part: DayPart): DayPart | null {
  const i = DAY_PART_ORDER.indexOf(part);
  return i >= 0 && i < DAY_PART_ORDER.length - 1 ? DAY_PART_ORDER[i + 1] : null;
}

/** Rezo con el que termina cada tramo (la noche no tiene). */
export const PART_END_PRAYER: Record<DayPart, PrayerKey | null> = {
  morning: "dhuhr",
  midday: "asr",
  afternoon: "maghrib",
  evening: null,
};

const PRIO_RANK: Record<Priority, number> = { high: 0, med: 1, low: 2 };

/** Orden para decidir qué toca primero: eventos, luego prioridad, luego lo más antiguo. */
export function sortTasks(a: Task, b: Task): number {
  const ea = a.kind === "event" ? 0 : 1;
  const eb = b.kind === "event" ? 0 : 1;
  if (ea !== eb) return ea - eb;
  if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time);
  if (a.time && !b.time) return -1;
  if (!a.time && b.time) return 1;
  const pa = PRIO_RANK[a.priority] ?? 1;
  const pb = PRIO_RANK[b.priority] ?? 1;
  if (pa !== pb) return pa - pb;
  return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
}

/** Fecha que se guarda en una tarea para "este día": a mediodía, para que ningún
 *  cambio de hora o de zona horaria la mueva de día. */
export function dayAnchorISO(d: Date): string {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  return x.toISOString();
}
