/* ============================================================
   BANDEJA — lo de estos días, sin fecha. Lo pasas a Hoy, lo dejas
   aquí o lo mandas al Inbox general. Lo que lleva 7 días sin tocarse
   pasa solo al Inbox general, para la revisión del domingo.
============================================================ */
import { useState } from "react";
import { Link } from "react-router-dom";
import { addDays } from "date-fns";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";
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
import { bandejaDaysLeft, inboxBucket, isInboxTask, newestFirst } from "@/features/dia/inbox";
import { useInboxActions } from "@/features/dia/review";

export default function Bandeja() {
  const now = useNow();
  const { tasks, addTask, updateTask, openTaskDialog } = useCerebro();
  const actions = useInboxActions();
  const [text, setText] = useState("");

  const part = currentPart(now, getPrayerTimes(now));
  // Solo se ofrecen los tramos que aún no han pasado.
  const parts = part ? DAY_PART_ORDER.slice(DAY_PART_ORDER.indexOf(part)) : DAY_PART_ORDER;
  const inbox = tasks.filter(isInboxTask);
  const bandeja = inbox.filter((t) => inboxBucket(t, now) === "bandeja").sort(newestFirst);
  const generalCount = inbox.length - bandeja.length;

  const capture = () => {
    const title = text.trim();
    if (!title) return;
    addTask({ title, inbox: true, inboxKind: "bandeja", inboxAt: new Date().toISOString() });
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
  const toGeneral = (t: Task) => {
    actions.toGeneral(t);
    toast("Pasada al Inbox general");
  };

  return (
    <PageShell title="Bandeja" subtitle="Lo de estos días. Suéltalo aquí y ya lo ordenarás.">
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

      {bandeja.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Bandeja vacía. Cabeza despejada.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted-foreground">Pasa a Hoy solo lo que de verdad vas a hacer hoy.</p>
          <ul className="space-y-2">
            {bandeja.map((t) => {
              const left = bandejaDaysLeft(t, now);
              return (
                <li key={t.id} className={cn(CARD, "flex items-center gap-1.5 p-2 pl-3")}>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm">{t.title}</p>
                    {left <= 3 && (
                      <p className="text-[11px] text-muted-foreground">
                        {left <= 1 ? "Mañana pasa al Inbox general" : `En ${left} días pasa al Inbox general`}
                      </p>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="outline" className="shrink-0">Mover</Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>¿Cuándo?</DropdownMenuLabel>
                      {parts.map((p) => (
                        <DropdownMenuItem key={p} onClick={() => toToday(t, p)}>
                          Hoy · {DAY_PART_LABEL[p]}{p === part ? " (ahora)" : ""}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuItem onClick={() => toTomorrow(t)}>Día siguiente</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => toGeneral(t)}>Al Inbox general</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground" title="Editar" onClick={() => openTaskDialog({ editId: t.id })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive" title="Borrar" onClick={() => actions.remove(t)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Link to="/inbox" className={cn(CARD, "mt-6 flex items-center justify-between gap-3 transition-colors hover:border-primary/40")}>
        <span>
          <span className="block text-sm font-semibold">Inbox general</span>
          <span className="block text-xs text-muted-foreground">
            {generalCount === 1 ? "1 cosa" : `${generalCount} cosas`} para la revisión del domingo
          </span>
        </span>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
      </Link>
    </PageShell>
  );
}
