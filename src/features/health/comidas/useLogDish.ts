import { useCallback } from "react";
import { toast } from "sonner";
import { useHealth } from "../HealthContext";
import { entriesFor, fmtPortion, type Dish } from "./dishes";

/** Apunta un plato en el día que estás viendo en Salud, con un aviso para deshacer. */
export function useLogDish() {
  const { addFood, removeFoodsOn, selectedDate } = useHealth();
  return useCallback(
    (d: Dish, n = 1) => {
      const date = selectedDate;
      const ids = entriesFor(d, n).flatMap(({ entry, count }) => addFood(entry, count));
      const kcal = Math.round(d.kcal * n);
      toast.success(`${d.icon} ${n === 1 ? "" : `${fmtPortion(n)} × `}${d.name} · ${kcal} kcal`, {
        action: { label: "Deshacer", onClick: () => removeFoodsOn(date, ids) },
      });
    },
    [addFood, removeFoodsOn, selectedDate],
  );
}
