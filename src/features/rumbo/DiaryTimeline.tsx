/* El diario de un proyecto: entradas (texto + fotos) y retrospectivas, de la más reciente a la más antigua. */
import { useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Trash2, X as XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { RETRO_RESULT_LABEL } from "@/features/cerebro/types";

type Item =
  | { kind: "entry"; id: string; at: string; text: string; photos: string[] }
  | { kind: "retro"; id: string; at: string; wentWell: string; toImprove: string; achieved: boolean };

export function DiaryTimeline({ projectId, limit }: { projectId: string; limit?: number }) {
  const { projectUpdatesFor, retroEntriesFor, delProjectUpdate, delRetroEntry } = useCerebro();
  const [zoom, setZoom] = useState<string | null>(null);

  const items: Item[] = [
    ...projectUpdatesFor(projectId).map((u) => ({ kind: "entry" as const, id: u.id, at: u.createdAt, text: u.text, photos: u.photos ?? [] })),
    ...retroEntriesFor(projectId).map((r) => ({
      kind: "retro" as const, id: r.id, at: r.createdAt, wentWell: r.wentWell, toImprove: r.toImprove, achieved: r.result === "achieved",
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const shown = limit ? items.slice(0, limit) : items;

  if (shown.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no hay nada en el diario. Apunta lo primero que hagas.</p>;
  }

  return (
    <>
      <ol className="space-y-3 border-l border-border pl-4">
        {shown.map((it) => (
          <li key={it.kind + it.id} className="group relative">
            <span className={cn("absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full", it.kind === "retro" ? "bg-amber-500" : "bg-primary")} />
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>{format(new Date(it.at), "d MMM yyyy", { locale: es })}</span>
              {it.kind === "retro" && <span className="font-semibold text-amber-600">Retrospectiva · {it.achieved ? RETRO_RESULT_LABEL.achieved : RETRO_RESULT_LABEL.pending}</span>}
              <button
                type="button"
                onClick={() => (it.kind === "entry" ? delProjectUpdate(it.id) : delRetroEntry(it.id))}
                className="ml-auto opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                aria-label="Borrar"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
            {it.kind === "entry" ? (
              <>
                {it.text && <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{it.text}</p>}
                {it.photos.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {it.photos.map((src, i) => (
                      <button key={i} type="button" onClick={() => setZoom(src)}>
                        <img src={src} alt="" className="h-20 w-20 rounded-lg border object-cover transition hover:opacity-80" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-0.5 space-y-0.5 text-sm">
                {it.wentWell && <p><span className="font-semibold">Bien:</span> {it.wentWell}</p>}
                {it.toImprove && <p><span className="font-semibold">Mejorar:</span> {it.toImprove}</p>}
              </div>
            )}
          </li>
        ))}
      </ol>
      {zoom && (
        <div onClick={() => setZoom(null)} className="fixed inset-0 z-[100] grid cursor-zoom-out place-items-center bg-black/85 p-4">
          <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white" aria-label="Cerrar"><XIcon className="h-5 w-5" /></button>
          <img src={zoom} alt="" className="max-h-[90vh] max-w-[90vw] rounded-2xl object-contain" />
        </div>
      )}
    </>
  );
}
