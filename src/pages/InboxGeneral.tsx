/* ============================================================
   INBOX GENERAL — lo que no es de estos días. Se vacía en la
   revisión semanal del domingo, cosa a cosa.
============================================================ */
import { Link } from "react-router-dom";
import { formatDistanceToNowStrict } from "date-fns";
import { es } from "date-fns/locale";
import { ClipboardCheck, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { useDia, useNow } from "@/features/dia/DiaContext";
import { CARD, PageShell } from "@/features/dia/components";
import { inboxBucket, isInboxTask, newestFirst } from "@/features/dia/inbox";
import { useInboxActions } from "@/features/dia/review";

export default function InboxGeneral() {
  const now = useNow(60_000);
  const { tasks, openTaskDialog } = useCerebro();
  const dia = useDia();
  const actions = useInboxActions();
  const items = tasks.filter((t) => isInboxTask(t) && inboxBucket(t, now) === "general").sort(newestFirst);
  const reviewed = dia.reviewDoneInWeekOf(now);

  return (
    <PageShell title="Inbox general" subtitle="Lo que no es de estos días. Se vacía en la revisión del domingo.">
      <div className={cn(CARD, "mb-5 flex flex-wrap items-center justify-between gap-3")}>
        <div>
          <p className="font-semibold">Revisión semanal</p>
          <p className="text-sm text-muted-foreground">
            {reviewed ? "Ya la has hecho esta semana." : "Domingo por la tarde, unos 15 minutos, cosa a cosa."}
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link to="/revision"><ClipboardCheck className="h-4 w-4" /> {reviewed ? "Repasar otra vez" : "Empezar revisión"}</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Inbox general vacío.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((t) => (
            <li key={t.id} className={cn(CARD, "flex items-center gap-1.5 p-2 pl-3")}>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm">{t.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  hace {formatDistanceToNowStrict(new Date(t.inboxAt ?? t.createdAt), { locale: es })}
                </p>
              </div>
              <Button size="sm" variant="outline" className="shrink-0" onClick={() => actions.toBandeja(t)}>A la Bandeja</Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground" title="Editar" onClick={() => openTaskDialog({ editId: t.id })}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive" title="Borrar" onClick={() => actions.remove(t)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
