/* Foto del plato con IA: haces una foto, la IA dice qué es y cuánto tiene, y tú confirmas. */
import { useRef, useState } from "react";
import { Camera, ExternalLink, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fileToCompressedDataURL } from "@/features/knowledge/imageUtils";
import { PORTION_STEPS, fmtPortion, type Dish } from "./dishes";
import { getAiKey, guessDish, setAiKey, type AiGuess } from "./ai";
import { macroLine } from "./PortionDialog";
import { useLogDish } from "./useLogDish";
import type { DishDraft } from "./DishEditor";

type Step = "key" | "photo" | "thinking" | "result";

export function FotoIA({ open, onClose, catalog, onSaveAsDish }: {
  open: boolean;
  onClose: () => void;
  catalog: Dish[];
  onSaveAsDish: (draft: DishDraft) => void;
}) {
  const [step, setStep] = useState<Step>(() => (getAiKey() ? "photo" : "key"));
  const [keyDraft, setKeyDraft] = useState("");
  const [photo, setPhoto] = useState<string>("");
  const [guess, setGuess] = useState<AiGuess | null>(null);
  const [portions, setPortions] = useState(1);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const log = useLogDish();

  const reset = () => { setPhoto(""); setGuess(null); setError(""); setPortions(1); setStep(getAiKey() ? "photo" : "key"); };
  const close = () => { onClose(); setTimeout(reset, 200); };

  const onFile = async (f?: File) => {
    if (!f) return;
    setError("");
    try {
      const small = await fileToCompressedDataURL(f, { maxSize: 1024, quality: 0.8 });
      setPhoto(small);
      setStep("thinking");
      const g = await guessDish(small, catalog);
      setGuess(g);
      setPortions(g.portions);
      setStep("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo ha fallado.");
      setStep("photo");
    }
  };

  const dishFromGuess = (g: AiGuess): Dish => {
    const known = g.key ? catalog.find((d) => d.key === g.key) : undefined;
    return known ?? {
      key: `ia:${g.name}`, name: g.name, portion: g.portion, kcal: g.kcal, protein: g.protein, carbs: g.carbs, fat: g.fat,
      icon: "🍽️", kind: "plato", group: "tuyos", entryName: g.name,
    };
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Foto del plato</DialogTitle>
          <DialogDescription>Haz una foto y la IA te dice qué es y cuánto tiene. Tú confirmas.</DialogDescription>
        </DialogHeader>

        {step === "key" && (
          <div className="space-y-4 text-sm">
            <p>Para esto hace falta una <strong>clave de la IA</strong> (de pago, pero muy barata: cada foto cuesta menos de 1 céntimo).</p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>Entra en la consola de Claude y crea una cuenta.</li>
              <li>En <em>Billing</em>, añade una tarjeta y compra el mínimo de crédito.</li>
              <li>En <em>Workspaces → Spend limits</em>, pon un límite al mes (por ejemplo, 2 €) para estar tranquilo.</li>
              <li>En <em>API keys</em>, pulsa <em>Create key</em>, copia la clave y pégala aquí.</li>
            </ol>
            <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              Abrir la consola de Claude <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <div className="space-y-2 rounded-xl border p-3">
              <label htmlFor="ai-key" className="flex items-center gap-1.5 font-medium"><KeyRound className="h-4 w-4" /> Tu clave</label>
              <Input id="ai-key" type="password" autoComplete="off" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="sk-ant-…" />
              <p className="text-xs text-muted-foreground">Se guarda solo en este móvil u ordenador, no en la nube. En otro aparato tendrás que pegarla otra vez.</p>
              <Button className="w-full" disabled={!keyDraft.trim().startsWith("sk-")} onClick={() => { setAiKey(keyDraft); setKeyDraft(""); setStep("photo"); toast.success("Clave guardada"); }}>
                Guardar clave
              </Button>
            </div>
          </div>
        )}

        {step === "photo" && (
          <div className="space-y-3">
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
            <Button size="lg" className="h-24 w-full flex-col gap-1 text-base" onClick={() => fileRef.current?.click()}>
              <Camera className="h-6 w-6" /> Hacer o elegir foto
            </Button>
            {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <button type="button" onClick={() => setStep("key")} className="text-xs text-muted-foreground underline-offset-2 hover:underline">
              Cambiar la clave de la IA
            </button>
          </div>
        )}

        {step === "thinking" && (
          <div className="flex flex-col items-center gap-3 py-6">
            {photo && <img src={photo} alt="" className="h-40 w-40 rounded-2xl object-cover" />}
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Mirando tu plato…</p>
          </div>
        )}

        {step === "result" && guess && (() => {
          const dish = dishFromGuess(guess);
          return (
            <div className="space-y-4">
              <div className="flex gap-3">
                <img src={photo} alt="" className="h-24 w-24 shrink-0 rounded-2xl object-cover" />
                <div className="min-w-0">
                  <p className="text-lg font-semibold leading-tight">{guess.name}</p>
                  <p className="text-sm text-muted-foreground">{guess.portion} = {guess.kcal} kcal</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{macroLine(guess)}</p>
                  <p className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[11px]",
                    guess.confidence === "alta" ? "bg-emerald-500/10 text-emerald-600" : guess.confidence === "media" ? "bg-amber-500/10 text-amber-600" : "bg-muted text-muted-foreground")}>
                    Seguridad {guess.confidence}
                  </p>
                </div>
              </div>
              {guess.note && <p className="text-sm text-muted-foreground">{guess.note}</p>}

              <div>
                <p className="mb-2 text-sm font-medium">¿Cuánto es?</p>
                <div className="grid grid-cols-5 gap-2">
                  {PORTION_STEPS.map((n) => (
                    <button key={n} type="button" onClick={() => setPortions(n)}
                      className={cn("flex flex-col items-center rounded-xl border px-1 py-2.5 transition", portions === n ? "border-primary bg-primary/10" : "border-border hover:border-primary/50")}>
                      <span className="font-bold leading-none">{fmtPortion(n)}</span>
                      <span className="mt-1 text-[11px] tabular-nums text-muted-foreground">{Math.round(guess.kcal * n)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Button onClick={() => { log(dish, portions); close(); }}>Apuntar {Math.round(guess.kcal * portions)} kcal</Button>
                {!guess.key && (
                  <Button variant="outline" onClick={() => {
                    onSaveAsDish({ name: guess.name, portion: guess.portion, photo, kcal: guess.kcal, protein: guess.protein, carbs: guess.carbs, fat: guess.fat });
                    close();
                  }}>
                    Guardarlo como plato mío (con esta foto)
                  </Button>
                )}
                <Button variant="ghost" onClick={reset}>Otra foto</Button>
              </div>
            </div>
          );
        })()}
      </DialogContent>
    </Dialog>
  );
}
