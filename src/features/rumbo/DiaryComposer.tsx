/* Escribir en el diario de un proyecto: unas líneas y, si quieres, fotos o capturas. */
import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCerebro } from "@/features/cerebro/CerebroContext";
import { fileToCompressedDataURL } from "@/features/knowledge/imageUtils";

export function DiaryComposer({ projectId, onSaved, autoFocus }: { projectId: string; onSaved?: () => void; autoFocus?: boolean }) {
  const { addProjectUpdate } = useCerebro();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const list = await Promise.all(Array.from(files).slice(0, 6).map((f) => fileToCompressedDataURL(f, { maxSize: 1280, quality: 0.75 })));
      setPhotos((p) => [...p, ...list].slice(0, 6));
    } catch {
      toast.error("No se pudo cargar alguna foto");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = () => {
    if (!text.trim() && photos.length === 0) return;
    addProjectUpdate(projectId, text, photos);
    setText("");
    setPhotos([]);
    toast.success("Guardado en el diario");
    onSaved?.();
  };

  return (
    <div className="space-y-2 rounded-xl border border-border/60 bg-background/40 p-3">
      <Textarea
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="¿Qué has hecho, qué has aprendido, cómo te sientes con esto?"
        rows={3}
      />
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((src, i) => (
            <div key={i} className="relative">
              <img src={src} alt="" className="h-16 w-16 rounded-lg border object-cover" />
              <button
                type="button"
                onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                className="absolute -right-1.5 -top-1.5 rounded-full bg-background p-0.5 shadow"
                aria-label="Quitar foto"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()} className="gap-1.5">
          <ImagePlus className="h-4 w-4" /> Fotos
        </Button>
        <Button size="sm" className="ml-auto" disabled={busy || (!text.trim() && photos.length === 0)} onClick={save}>
          Guardar
        </Button>
      </div>
    </div>
  );
}
