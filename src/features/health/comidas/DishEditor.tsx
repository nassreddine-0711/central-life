/* Crear o editar un plato: nombre, icono o foto, qué es 1 porción y sus valores
   (escribiéndolos o juntando alimentos). Editar un plato típico guarda una copia tuya. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { fileToCompressedDataURL } from "@/features/knowledge/imageUtils";
import { useHealth, type CustomFood, type DishIngredient } from "../HealthContext";
import { ICON_CHOICES, PORTION_CHOICES, norm, type Dish, type DishKind } from "./dishes";
import { DishThumb } from "./PortionDialog";

export interface DishDraft {
  name?: string;
  icon?: string;
  photo?: string;
  portion?: string;
  kind?: DishKind;
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

type Mode = { type: "new"; draft?: DishDraft } | { type: "edit"; dish: Dish };

export function DishEditor({ mode, catalog, onClose, onSaved }: {
  mode: Mode | null;
  catalog: Dish[];
  onClose: () => void;
  onSaved?: (key: string) => void;
}) {
  const { customFoods, addCustomFood, updateCustomFood, removeCustomFood } = useHealth();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🍽️");
  const [photo, setPhoto] = useState<string | undefined>();
  const [portion, setPortion] = useState("1 plato");
  const [kind, setKind] = useState<DishKind>("plato");
  const [useIngredients, setUseIngredients] = useState(false);
  const [ingredients, setIngredients] = useState<DishIngredient[]>([]);
  const [vals, setVals] = useState({ kcal: "", protein: "", carbs: "", fat: "" });
  const [q, setQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const editing = mode?.type === "edit" ? mode.dish : null;
  const existing: CustomFood | undefined = editing?.customId ? customFoods.find((c) => c.id === editing.customId) : undefined;

  useEffect(() => {
    if (!mode) return;
    const src: DishDraft & { ingredients?: DishIngredient[] } =
      mode.type === "edit" ? { ...mode.dish, ingredients: existing?.ingredients } : mode.draft ?? {};
    setName(src.name ?? "");
    setIcon(src.icon ?? "🍽️");
    setPhoto(src.photo);
    setPortion(src.portion ?? "1 plato");
    setKind(src.kind ?? "plato");
    setIngredients(src.ingredients ?? []);
    setUseIngredients((src.ingredients?.length ?? 0) > 0);
    const s = (n?: number) => (n === undefined ? "" : String(n));
    setVals({ kcal: s(src.kcal), protein: s(src.protein), carbs: s(src.carbs), fat: s(src.fat) });
    setQ("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const totals = useMemo(() => {
    if (!useIngredients) {
      const n = (v: string) => Math.max(0, Number(v) || 0);
      return { kcal: n(vals.kcal), protein: n(vals.protein), carbs: n(vals.carbs), fat: n(vals.fat) };
    }
    const r = (x: number) => Math.round(x * 10) / 10;
    const t = ingredients.reduce(
      (a, i) => ({ kcal: a.kcal + i.kcal * i.qty, protein: a.protein + i.protein * i.qty, carbs: a.carbs + i.carbs * i.qty, fat: a.fat + i.fat * i.qty }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
    return { kcal: Math.round(t.kcal), protein: r(t.protein), carbs: r(t.carbs), fat: r(t.fat) };
  }, [useIngredients, vals, ingredients]);

  const foodsToAdd = useMemo(() => {
    const term = norm(q.trim());
    if (!term) return [];
    return catalog.filter((d) => d.kind === "alimento" && norm(d.name).includes(term)).slice(0, 6);
  }, [q, catalog]);

  const valid = name.trim().length > 0 && (useIngredients ? ingredients.length > 0 : vals.kcal !== "");

  const onPhoto = async (f?: File) => {
    if (!f) return;
    try { setPhoto(await fileToCompressedDataURL(f, { maxSize: 360, quality: 0.72 })); }
    catch { toast.error("No se pudo cargar la foto"); }
  };

  const save = () => {
    const data: Omit<CustomFood, "id"> = {
      name: name.trim(), icon, photo, portion: portion.trim() || "1 ración", kind,
      ...totals,
      ingredients: useIngredients ? ingredients : undefined,
      presetId: editing?.presetId,
    };
    let key: string;
    if (existing) {
      updateCustomFood(existing.id, data);
      key = editing!.key;
    } else {
      const id = addCustomFood(data);
      key = editing?.presetId ? `p:${editing.presetId}` : `c:${id}`;
    }
    toast.success(editing ? "Plato guardado" : "Plato creado");
    onSaved?.(key);
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    removeCustomFood(existing.id);
    toast.success(existing.presetId ? "Vuelve a estar como el original" : "Plato borrado");
    onClose();
  };

  const title = !mode ? "" : mode.type === "new" ? "Crear plato" : editing?.customId ? "Editar plato" : "Editar plato (se guarda como tuyo)";

  return (
    <Dialog open={!!mode} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>

        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => fileRef.current?.click()} className="relative" aria-label="Poner foto">
              <DishThumb dish={{ icon, photo, name }} size="lg" />
              <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border bg-background shadow">
                <Camera className="h-3.5 w-3.5" />
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Label htmlFor="dish-name">Nombre</Label>
              <Input id="dish-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Desayuno de casa" />
              {photo && (
                <button type="button" onClick={() => setPhoto(undefined)} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive">
                  <X className="h-3 w-3" /> Quitar foto
                </button>
              )}
            </div>
          </div>

          {!photo && (
            <div>
              <Label className="mb-1.5 block">Icono</Label>
              <div className="flex flex-wrap gap-1">
                {ICON_CHOICES.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setIcon(e)}
                    className={cn("grid h-9 w-9 place-items-center rounded-lg text-xl transition hover:bg-muted", icon === e && "bg-primary/15 ring-2 ring-primary")}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="mb-1.5 block">1 porción es…</Label>
              <Input value={portion} onChange={(e) => setPortion(e.target.value)} />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {PORTION_CHOICES.map((p) => (
                  <button key={p} type="button" onClick={() => setPortion(p)} className={cn("rounded-full border px-2 py-0.5 text-[11px]", portion === p ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground")}>
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label className="mb-1.5 block">Es un…</Label>
              <div className="inline-flex rounded-lg border p-0.5">
                {(["plato", "alimento"] as DishKind[]).map((k) => (
                  <button key={k} type="button" onClick={() => setKind(k)} className={cn("rounded-md px-3 py-1.5 text-sm capitalize", kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
                    {k}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 inline-flex rounded-lg border p-0.5 text-sm">
              <button type="button" onClick={() => setUseIngredients(false)} className={cn("rounded-md px-3 py-1.5", !useIngredients ? "bg-muted font-medium" : "text-muted-foreground")}>Escribir calorías</button>
              <button type="button" onClick={() => setUseIngredients(true)} className={cn("rounded-md px-3 py-1.5", useIngredients ? "bg-muted font-medium" : "text-muted-foreground")}>Juntar alimentos</button>
            </div>

            {!useIngredients ? (
              <div className="grid grid-cols-4 gap-2">
                {([["kcal", "Calorías"], ["protein", "Proteína g"], ["carbs", "Carbos g"], ["fat", "Grasa g"]] as const).map(([k, l]) => (
                  <div key={k}>
                    <Label className="mb-1 block text-[11px] text-muted-foreground">{l}</Label>
                    <Input type="number" inputMode="decimal" min={0} value={vals[k]} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca un alimento: huevo, pan, aceite…" className="pl-9" />
                </div>
                {foodsToAdd.length > 0 && (
                  <div className="rounded-lg border">
                    {foodsToAdd.map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => {
                          setIngredients((list) => {
                            const i = list.findIndex((x) => x.name === d.entryName);
                            if (i >= 0) return list.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x));
                            return [...list, { name: d.entryName, qty: 1, kcal: d.kcal, protein: d.protein, carbs: d.carbs, fat: d.fat }];
                          });
                          setQ("");
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/60"
                      >
                        <span>{d.icon}</span><span className="flex-1">{d.name} <span className="text-muted-foreground">· {d.portion}</span></span>
                        <Plus className="h-4 w-4 text-primary" />
                      </button>
                    ))}
                  </div>
                )}
                {ingredients.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Añade lo que lleva 1 porción. Se suma solo.</p>
                ) : (
                  <div className="space-y-1">
                    {ingredients.map((i, idx) => (
                      <div key={i.name} className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-1.5 text-sm">
                        <span className="min-w-0 flex-1 truncate">{i.name}</span>
                        <button type="button" aria-label="Menos" onClick={() => setIngredients((l) => l.map((x, j) => (j === idx ? { ...x, qty: Math.max(0.5, x.qty - 0.5) } : x)))}><Minus className="h-3.5 w-3.5" /></button>
                        <span className="w-8 text-center tabular-nums">{i.qty}</span>
                        <button type="button" aria-label="Más" onClick={() => setIngredients((l) => l.map((x, j) => (j === idx ? { ...x, qty: x.qty + 0.5 } : x)))}><Plus className="h-3.5 w-3.5" /></button>
                        <span className="w-16 text-right tabular-nums text-muted-foreground">{Math.round(i.kcal * i.qty)} kcal</span>
                        <button type="button" aria-label="Quitar" onClick={() => setIngredients((l) => l.filter((_, j) => j !== idx))} className="text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <p className="mt-3 rounded-lg bg-primary/5 px-3 py-2 text-sm">
              1 porción = <strong>{totals.kcal} kcal</strong>
              <span className="text-muted-foreground"> · P {totals.protein} · C {totals.carbs} · G {totals.fat}</span>
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {existing ? (
            <Button variant="ghost" className="gap-1.5 text-destructive hover:text-destructive" onClick={remove}>
              <Trash2 className="h-4 w-4" /> {existing.presetId ? "Volver al original" : "Borrar plato"}
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button disabled={!valid} onClick={save}>Guardar</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
