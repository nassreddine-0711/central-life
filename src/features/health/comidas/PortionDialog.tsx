/* Al tocar un plato: eliges cuánto (½, 1, 1½, 2, 3) y se apunta. Aquí también se fija como habitual. */
import { Pencil, Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useHealth } from "../HealthContext";
import { PORTION_STEPS, fmtPortion, type Dish } from "./dishes";
import { useLogDish } from "./useLogDish";

export function DishThumb({ dish, size = "md" }: { dish: Pick<Dish, "icon" | "photo" | "name">; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-20 w-20 text-4xl rounded-2xl" : size === "sm" ? "h-9 w-9 text-lg rounded-lg" : "h-12 w-12 text-2xl rounded-xl";
  return dish.photo ? (
    <img src={dish.photo} alt={dish.name} className={cn(box, "shrink-0 object-cover")} />
  ) : (
    <span className={cn(box, "grid shrink-0 place-items-center bg-muted/60")} aria-hidden>{dish.icon}</span>
  );
}

export const macroLine = (d: Pick<Dish, "protein" | "carbs" | "fat">, n = 1) => {
  const r = (x: number) => Math.round(x * n * 10) / 10;
  return `Proteína ${r(d.protein)} g · Carbos ${r(d.carbs)} g · Grasa ${r(d.fat)} g`;
};

export function PortionDialog({ dish, onClose, onEdit }: { dish: Dish | null; onClose: () => void; onEdit: (d: Dish) => void }) {
  const { favorites, toggleFavorite } = useHealth();
  const log = useLogDish();
  const fav = dish ? favorites.includes(dish.key) : false;

  return (
    <Dialog open={!!dish} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        {dish && (
          <>
            <DialogHeader className="flex-row items-center gap-4 space-y-0 text-left">
              <DishThumb dish={dish} size="lg" />
              <div className="min-w-0">
                <DialogTitle className="text-lg leading-tight">{dish.name}</DialogTitle>
                <DialogDescription className="mt-1">
                  {dish.portion} = <span className="font-semibold text-foreground">{dish.kcal} kcal</span>
                </DialogDescription>
                <p className="mt-0.5 text-xs text-muted-foreground">{macroLine(dish)}</p>
              </div>
            </DialogHeader>

            <div>
              <p className="mb-2 text-sm font-medium">¿Cuánto has comido?</p>
              <div className="grid grid-cols-5 gap-2">
                {PORTION_STEPS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => { log(dish, n); onClose(); }}
                    className={cn(
                      "flex flex-col items-center rounded-xl border px-1 py-3 transition hover:border-primary hover:bg-primary/5",
                      n === 1 ? "border-primary/60 bg-primary/5" : "border-border",
                    )}
                  >
                    <span className="text-lg font-bold leading-none">{fmtPortion(n)}</span>
                    <span className="mt-1 text-[11px] tabular-nums text-muted-foreground">{Math.round(dish.kcal * n)} kcal</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">1 = {dish.portion}. Los valores son aproximados.</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              <Button
                variant={fav ? "secondary" : "outline"}
                size="sm"
                className="gap-1.5"
                onClick={() => toggleFavorite(dish.key)}
              >
                <Star className={cn("h-4 w-4", fav && "fill-amber-400 text-amber-400")} />
                {fav ? "Está en tus habituales" : "Añadir a habituales"}
              </Button>
              {dish.group !== "alimentos" && !dish.key.startsWith("ia:") && (
                <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => onEdit(dish)}>
                  <Pencil className="h-3.5 w-3.5" /> {dish.customId ? "Editar" : "Editar / poner foto"}
                </Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
