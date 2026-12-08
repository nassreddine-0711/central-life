/* ============================================================
   BANDEJA — sueltas aquí todo lo que se te pase por la cabeza, sin
   ordenar. Luego eliges qué pasa a Hoy (y a qué tramo).
============================================================ */
import { useState } from "react";
import { addDays } from "date-fns";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { DAY_PART_LABEL, DAY_PART_ORDER, type DayPart, type Task } from "@/features/cerebro/types";
import { useNow } from "@/features/dia/DiaContext";
import { getPrayerTimes } from "@/features/dia/prayerTimes";
import { currentPart, dayAnchorISO } from "@/features/dia/dayParts";
import { CARD, PageShell } from "@/features/dia/components";

export default function Bandeja() {
  const now = useNow();
  const { tasks, addTask, updateTask, delTask, openTaskDialog } = useCerebro();
  const [text, setText] = useState("");

  const part = currentPart(now, getPrayerTimes(now));
  // Solo se ofrecen los tramos que aún no han pasado.
  const parts = part ? DAY_PART_ORDER.slice(DAY_PART_ORDER.indexOf(part)) : DAY_PART_ORDER;
  const inbox = tasks
    .filter((t) => t.inbox && !t.done)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  const capture = () => {
    const title = text.trim();
    if (!title) return;
    addTask({ title, inbox: true });
    setText("");
  };
  const toToday = (t: Task, p: DayPart) => {
    updateTask(t.id, { inbox: false, date: dayAnchorISO(now), dayPart: p });
    toast(`Pasada a Hoy · ${DAY_PART_LABEL[p].toLowerCase()}`);
  };
  const toTomorrow = (t: Task) => {
    updateTask(t.id, { inbox: false, date: dayAnchorISO(addDays(now, 1)), dayPart: "morning" });
    toast("Pasada al día siguiente");
  };

  return (
    <PageShell title="Bandeja" subtitle="Suelta aquí lo que se te pase por la cabeza. Ya lo ordenarás.">
      <div className={cn(CARD, "mb-5 flex gap-2 p-2")}>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && capture()}
          placeholder="¿Qué tienes en la cabeza?"
          className="h-11 border-0 bg-transparent text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <Button onClick={capture} disabled={!text.trim()} className="h-11 shrink-0">Añadir</Button>
      </div>

      {inbox.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Bandeja vacía. Cabeza despejada.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted-foreground">Pasa a Hoy solo lo que de verdad vas a hacer hoy.</p>
          <ul className="space-y-2">
            {inbox.map((t) => (
              <li key={t.id} className={cn(CARD, "flex items-center gap-1.5 p-2 pl-3")}>
                <span className="min-w-0 flex-1 break-words text-sm">{t.title}</span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="shrink-0">A Hoy</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>¿Cuándo?</DropdownMenuLabel>
                    {parts.map((p) => (
                      <DropdownMenuItem key={p} onClick={() => toToday(t, p)}>
                        Hoy · {DAY_PART_LABEL[p]}{p === part ? " (ahora)" : ""}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => toTomorrow(t)}>Día siguiente</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0 text-muted-foreground"
                  title="Editar"
                  onClick={() => openTaskDialog({ editId: t.id })}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                  title="Borrar"
                  onClick={() => delTask(t.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </PageShell>
  );
}
