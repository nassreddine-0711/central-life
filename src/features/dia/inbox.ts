/* ============================================================
   Dos bandejas de entrada, con una sola lista de tareas:
   - Bandeja: lo de estos días. Lo que lleva 7 días sin tocarse pasa
     solo al Inbox general (no se mueve nada: se calcula por la fecha).
   - Inbox general: se vacía en la revisión semanal del domingo.
============================================================ */
import type { Task } from "@/features/cerebro/types";

export const BANDEJA_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const since = (t: Task) => {
  const ms = new Date(t.inboxAt ?? t.createdAt).getTime();
  return Number.isFinite(ms) ? ms : 0;
};

export const isInboxTask = (t: Task) => !!t.inbox && !t.done;

export function inboxBucket(t: Task, now: Date): "bandeja" | "general" {
  if (t.inboxKind === "general") return "general";
  return now.getTime() - since(t) < BANDEJA_DAYS * DAY_MS ? "bandeja" : "general";
}

/** Días que le quedan en la Bandeja antes de pasar al Inbox general. */
export function bandejaDaysLeft(t: Task, now: Date): number {
  return Math.max(0, Math.ceil((BANDEJA_DAYS * DAY_MS - (now.getTime() - since(t))) / DAY_MS));
}

export const newestFirst = (a: Task, b: Task) => (b.inboxAt ?? b.createdAt ?? "").localeCompare(a.inboxAt ?? a.createdAt ?? "");
