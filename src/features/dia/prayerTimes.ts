/* ============================================================
   Horarios de los 5 rezos, calculados en el propio navegador (sin
   depender de ningún servicio externo). Algoritmo astronómico estándar
   (el mismo que usan PrayTimes.org y la mayoría de apps), con el método
   de la Liga Mundial Musulmana (Fajr 18°, Isha 17°) y Asr estándar.

   Se calcula todo en hora UTC y se devuelven objetos Date: el navegador
   los muestra luego en la hora local (Barcelona, con su horario de
   verano/invierno), sin tener que saber nada de zonas horarias aquí.
============================================================ */

export type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export const PRAYER_ORDER: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

export const PRAYER_LABEL: Record<PrayerKey, string> = {
  fajr: "Fajr",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

export interface PrayerTimes {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

/** Barcelona. Si algún día cambia de ciudad, basta con cambiar esto. */
export const LOCATION = { name: "Barcelona", lat: 41.3874, lng: 2.1686 };

const METHOD = { fajrAngle: 18, ishaAngle: 17, asrFactor: 1 };
const RISE_SET_ANGLE = 0.833;

/* ---------- trigonometría en grados ---------- */
const dtr = (d: number) => (d * Math.PI) / 180;
const rtd = (r: number) => (r * 180) / Math.PI;
const dsin = (d: number) => Math.sin(dtr(d));
const dcos = (d: number) => Math.cos(dtr(d));
const dtan = (d: number) => Math.tan(dtr(d));
const darcsin = (x: number) => rtd(Math.asin(x));
const darccos = (x: number) => rtd(Math.acos(Math.max(-1, Math.min(1, x))));
const darctan2 = (y: number, x: number) => rtd(Math.atan2(y, x));
const darccot = (x: number) => rtd(Math.atan(1 / x));
const fix = (a: number, b: number) => {
  const r = a - b * Math.floor(a / b);
  return r < 0 ? r + b : r;
};
const fixAngle = (a: number) => fix(a, 360);
const fixHour = (a: number) => fix(a, 24);

function julian(year: number, month: number, day: number): number {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { declination: number; equation: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  const equation = q / 15 - fixHour(RA);
  const declination = darcsin(dsin(e) * dsin(L));
  return { declination, equation };
}

/** Calcula los rezos de un día concreto (se usa año/mes/día de la fecha dada, en hora local). */
export function getPrayerTimes(date: Date, loc = LOCATION): PrayerTimes {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const jDate = julian(y, m, d) - loc.lng / (15 * 24);

  const midDay = (t: number) => fixHour(12 - sunPosition(jDate + t).equation);
  const sunAngleTime = (angle: number, t: number, ccw: boolean) => {
    const decl = sunPosition(jDate + t).declination;
    const noon = midDay(t);
    const h = darccos((-dsin(angle) - dsin(decl) * dsin(loc.lat)) / (dcos(decl) * dcos(loc.lat))) / 15;
    return noon + (ccw ? -h : h);
  };
  const asrTime = (factor: number, t: number) => {
    const decl = sunPosition(jDate + t).declination;
    const angle = -darccot(factor + dtan(Math.abs(loc.lat - decl)));
    return sunAngleTime(angle, t, false);
  };

  // Estimación inicial (en horas) y una pasada de refinado, como hace PrayTimes.
  const guess = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
  const p = (h: number) => h / 24;
  const raw = {
    fajr: sunAngleTime(METHOD.fajrAngle, p(guess.fajr), true),
    sunrise: sunAngleTime(RISE_SET_ANGLE, p(guess.sunrise), true),
    dhuhr: midDay(p(guess.dhuhr)),
    asr: asrTime(METHOD.asrFactor, p(guess.asr)),
    sunset: sunAngleTime(RISE_SET_ANGLE, p(guess.sunset), false),
    isha: sunAngleTime(METHOD.ishaAngle, p(guess.isha), false),
  };

  // De hora solar a hora UTC.
  const toUtc = (h: number) => h - loc.lng / 15;
  const base = Date.UTC(y, m - 1, d, 0, 0, 0);
  const toDate = (h: number) => {
    const ms = base + toUtc(h) * 3600_000;
    // Redondeo al minuto más cercano.
    return new Date(Math.round(ms / 60_000) * 60_000);
  };

  return {
    fajr: toDate(raw.fajr),
    sunrise: toDate(raw.sunrise),
    // Margen de 1 minuto tras el cénit, como hacen la mayoría de calendarios.
    dhuhr: toDate(raw.dhuhr + 1 / 60),
    asr: toDate(raw.asr),
    maghrib: toDate(raw.sunset),
    isha: toDate(raw.isha),
  };
}

export const formatTime = (d: Date) =>
  d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** "en 1 h 20 min" / "en 5 min" */
export function formatIn(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `en ${m} min`;
  if (m === 0) return `en ${h} h`;
  return `en ${h} h ${m} min`;
}
