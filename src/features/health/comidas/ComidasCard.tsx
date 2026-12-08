/* ============================================================
   COMIDAS (en Salud). Pensado para apuntar rápido:
   1. Cuánto te queda hoy para perder grasa.
   2. Tus habituales: un toque y se apunta.
   3. Buscar o mirar por Platos (tuyos, marroquíes, de siempre) y Alimentos.
   Tocar un plato → eliges ½, 1, 1½, 2 o 3 porciones. Foto con IA opcional.
============================================================ */
import { useMemo, useState } from "react";
import { Camera, ChevronDown, MoreHorizontal, Plus, Search, Settings2, Star, Utensils } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useHealth } from "../HealthContext";
import { buildCatalog, norm, type Dish, type DishGroup } from "./dishes";
import { DishThumb, PortionDialog } from "./PortionDialog";
import { DishEditor, type DishDraft } from "./DishEditor";
import { FotoIA } from "./FotoIA";
import { useLogDish } from "./useLogDish";

const HABITUAL_COUNT = 8;
/** Gasto de un día normal sin entreno: la base × 1,3 (andar, la uni, el metro…). */
const dailySpend = (bmr: number) => Math.round(bmr * 1.3);
const DEFAULT_HABITUALS = ["p:te", "p:khobz", "p:msemen", "p:huevos-revueltos", "p:pollo-arroz", "a:Plátano (1 ud)", "p:batido-agua", "p:harira"];
const GROUP_LABEL: Record<DishGroup, string> = { tuyos: "Tuyos", marroqui: "Marroquíes", siempre: "De siempre", alimentos: "Alimentos" };

type EditorMode = { type: "new"; draft?: DishDraft } | { type: "edit"; dish: Dish } | null;

export function ComidasCard() {
  const { customFoods, records, favorites, consumed, burned, bmr, kcalDeficit } = useHealth();
  const log = useLogDish();
  const catalog = useMemo(() => buildCatalog(customFoods), [customFoods]);
  const byKey = useMemo(() => new Map(catalog.map((d) => [d.key, d])), [catalog]);

  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"platos" | "alimentos">("platos");
  const [open, setOpen] = useState<Dish | null>(null);
  const [editor, setEditor] = useState<EditorMode>(null);
  const [aiOpen, setAiOpen] = useState(false);

  // Cuántas veces has apuntado cada cosa (para rellenar habituales).
  const usage = useMemo(() => {
    const c = new Map<string, number>();
    Object.values(records).forEach((r) => r.foods.forEach((f) => {
      const n = f.name.startsWith("½ ") ? f.name.slice(2) : f.name;
      c.set(n, (c.get(n) ?? 0) + 1);
    }));
    return c;
  }, [records]);

  const habituals = useMemo(() => {
    const out: Dish[] = [];
    const seen = new Set<string>();
    const push = (d?: Dish) => { if (d && !seen.has(d.key) && out.length < HABITUAL_COUNT) { out.push(d); seen.add(d.key); } };
    favorites.forEach((k) => push(byKey.get(k)));
    [...catalog].filter((d) => (usage.get(d.entryName) ?? 0) > 0)
      .sort((a, b) => (usage.get(b.entryName) ?? 0) - (usage.get(a.entryName) ?? 0))
      .forEach(push);
    DEFAULT_HABITUALS.forEach((k) => push(byKey.get(k)));
    return out;
  }, [favorites, byKey, catalog, usage]);

  const results = useMemo(() => {
    const term = norm(q.trim());
    if (!term) return [];
    return catalog.filter((d) => norm(d.name).includes(term)).slice(0, 20);
  }, [q, catalog]);

  // Lo que gastas en un día normal (tu base + moverte por la vida) + lo que entrenas, menos el déficit.
  // Nunca por debajo de tu base: comer menos que eso no ayuda.
  const limit = Math.max(bmr, dailySpend(bmr) + burned - kcalDeficit);
  const left = limit - consumed;
  const pct = limit > 0 ? Math.min(100, (consumed / limit) * 100) : 0;

  return (
    <div className="glass rounded-3xl p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Utensils className="h-4 w-4 text-primary" />
          <h3 className="text-base font-semibold">Comidas</h3>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => setAiOpen(true)}>
            <Camera className="h-4 w-4" /> Foto
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => setEditor({ type: "new" })}>
            <Plus className="h-4 w-4" /> Crear plato
          </Button>
        </div>
      </div>

      {/* 1. Lo que te queda hoy */}
      <div className="mb-6 rounded-2xl border border-border/60 bg-background/40 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">Para perder grasa hoy</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums">
              {left >= 0 ? <>Te quedan {left.toLocaleString("es-ES")} <span className="text-base font-medium">kcal</span></>
                : <>Te has pasado {(-left).toLocaleString("es-ES")} <span className="text-base font-medium">kcal</span></>}
            </p>
          </div>
          <DeficitSettings />
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full transition-all", left >= 0 ? "bg-primary" : "bg-amber-500")} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {consumed.toLocaleString("es-ES")} de {limit.toLocaleString("es-ES")} kcal
          {left < 0 ? " · No pasa nada: mañana sigues." : burned > 0 ? ` · incluye ${burned} kcal de entreno` : ""}
        </p>
      </div>

      {/* 2. Habituales */}
      <div className="mb-6">
        <p className="mb-2 text-sm font-medium">Tus habituales <span className="font-normal text-muted-foreground">· un toque y se apunta</span></p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {habituals.map((d, i) => (
            <div key={d.key} className={cn("group relative", i >= 6 && "hidden sm:block")}>
              <button
                type="button"
                onClick={() => log(d, 1)}
                className="flex w-full flex-col items-center gap-1.5 rounded-2xl border border-border/60 bg-background/40 px-2 pb-2.5 pt-3 text-center transition hover:border-primary/50 hover:bg-primary/5 active:scale-[0.97]"
              >
                <DishThumb dish={d} />
                <span className="line-clamp-2 text-xs font-medium leading-tight">{d.name}</span>
                <span className="text-[11px] tabular-nums text-muted-foreground">{d.kcal} kcal</span>
              </button>
              {favorites.includes(d.key) && <Star className="pointer-events-none absolute left-2 top-2 h-3 w-3 fill-amber-400 text-amber-400" />}
              <button
                type="button"
                onClick={() => setOpen(d)}
                aria-label={`Elegir cantidad de ${d.name}`}
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Fija los tuyos con ★ al abrir un plato. Con ⋯ eliges la cantidad.</p>
      </div>

      {/* 3. Buscar y mirar */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar plato o alimento…" className="pl-9" />
      </div>

      {q.trim() ? (
        <div className="space-y-1">
          {results.length === 0 ? (
            <div className="rounded-xl border border-dashed px-3 py-5 text-center text-sm text-muted-foreground">
              No está. <button type="button" className="font-medium text-primary hover:underline" onClick={() => setEditor({ type: "new", draft: { name: q.trim() } })}>Créalo como plato tuyo</button>
            </div>
          ) : results.map((d) => <DishRow key={d.key} dish={d} onOpen={() => setOpen(d)} onAdd={() => log(d, 1)} showGroup />)}
        </div>
      ) : (
        <>
          <div className="mb-3 inline-flex rounded-full border p-0.5 text-sm">
            {(["platos", "alimentos"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)}
                className={cn("rounded-full px-4 py-1.5 capitalize transition", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                {t}
              </button>
            ))}
          </div>
          {tab === "platos" ? (
            <div className="space-y-4">
              {(["tuyos", "marroqui", "siempre"] as DishGroup[]).map((g) => {
                const list = catalog.filter((d) => d.group === g && d.kind === "plato");
                if (list.length === 0) return null;
                return <DishSection key={g} title={GROUP_LABEL[g]} list={list} onOpen={setOpen} onAdd={(d) => log(d, 1)} />;
              })}
            </div>
          ) : (
            <DishSection
              title="Alimentos sueltos"
              list={catalog.filter((d) => d.kind === "alimento")}
              onOpen={setOpen}
              onAdd={(d) => log(d, 1)}
              initial={10}
            />
          )}
        </>
      )}

      <PortionDialog dish={open} onClose={() => setOpen(null)} onEdit={(d) => { setOpen(null); setEditor({ type: "edit", dish: d }); }} />
      <DishEditor mode={editor} catalog={catalog} onClose={() => setEditor(null)} />
      <FotoIA open={aiOpen} onClose={() => setAiOpen(false)} catalog={catalog} onSaveAsDish={(draft) => setEditor({ type: "new", draft })} />
    </div>
  );
}

function DishSection({ title, list, onOpen, onAdd, initial = 6 }: {
  title: string; list: Dish[]; onOpen: (d: Dish) => void; onAdd: (d: Dish) => void; initial?: number;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, initial);
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{title} · {list.length}</p>
      <div className="space-y-1">
        {shown.map((d) => <DishRow key={d.key} dish={d} onOpen={() => onOpen(d)} onAdd={() => onAdd(d)} />)}
      </div>
      {list.length > initial && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          {all ? "Ver menos" : `Ver los ${list.length}`} <ChevronDown className={cn("h-3.5 w-3.5 transition", all && "rotate-180")} />
        </button>
      )}
    </div>
  );
}

function DishRow({ dish, onOpen, onAdd, showGroup }: { dish: Dish; onOpen: () => void; onAdd: () => void; showGroup?: boolean }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border/40 bg-background/30 p-1.5 pr-2 transition hover:border-primary/40">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <DishThumb dish={dish} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{dish.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {dish.portion} · {dish.kcal} kcal{showGroup ? ` · ${dish.kind === "alimento" && dish.group !== "tuyos" ? "alimento" : GROUP_LABEL[dish.group].toLowerCase()}` : ""}
          </p>
        </div>
      </button>
      <button type="button" onClick={onAdd} aria-label={`Apuntar 1 de ${dish.name}`}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition hover:bg-primary/20">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

function DeficitSettings() {
  const { kcalDeficit, setKcalDeficit, bmr } = useHealth();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Ajustar objetivo" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
          <Settings2 className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3 text-sm">
        <p className="font-medium">¿Cuánto menos comer?</p>
        <p className="text-xs text-muted-foreground">
          Tu límite = lo que gastas en un día normal (unas {dailySpend(bmr)} kcal) + lo que entrenas, menos esto. Entre 300 y 500 kcal se pierde grasa poco a poco sin pasar hambre.
        </p>
        <div className="flex gap-2">
          {[300, 400, 500].map((n) => (
            <button key={n} type="button" onClick={() => setKcalDeficit(n)}
              className={cn("flex-1 rounded-lg border py-2 text-sm tabular-nums", kcalDeficit === n ? "border-primary bg-primary/10 font-semibold text-primary" : "hover:border-primary/40")}>
              {n}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Tu base ({bmr} kcal) se cambia en la tarjeta de balance, arriba.</p>
      </PopoverContent>
    </Popover>
  );
}
