/* ============================================================
   AVISOS — los rezos, tu semana tipo y tus exámenes en el calendario
   del móvil (Google Calendar), que avisa aunque la app esté cerrada.
============================================================ */
import { useMemo, useState } from "react";
import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { Bell, Check, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { dayKey, useDia } from "@/features/dia/DiaContext";
import { CARD, PageShell } from "@/features/dia/components";
import { PRAYER_LABEL, PRAYER_ORDER, type PrayerKey } from "@/features/dia/prayerTimes";
import { niceTitle } from "@/features/dia/semanaTipo";
import { buildAvisos, downloadIcs } from "@/features/dia/avisos";

const SPANS = [
  { days: 30, label: "1 mes" },
  { days: 61, label: "2 meses" },
  { days: 92, label: "3 meses" },
];

export default function Avisos() {
  const dia = useDia();
  const { tasks } = useCerebro();
  const [prayers, setPrayers] = useState<PrayerKey[]>(PRAYER_ORDER);
  const [withFixed, setWithFixed] = useState(true);
  const [withDates, setWithDates] = useState(true);
  const [days, setDays] = useState(61);

  const keyDates = useMemo(
    () => tasks.filter((t) => t.kind === "event" && (t.eventType || t.time) && !t.done && t.date && new Date(t.date) >= startOfDay(new Date())),
    [tasks],
  );
  const today = startOfDay(new Date());
  const until = dia.avisosUntil ? parseISO(dia.avisosUntil) : null;
  const left = until ? differenceInCalendarDays(until, today) : null;

  const download = () => {
    const skipped: Record<string, string[]> = {};
    for (let i = 0; i < days; i++) {
      const d = addDays(today, i);
      const ids = dia.log(d).skipFixed;
      if (ids?.length) skipped[dayKey(d)] = ids;
    }
    const res = buildAvisos({
      from: new Date(),
      days,
      prayers,
      fixedBlocks: withFixed ? dia.fixedBlocks : [],
      skipped,
      keyDates: withDates ? keyDates : [],
      appUrl: `${window.location.origin}/ahora`,
    });
    downloadIcs(res.ics);
    dia.markAvisosExported(res.until);
    toast.success(`Archivo descargado: ${res.count} avisos`, { description: "Ahora impórtalo en Google Calendar (pasos de abajo)." });
  };

  const togglePrayer = (p: PrayerKey) =>
    setPrayers((list) => (list.includes(p) ? list.filter((x) => x !== p) : PRAYER_ORDER.filter((x) => x === p || list.includes(x))));

  return (
    <PageShell title="Avisos" subtitle="Tu móvil te avisará desde Google Calendar, aunque la app esté cerrada.">
      {until && left !== null && (
        <div className={cn(CARD, "mb-4 flex items-center gap-3", left <= 5 ? "border-amber-500/50" : "border-emerald-500/40")}>
          {left <= 5 ? <Bell className="h-5 w-5 shrink-0 text-amber-500" /> : <Check className="h-5 w-5 shrink-0 text-emerald-500" />}
          <p className="text-sm">
            {left < 0 ? "Tus avisos de rezos se acabaron el " : "Tus avisos de rezos llegan hasta el "}
            <strong>{format(until, "d 'de' MMMM", { locale: es })}</strong>.
            {left <= 5 && " Descarga uno nuevo e impórtalo otra vez."}
          </p>
        </div>
      )}

      {/* 1. Qué avisar */}
      <section className={cn(CARD, "mb-4 space-y-5")}>
        <h2 className="font-semibold">1. Elige qué quieres que te avise</h2>

        <div>
          <p className="mb-2 text-sm">Rezos <span className="text-muted-foreground">· a la hora</span></p>
          <div className="flex flex-wrap gap-2">
            {PRAYER_ORDER.map((p) => {
              const on = prayers.includes(p);
              return (
                <button key={p} type="button" onClick={() => togglePrayer(p)} aria-pressed={on}
                  className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition",
                    on ? "border-primary/50 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
                  {on && <Check className="h-3.5 w-3.5" />}{PRAYER_LABEL[p]}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="block text-sm">Tu semana tipo <span className="text-muted-foreground">· 15 min antes</span></span>
            <span className="block text-xs text-muted-foreground">{Array.from(new Set(dia.fixedBlocks.map((b) => niceTitle(b.title)))).join(", ") || "No tienes bloques fijos"}</span>
          </span>
          <Switch checked={withFixed} onCheckedChange={setWithFixed} />
        </label>

        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="block text-sm">Fechas importantes y citas <span className="text-muted-foreground">· la noche antes, o 30 min antes si es una cita</span></span>
            <span className="block text-xs text-muted-foreground">{keyDates.length ? `${keyDates.length} apuntadas de aquí en adelante` : "No hay ninguna apuntada"}</span>
          </span>
          <Switch checked={withDates} onCheckedChange={setWithDates} />
        </label>

        <div>
          <p className="mb-2 text-sm">Durante</p>
          <div className="inline-flex rounded-full border p-0.5">
            {SPANS.map((s) => (
              <button key={s.days} type="button" onClick={() => setDays(s.days)}
                className={cn("rounded-full px-4 py-1.5 text-sm transition", days === s.days ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                {s.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Los rezos cambian de hora cada día, por eso hay que renovarlo de vez en cuando. La app te avisará.</p>
        </div>

        <Button size="lg" className="w-full gap-2" disabled={prayers.length === 0 && !withFixed && !withDates} onClick={download}>
          <Download className="h-4 w-4" /> Descargar el archivo de avisos
        </Button>
      </section>

      {/* 2. Cómo ponerlo */}
      <section className={cn(CARD, "space-y-3")}>
        <h2 className="font-semibold">2. Ponlo en Google Calendar (desde el ordenador)</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>
            Abre <a href="https://calendar.google.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">calendar.google.com <ExternalLink className="h-3 w-3" /></a> con la misma cuenta de Google que tu móvil.
          </li>
          <li>La primera vez: a la izquierda, en <em>Otros calendarios</em>, pulsa <strong>+</strong> → <em>Crear calendario</em> y llámalo <strong>My Life NB</strong>.</li>
          <li>Ve a <em>Configuración</em> (la rueda) → <em>Importar y exportar</em>. Elige el archivo que has descargado, en <em>Añadir al calendario</em> pon <strong>My Life NB</strong> y pulsa <em>Importar</em>.</li>
          <li>En el móvil, abre Google Calendar y mira que <strong>My Life NB</strong> está marcado. Listo.</li>
        </ol>
        <p className="text-xs text-muted-foreground">
          Si importas otra vez, los rezos no se repiten. Si cambias tu semana tipo, lo más limpio es borrar el calendario My Life NB, crearlo de nuevo e importar.
        </p>
      </section>
    </PageShell>
  );
}
