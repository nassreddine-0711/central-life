/* ============================================================
   Semana tipo: las cosas fijas que se repiten cada semana (gym,
   piscina, Jumu'a, fútbol…). No son tareas: aparecen solas en Hoy y
   en el Planificador, en el tramo que les toca según su hora.
============================================================ */

export interface FixedBlock {
  id: string;
  title: string;
  /** 0 = lunes … 6 = domingo */
  days: number[];
  /** "HH:mm" */
  start: string;
  /** "HH:mm" */
  end: string;
}

/** Lo que salió de tu Google Doc y de tus respuestas. Se puede cambiar cuando quieras. */
export const DEFAULT_FIXED_BLOCKS: FixedBlock[] = [
  { id: "fx-gym", title: "GYM", days: [0, 1, 2, 3], start: "13:00", end: "15:00" },
  { id: "fx-gym-viernes", title: "GYM", days: [4], start: "12:30", end: "13:50" },
  { id: "fx-jumua", title: "JUMU'A", days: [4], start: "14:00", end: "15:00" },
  { id: "fx-piscina", title: "PISCINA", days: [1, 3], start: "16:15", end: "17:00" },
  { id: "fx-futbol", title: "FÚTBOL", days: [6], start: "08:00", end: "11:00" },
];

export const WEEKDAY_SHORT = ["L", "M", "X", "J", "V", "S", "D"];

/** 0 = lunes … 6 = domingo */
export const weekdayIndex = (d: Date) => (d.getDay() + 6) % 7;

/** La fecha d a la hora "HH:mm" (hora local). */
export function atTime(d: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map((x) => Number(x));
  const x = new Date(d);
  x.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0);
  return x;
}

export const isDefaultBlocks = (v: FixedBlock[]) => JSON.stringify(v ?? []) === JSON.stringify(DEFAULT_FIXED_BLOCKS);
