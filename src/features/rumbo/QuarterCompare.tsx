/* "Tú hace unos meses": tu foto guardada más cercana a hace 3 meses, comparada con hoy. */
import { Link } from "react-router-dom";
import { differenceInCalendarDays, format } from "date-fns";
import { es } from "date-fns/locale";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CARD } from "@/features/dia/components";
import { useSnapshots } from "@/features/versions/SnapshotsContext";
import type { Snapshot } from "@/features/versions/snapshots";

interface Row { label: string; get: (s: Snapshot) => number | undefined; unit?: string; decimals?: number }

const ROWS: Row[] = [
  { label: "Peso", get: (s) => s.health.lastWeight, unit: " kg", decimals: 1 },
  { label: "Días entrenados (últimos 6 meses)", get: (s) => s.health.trainedPct, unit: "%" },
  { label: "Libros leídos", get: (s) => s.knowledge.booksRead },
  { label: "Países visitados", get: (s) => s.travel.visitedCount },
  { label: "Ahorro", get: (s) => s.finance.totalSaved, unit: " €" },
  { label: "Proyectos terminados", get: (s) => s.legacy.completed.length },
];

const fmt = (v: number | undefined, r: Row) =>
  v === undefined || v === null ? "—" : `${v.toLocaleString("es-ES", { maximumFractionDigits: r.decimals ?? 0 })}${r.unit ?? ""}`;

export function QuarterCompare() {
  const { snapshots, live } = useSnapshots();
  const now = new Date();
  const sorted = [...snapshots].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  // La más reciente que tenga al menos 60 días; si no hay, la más antigua.
  const old = [...sorted].reverse().find((s) => differenceInCalendarDays(now, new Date(s.createdAt)) >= 60) ?? sorted[0];

  if (!old) {
    return (
      <p className="text-sm text-muted-foreground">
        Cada 3 meses se guarda sola una foto de cómo estás. Cuando haya una, aquí verás tu yo de antes al lado del de hoy.
      </p>
    );
  }

  const today = live();
  const days = differenceInCalendarDays(now, new Date(old.createdAt));

  return (
    <div className={cn(CARD, "space-y-3")}>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-2 text-sm">
        <span className="text-xs text-muted-foreground" />
        <span className="text-right text-xs text-muted-foreground">
          {format(new Date(old.createdAt), "MMM yyyy", { locale: es })}
        </span>
        <span className="text-right text-xs font-semibold">Hoy</span>
        {ROWS.map((r) => {
          const a = r.get(old);
          const b = r.get(today);
          return (
            <div key={r.label} className="contents">
              <span className="text-muted-foreground">{r.label}</span>
              <span className="text-right tabular-nums text-muted-foreground">{fmt(a, r)}</span>
              <span className={cn("text-right font-semibold tabular-nums", a !== undefined && b !== undefined && b !== a && "text-primary")}>
                {fmt(b, r)}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {days > 0 ? `Comparado con tu foto de hace ${days} días.` : "Tu primera foto es de hoy: la comparación irá cobrando sentido."}
      </p>
      <Link to="/objetivos" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
        Ver tu evolución completa <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
