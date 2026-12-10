/* ============================================================
   AVISOS EN EL CALENDARIO DEL MÓVIL
   Se genera un archivo .ics (el formato estándar de calendario) con:
   - los rezos de los próximos días (aviso a la hora),
   - la semana tipo (eventos que se repiten cada semana, aviso 15 min antes),
   - fechas importantes (aviso la noche antes y esa mañana, o 1 h antes si tienen hora),
   - citas con hora (aviso 30 min antes).
   Importado en Google Calendar, el móvil avisa aunque la app esté cerrada.
   Cada evento tiene un id fijo (UID), así que importar otra vez no duplica
   los rezos que ya estaban.
============================================================ */
import { addDays, differenceInMinutes, format, startOfDay, subDays } from "date-fns";
import type { Task } from "@/features/cerebro/types";
import { EVENT_TYPE_LABEL } from "@/features/cerebro/types";
import { getPrayerTimes, PRAYER_LABEL, type PrayerKey } from "./prayerTimes";
import { atTime, niceTitle, weekdayIndex, type FixedBlock } from "./semanaTipo";

export interface AvisosOptions {
  from: Date;
  days: number;
  prayers: PrayerKey[];
  fixedBlocks: FixedBlock[];
  /** Días en que un bloque fijo no toca: { "yyyy-MM-dd": [blockId] } */
  skipped: Record<string, string[]>;
  /** Fechas importantes (eventType) y citas con hora. */
  keyDates: Task[];
  appUrl: string;
}

const PRAYER_PART: Record<PrayerKey, string> = {
  fajr: "Empieza el tramo de la mañana.",
  dhuhr: "Empieza el tramo de mediodía.",
  asr: "Empieza el tramo de la tarde.",
  maghrib: "Empieza el tramo de la noche.",
  isha: "Último rezo del día.",
};

const ICS_DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const localStamp = (d: Date) => format(d, "yyyyMMdd'T'HHmmss");
const dateOnly = (d: Date) => format(d, "yyyyMMdd");

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Las líneas de un .ics no deben pasar de 75 bytes: se cortan y siguen con un espacio. */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    const limit = out.length === 0 ? 75 : 74;
    if (enc.encode(cur + ch).length > limit) { out.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out.join("\r\n ");
}

const alarm = (trigger: string, text: string) => [
  "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(text)}`, `TRIGGER:${trigger}`, "END:VALARM",
];

/** Zona horaria de Barcelona (para los eventos que se repiten a la misma hora local). */
const VTIMEZONE = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

export interface AvisosResult {
  ics: string;
  count: number;
  until: Date;
}

export function buildAvisos(o: AvisosOptions): AvisosResult {
  const stamp = utc(new Date());
  const start = startOfDay(o.from);
  const until = addDays(start, o.days - 1);
  const ev: string[][] = [];

  // 1. Rezos
  for (let i = 0; i < o.days; i++) {
    const day = addDays(start, i);
    const t = getPrayerTimes(day);
    for (const p of o.prayers) {
      const at = t[p];
      if (at < o.from) continue;
      ev.push([
        "BEGIN:VEVENT",
        `UID:rezo-${p}-${dateOnly(day)}@mylifenb`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${utc(at)}`,
        `DTEND:${utc(new Date(at.getTime() + 10 * 60_000))}`,
        `SUMMARY:${esc(`🕌 ${PRAYER_LABEL[p]}`)}`,
        `DESCRIPTION:${esc(`${PRAYER_PART[p]}\nAbre la app: ${o.appUrl}`)}`,
        `URL:${o.appUrl}`,
        "TRANSP:TRANSPARENT",
        ...alarm("PT0M", `Hora de ${PRAYER_LABEL[p]}`),
        "END:VEVENT",
      ]);
    }
  }

  // 2. Semana tipo (se repite cada semana; los días quitados van como excepción)
  for (const b of o.fixedBlocks) {
    if (b.days.length === 0) continue;
    let first = start;
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, i);
      if (b.days.includes(weekdayIndex(d))) { first = d; break; }
    }
    const s = atTime(first, b.start);
    const e = atTime(first, b.end);
    const exdates = Object.entries(o.skipped)
      .filter(([k, ids]) => ids.includes(b.id) && k >= format(first, "yyyy-MM-dd"))
      .map(([k]) => `${k.replace(/-/g, "")}T${b.start.replace(":", "")}00`);
    ev.push([
      "BEGIN:VEVENT",
      `UID:fijo-${b.id}@mylifenb`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Madrid:${localStamp(s)}`,
      `DTEND;TZID=Europe/Madrid:${localStamp(e)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${[...b.days].sort().map((d) => ICS_DAYS[d]).join(",")}`,
      ...(exdates.length ? [`EXDATE;TZID=Europe/Madrid:${exdates.join(",")}`] : []),
      `SUMMARY:${esc(niceTitle(b.title))}`,
      `DESCRIPTION:${esc(`De tu semana tipo. Márcalo como hecho en la app: ${o.appUrl}`)}`,
      `URL:${o.appUrl}`,
      ...alarm("-PT15M", `${niceTitle(b.title)} en 15 minutos`),
      "END:VEVENT",
    ]);
  }

  // 3. Fechas importantes (día completo, o a su hora si la tienen) y citas con hora
  for (const t of o.keyDates) {
    if (!t.date || t.done || t.kind !== "event") continue;
    if (!t.eventType && !t.time) continue;
    const d = startOfDay(new Date(t.date));
    if (d < start || d > until) continue;
    const label = t.eventType ? EVENT_TYPE_LABEL[t.eventType] : "";
    const summary = t.eventType ? `📌 ${label}: ${t.title}` : `📅 ${t.title}`;
    if (t.time) {
      const s = atTime(d, t.time);
      if (s < o.from) continue;
      const nightBefore = atTime(subDays(d, 1), "20:00");
      ev.push([
        "BEGIN:VEVENT",
        `UID:fecha-${t.id}@mylifenb`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Europe/Madrid:${localStamp(s)}`,
        `DTEND;TZID=Europe/Madrid:${localStamp(new Date(s.getTime() + 60 * 60_000))}`,
        `SUMMARY:${esc(summary)}`,
        `URL:${o.appUrl}`,
        ...(t.eventType
          ? [...alarm(`-PT${differenceInMinutes(s, nightBefore)}M`, `Mañana a las ${t.time}: ${t.title}`), ...alarm("-PT1H", `En 1 hora: ${t.title}`)]
          : alarm("-PT30M", `En 30 minutos: ${t.title}`)),
        "END:VEVENT",
      ]);
    } else {
      ev.push([
        "BEGIN:VEVENT",
        `UID:fecha-${t.id}@mylifenb`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dateOnly(d)}`,
        `DTEND;VALUE=DATE:${dateOnly(addDays(d, 1))}`,
        `SUMMARY:${esc(summary)}`,
        `URL:${o.appUrl}`,
        ...(t.eventType
          ? [...alarm("-PT4H", `Mañana: ${t.title}`), ...alarm("PT8H", `Hoy: ${t.title}`)]
          : alarm("PT8H", `Hoy: ${t.title}`)),
        "END:VEVENT",
      ]);
    }
  }

  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//My Life NB//Avisos//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:My Life NB", "X-WR-TIMEZONE:Europe/Madrid",
    ...VTIMEZONE,
    ...ev.flat(),
    "END:VCALENDAR",
  ];
  return { ics: lines.map(fold).join("\r\n") + "\r\n", count: ev.length, until };
}

export function downloadIcs(ics: string, filename = "my-life-nb-avisos.ics") {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
