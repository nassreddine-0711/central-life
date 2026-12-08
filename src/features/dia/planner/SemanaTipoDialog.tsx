/* Editar la semana tipo: una lista sencilla de cosas fijas (sin cuadrícula). */
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useHealth } from "@/features/health/HealthContext";
import { useDia } from "../DiaContext";
import { kcalFor, WEEKDAY_SHORT, type FixedBlock } from "../semanaTipo";

const uid = () => `fx-${Math.random().toString(36).slice(2, 9)}`;

export function SemanaTipoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { fixedBlocks, setFixedBlocks } = useDia();
  const { weights } = useHealth();
  const weightKg = weights.length ? weights[weights.length - 1].weight : undefined;

  const patch = (id: string, p: Partial<FixedBlock>) =>
    setFixedBlocks(fixedBlocks.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const toggleDay = (b: FixedBlock, d: number) =>
    patch(b.id, { days: b.days.includes(d) ? b.days.filter((x) => x !== d) : [...b.days, d].sort() });
  const add = () => setFixedBlocks([...fixedBlocks, { id: uid(), title: "", days: [], start: "09:00", end: "10:00" }]);
  const remove = (id: string) => setFixedBlocks(fixedBlocks.filter((b) => b.id !== id));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>Semana tipo</DialogTitle></DialogHeader>
        <p className="-mt-2 text-sm text-muted-foreground">
          Lo que se repite cada semana. Sale solo en Hoy y en el Planificador. Si un día no toca, quítalo desde allí con la ×.
          Al marcarlo como hecho se apunta en Salud con sus calorías (0 = no se apunta).
        </p>
        <div className="space-y-3">
          {fixedBlocks.map((b) => (
            <div key={b.id} className="space-y-2 rounded-xl border border-border/60 p-3">
              <div className="flex items-center gap-2">
                <Input
                  value={b.title}
                  onChange={(e) => patch(b.id, { title: e.target.value.toUpperCase() })}
                  placeholder="GYM, PISCINA…"
                  className="h-9 font-semibold"
                />
                <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => remove(b.id)} title="Quitar">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {WEEKDAY_SHORT.map((l, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleDay(b, i)}
                    className={cn(
                      "h-8 w-8 rounded-full border text-xs font-semibold transition-colors",
                      b.days.includes(i) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-primary/50",
                    )}
                  >
                    {l}
                  </button>
                ))}
                <div className="ml-auto flex items-center gap-1">
                  <Input type="time" value={b.start} onChange={(e) => patch(b.id, { start: e.target.value })} className="h-8 w-[92px] text-xs" />
                  <span className="text-muted-foreground">–</span>
                  <Input type="time" value={b.end} onChange={(e) => patch(b.id, { end: e.target.value })} className="h-8 w-[92px] text-xs" />
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>Calorías al hacerlo</span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={b.kcal ?? ""}
                  placeholder={String(kcalFor(b, weightKg))}
                  onChange={(e) => patch(b.id, { kcal: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })}
                  className="h-8 w-[90px] text-xs"
                />
                <span>kcal</span>
              </div>
            </div>
          ))}
          <Button variant="outline" className="w-full border-dashed" onClick={add}>
            <Plus className="h-4 w-4" /> Añadir algo fijo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
