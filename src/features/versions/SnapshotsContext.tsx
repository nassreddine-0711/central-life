/* ============================================================
   "Versiones de ti": fotos de cómo estás (salud, libros, viajes,
   ahorro, proyectos terminados) para compararte con tu yo de antes.
   - Se guardan en la nube (módulo "versions_snapshots"); antes solo
     vivían en este navegador.
   - Se leen de los datos en vivo de cada módulo.
   - Se hace una sola cada 3 meses (si la última tiene más de 90 días).
============================================================ */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useSupabaseSync } from "@/hooks/useSupabaseSync";
import { useHealth } from "@/features/health/HealthContext";
import { useTravel } from "@/features/travel/TravelContext";
import { useKnowledge } from "@/features/knowledge/KnowledgeContext";
import { useFinance } from "@/features/finance/FinanceContext";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { createSnapshot, loadSnapshots, saveSnapshots, type Snapshot, type SnapshotSources } from "./snapshots";

const MODULE = "versions_snapshots";
const AUTO_EVERY_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

interface SnapshotsCtx {
  snapshots: Snapshot[];
  /** Hace una foto ahora con los datos en vivo y la guarda. */
  capture: (label: string) => Snapshot;
  remove: (id: string) => void;
  /** Foto de este momento sin guardarla (para comparar con el pasado). */
  live: () => Snapshot;
}

const Ctx = createContext<SnapshotsCtx | null>(null);

export function useSnapshots() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSnapshots must be used within SnapshotsProvider");
  return c;
}

export function SnapshotsProvider({ children }: { children: ReactNode }) {
  const health = useHealth();
  const travel = useTravel();
  const knowledge = useKnowledge();
  const finance = useFinance();
  const { projects, tasks } = useCerebro();

  const [snapshots, setSnapshots] = useState<Snapshot[]>(loadSnapshots);
  useEffect(() => { saveSnapshots(snapshots); }, [snapshots]);
  const setCb = useCallback((v: Snapshot[]) => setSnapshots(Array.isArray(v) ? v : []), []);
  const { ready } = useSupabaseSync<Snapshot[]>(MODULE, snapshots, setCb);

  const sources = useCallback((): SnapshotSources => ({
    health: { records: health.records, glassMl: health.glassMl, weights: health.weights },
    travel: { entries: travel.entries },
    knowledge: { books: knowledge.books, languages: knowledge.languages, milestones: knowledge.milestones },
    finance: { categories: finance.categories, balances: finance.balances, transactions: finance.transactions },
    legacy: projects.filter((p) => p.status === "done").map((p) => ({ id: p.id, title: p.title, level: "proyecto" })),
  }), [health, travel, knowledge, finance, projects]);

  const capture = useCallback((label: string) => {
    const snap = createSnapshot(label, sources());
    setSnapshots((prev) => [...prev, snap]);
    return snap;
  }, [sources]);
  const remove = useCallback((id: string) => setSnapshots((prev) => prev.filter((s) => s.id !== id)), []);
  const live = useCallback(() => createSnapshot("Hoy", sources()), [sources]);

  // Foto automática cada 3 meses. Se espera un poco tras abrir la app para que todos los
  // módulos hayan cargado de la nube, y no se hace si no hay datos (p. ej. sin conexión).
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  const hasDataRef = useRef(false);
  hasDataRef.current = tasks.length > 0 || Object.keys(health.records).length > 0;
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      if (!navigator.onLine || !hasDataRef.current) return;
      setSnapshots((prev) => {
        const last = prev.reduce<string>((m, s) => (s.createdAt > m ? s.createdAt : m), "");
        if (last && Date.now() - new Date(last).getTime() < AUTO_EVERY_DAYS * DAY_MS) return prev;
        const label = `Automática · ${format(new Date(), "MMMM yyyy", { locale: es })}`;
        return [...prev, createSnapshot(label, sourcesRef.current())];
      });
    }, 20_000);
    return () => window.clearTimeout(t);
  }, [ready]);

  const value = useMemo<SnapshotsCtx>(() => ({ snapshots, capture, remove, live }), [snapshots, capture, remove, live]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
