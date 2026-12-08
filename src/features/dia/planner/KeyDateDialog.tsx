/* Añadir una fecha clave: examen, entrega o presentación. Colorea el día en el Planificador. */
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { EVENT_TYPE_LABEL, type EventType } from "@/features/cerebro/types";
import { dayAnchorISO, partAt } from "../dayParts";
import { atTime } from "../semanaTipo";
import { plannableProjects, taskCategoryFor } from "./plannerUtils";

const NONE = "__none";

export function KeyDateDialog({ open, date, onClose }: { open: boolean; date?: Date; onClose: () => void }) {
  const { projects, projectCategories, addTask, updateProject } = useCerebro();
  const [type, setType] = useState<EventType>("examen");
  const [projectId, setProjectId] = useState<string>(NONE);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");

  useEffect(() => {
    if (open) {
      setDay(format(date ?? new Date(), "yyyy-MM-dd"));
      setTitle("");
      setTime("");
    }
  }, [open, date]);

  const project = projectId === NONE ? undefined : projects.find((p) => p.id === projectId);
  const autoTitle = `${EVENT_TYPE_LABEL[type]}${project ? ` ${project.title}` : ""}`;

  const submit = () => {
    if (!day) return;
    const [y, m, d] = day.split("-").map(Number);
    const when = new Date(y, m - 1, d, 12);
    const name = (title.trim() || autoTitle) + (time ? ` · ${time}` : "");
    addTask({
      kind: "event",
      eventType: type,
      title: name,
      date: dayAnchorISO(when),
      dayPart: time ? partAt(atTime(when, time)) : "morning",
      inbox: false,
      priority: "high",
      projectId: project?.id,
      category: taskCategoryFor(project, projectCategories),
    });
    // El examen marca la fecha final de la asignatura (para su cuenta atrás).
    if (type === "examen" && project && (!project.dueDate || new Date(project.dueDate) < when)) {
      updateProject(project.id, { dueDate: when.toISOString() });
    }
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nueva fecha clave</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((k) => (
              <Button key={k} type="button" variant={type === k ? "default" : "outline"} size="sm" onClick={() => setType(k)}>
                {EVENT_TYPE_LABEL[k]}
              </Button>
            ))}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Asignatura o proyecto (opcional)</label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Ninguno</SelectItem>
                {plannableProjects(projects, projectCategories).map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Nombre</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={autoTitle} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Día</label>
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Hora (opcional)</label>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          <Button className="w-full" disabled={!day} onClick={submit}>Guardar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
