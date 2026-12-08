/* Utilidades compartidas del Planificador. */
import { differenceInCalendarDays, isSameDay } from "date-fns";
import type { Category, Project, ProjectCategory, Task } from "@/features/cerebro/types";

export const DEFAULT_GROUP_COLOR = "#64748b";

/** Color de un proyecto: el suyo, el de su categoría o un gris neutro. */
export function projectColor(p: Project | undefined, cats: ProjectCategory[]): string {
  if (!p) return DEFAULT_GROUP_COLOR;
  if (p.color) return p.color;
  const c = cats.find((x) => x.id === p.categoryId);
  return c?.color ?? DEFAULT_GROUP_COLOR;
}

/** ¿Es una categoría de universidad? (por su nombre) */
export const isUniCategory = (c: ProjectCategory | undefined) => !!c && /uni|asignatura|estudi/i.test(c.name);

/** Categoría de tarea que corresponde a un proyecto (para que se vea bien en el resto de la web). */
export function taskCategoryFor(p: Project | undefined, cats: ProjectCategory[]): Category {
  if (!p) return "Otros";
  return isUniCategory(cats.find((c) => c.id === p.categoryId)) ? "Universidad" : "Trabajo";
}

/** Fechas clave (examen, entrega, presentación) de un día. */
export const keyDatesOn = (tasks: Task[], d: Date) =>
  tasks.filter((t) => t.kind === "event" && t.eventType && t.date && isSameDay(new Date(t.date), d));

/** "hoy", "mañana" o "en N días". */
export function daysLeftLabel(date: Date, now: Date): string {
  const n = differenceInCalendarDays(date, now);
  if (n <= 0) return "hoy";
  if (n === 1) return "mañana";
  return `en ${n} días`;
}

/** Proyectos que tiene sentido elegir para planificar: los no terminados ni archivados, uni primero. */
export function plannableProjects(projects: Project[], cats: ProjectCategory[]): Project[] {
  return projects
    .filter((p) => !p.archived && p.status !== "done")
    .sort((a, b) => {
      const ua = isUniCategory(cats.find((c) => c.id === a.categoryId)) ? 0 : 1;
      const ub = isUniCategory(cats.find((c) => c.id === b.categoryId)) ? 0 : 1;
      return ua - ub || a.title.localeCompare(b.title);
    });
}
