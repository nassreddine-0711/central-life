/* Añadir cosas a un tramo del Planificador: eliges asignatura/proyecto (opcional)
   y escribes una cosa por línea, como en tu Google Doc. */
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { DAY_PART_LABEL, type DayPart } from "@/features/cerebro/types";
import { dayAnchorISO } from "../dayParts";
import { plannableProjects, taskCategoryFor } from "./plannerUtils";

const NONE = "__none";

export function AddBlockDialog({ target, onClose }: { target: { date: Date; part: DayPart } | null; onClose: () => void }) {
  const { projects, projectCategories, addTask } = useCerebro();
  const [projectId, setProjectId] = useState<string>(NONE);
  const [lines, setLines] = useState("");

  useEffect(() => {
    if (target) setLines("");
  }, [target]);

  const options = plannableProjects(projects, projectCategories);
  const items = lines.split("\n").map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);

  const submit = () => {
    if (!target || items.length === 0) return;
    const project = projectId === NONE ? undefined : projects.find((p) => p.id === projectId);
    // Fechas de creación seguidas para que salgan en el mismo orden en que se escribieron.
    const base = Date.now();
    items.forEach((title, i) => {
      addTask({
        createdAt: new Date(base + i).toISOString(),
        title,
        date: dayAnchorISO(target.date),
        dayPart: target.part,
        inbox: false,
        projectId: project?.id,
        category: taskCategoryFor(project, projectCategories),
        priority: "med",
      });
    });
    onClose();
  };

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {target ? `${format(target.date, "EEEE d", { locale: es })} · ${DAY_PART_LABEL[target.part]}` : ""}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Asignatura o proyecto (opcional)</label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Ninguno (cosa suelta)</SelectItem>
                {options.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Qué vas a hacer (una cosa por línea)</label>
            <Textarea
              autoFocus
              value={lines}
              onChange={(e) => setLines(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(); }}
              placeholder={"Estudiar temario\nHacer la práctica 1"}
              rows={4}
            />
          </div>
          <Button className="w-full" disabled={items.length === 0} onClick={submit}>
            {items.length > 1 ? `Añadir ${items.length} cosas` : "Añadir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
