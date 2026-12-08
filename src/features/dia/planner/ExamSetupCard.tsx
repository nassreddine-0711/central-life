/* Tarjeta de una sola vez: crea tus asignaturas de 3º como proyectos, con sus fechas
   clave de diciembre y enero (calendario oficial de la EPS Igualada, 11–22 ene 2027).
   No crea nada hasta que pulsas el botón, y no duplica lo que ya exista. */
import { useState } from "react";
import { format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { EVENT_TYPE_LABEL, type EventType } from "@/features/cerebro/types";
import { CARD, KEY_DATE_STYLE } from "../components";
import { dayAnchorISO, partAt } from "../dayParts";
import { atTime } from "../semanaTipo";
import { isUniCategory } from "./plannerUtils";

interface KeyDate { day: string; type: EventType; title: string; time?: string }
interface Subject { title: string; full: string; examDay: string; keyDates: KeyDate[] }

const SUBJECTS: Subject[] = [
  {
    title: "ENGINYERIA", full: "Enginyeria del Programari", examDay: "2027-01-18",
    keyDates: [
      { day: "2026-12-15", type: "entrega", title: "Entrega tarea ENGINYERIA" },
      { day: "2027-01-18", type: "examen", title: "Examen ENGINYERIA · A12", time: "12:00" },
    ],
  },
  {
    title: "ASPECTES", full: "Aspectes Legals, Socials i Professionals", examDay: "2027-01-14",
    keyDates: [
      { day: "2026-12-17", type: "entrega", title: "Entrega actividad ASPECTES" },
      { day: "2027-01-14", type: "presentacion", title: "Presentación ASPECTES (por confirmar) · A12", time: "12:00" },
    ],
  },
  {
    title: "SISTEMAS", full: "Sistemes Concurrents i Paral·lels", examDay: "2027-01-22",
    keyDates: [
      { day: "2026-12-20", type: "entrega", title: "Práctica 1 SISTEMAS" },
      { day: "2026-12-21", type: "entrega", title: "Práctica 2 SISTEMAS" },
      { day: "2027-01-22", type: "examen", title: "Examen SISTEMAS · A12", time: "12:00" },
    ],
  },
  {
    title: "ADMIN", full: "Administració i Manteniment de Sistemes i Aplicacions", examDay: "2027-01-12",
    keyDates: [
      { day: "2026-12-23", type: "examen", title: "Examen práctico ADMIN" },
      { day: "2027-01-12", type: "examen", title: "Examen ADMIN · A12", time: "12:00" },
    ],
  },
  {
    title: "IA", full: "Intel·ligència Artificial", examDay: "2027-01-20",
    keyDates: [
      { day: "2027-01-20", type: "examen", title: "Examen IA · A12", time: "12:00" },
    ],
  },
];

const DISMISS_KEY = "planner.examSetup.v1.done";
const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

export function ExamSetupCard() {
  const { projects, projectCategories, tasks, addProject, addProjectCategory, addTask } = useCerebro();
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === "1"; } catch { return false; }
  });

  const findProject = (title: string) => projects.find((p) => p.title.trim().toUpperCase() === title);
  const missing = SUBJECTS.filter((s) => !findProject(s.title));
  if (hidden || missing.length === 0) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* no pasa nada */ }
    setHidden(true);
  };

  const create = () => {
    const uniCat = projectCategories.find(isUniCategory) ?? addProjectCategory("Universidad", "#3b82f6");
    let nDates = 0;
    SUBJECTS.forEach((s) => {
      const existing = findProject(s.title);
      const project = existing ?? addProject({
        title: s.title,
        description: s.full,
        status: "doing",
        categoryId: uniCat.id,
        dueDate: parseDay(s.examDay).toISOString(),
      });
      s.keyDates.forEach((k) => {
        const when = parseDay(k.day);
        const name = k.title + (k.time ? ` · ${k.time}` : "");
        const already = tasks.some((t) => t.kind === "event" && t.title === name && t.date && isSameDay(new Date(t.date), when));
        if (already) return;
        addTask({
          kind: "event",
          eventType: k.type,
          title: name,
          date: dayAnchorISO(when),
          dayPart: k.time ? partAt(atTime(when, k.time)) : "morning",
          inbox: false,
          priority: "high",
          category: "Universidad",
          projectId: project.id,
        });
        nDates += 1;
      });
    });
    toast.success(`Listo: ${SUBJECTS.length} asignaturas y ${nDates} fechas clave`);
    dismiss();
  };

  return (
    <div className={cn(CARD, "mb-6 border-primary/30")}>
      <div className="mb-3 flex items-center gap-2">
        <GraduationCap className="h-5 w-5 text-primary" />
        <p className="font-semibold">Preparar tus exámenes de enero</p>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        Creo tus 5 asignaturas como proyectos y pongo sus fechas clave en el Planificador. Puedes cambiarlo todo después.
      </p>
      <ul className="mb-4 space-y-2">
        {SUBJECTS.map((s) => (
          <li key={s.title} className="text-sm">
            <span className="font-semibold">{s.title}</span>
            <span className="text-muted-foreground"> · {s.full}</span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {s.keyDates.map((k) => (
                <span key={k.day + k.title} className={cn("rounded-full border px-2 py-0.5 text-[11px]", KEY_DATE_STYLE[k.type])}>
                  {EVENT_TYPE_LABEL[k.type]} · {format(parseDay(k.day), "d MMM", { locale: es })}{k.time ? ` · ${k.time}` : ""}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={create}>Crear asignaturas y fechas</Button>
        <Button variant="ghost" onClick={dismiss}>Ahora no</Button>
      </div>
    </div>
  );
}
