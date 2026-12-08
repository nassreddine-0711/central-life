/* ============================================================
   FOTO DEL PLATO CON IA (Claude, de Anthropic).
   La clave se guarda SOLO en este navegador (localStorage), nunca en la nube
   ni en el código. La llamada va directa del navegador a la API de Anthropic.
============================================================ */
import type { Dish } from "./dishes";

const KEY_STORAGE = "comidas.ai.key";
const MODEL = "claude-haiku-5-5";

export const getAiKey = (): string => {
  try { return localStorage.getItem(KEY_STORAGE) ?? ""; } catch { return ""; }
};
export const setAiKey = (k: string) => {
  try {
    if (k.trim()) localStorage.setItem(KEY_STORAGE, k.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch { /* sin almacenamiento: no pasa nada */ }
};

export interface AiGuess {
  /** Clave de un plato que ya existe en la app, si lo ha reconocido. */
  key?: string;
  name: string;
  portion: string;
  /** Cuántas porciones de ese plato se ven en la foto. */
  portions: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: "alta" | "media" | "baja";
  note?: string;
}

/** Pasa un dataURL ("data:image/jpeg;base64,...") a lo que pide la API. */
function splitDataUrl(dataUrl: string): { mediaType: string; data: string } {
  const m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.*)$/);
  if (!m) throw new Error("Imagen no válida");
  return { mediaType: m[1], data: m[2] };
}

export async function guessDish(photoDataUrl: string, catalog: Dish[]): Promise<AiGuess> {
  const apiKey = getAiKey();
  if (!apiKey) throw new Error("Falta la clave de la IA.");
  const { mediaType, data } = splitDataUrl(photoDataUrl);

  // Le pasamos los platos que ya conoce la app para que use los mismos valores si coincide.
  const known = catalog
    .filter((d) => d.kind === "plato")
    .map((d) => `${d.key} | ${d.name} | ${d.portion} | ${d.kcal} kcal`)
    .join("\n");

  const prompt = `Eres un asistente de nutrición. La foto es una comida de una persona marroquí que vive en Barcelona y quiere perder grasa.
1) Di qué plato es (en español; si es un plato marroquí, usa su nombre habitual).
2) Si coincide con uno de esta lista, devuelve su clave en "key" y cuántas porciones de esa lista se ven en la foto en "portions" (puede ser 0.5, 1, 1.5, 2...):
${known}
3) Si no coincide, deja "key" vacío, pon portions = 1 y estima kcal, proteínas, carbohidratos y grasas de TODO lo que se ve.
Responde SOLO con JSON, sin texto alrededor, con esta forma:
{"key":"","name":"","portion":"1 plato","portions":1,"kcal":0,"protein":0,"carbs":0,"fat":0,"confidence":"alta|media|baja","note":"una frase corta y útil"}`;

  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2026-10-21",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data } },
            { type: "text", text: prompt },
          ],
        }],
      }),
    });
  } catch {
    throw new Error("No hay conexión. Prueba otra vez en un momento.");
  }

  if (!res.ok) {
    let msg = "";
    try { msg = (await res.json())?.error?.message ?? ""; } catch { /* nada */ }
    if (res.status === 401) throw new Error("La clave no es válida. Revisa que la has copiado entera.");
    if (/credit|balance/i.test(msg)) throw new Error("Tu cuenta de la IA no tiene saldo. Añade crédito en la consola de Claude.");
    if (res.status === 429) throw new Error("Demasiadas fotos seguidas. Espera un minuto.");
    throw new Error(msg || `La IA ha fallado (error ${res.status}).`);
  }

  const json = await res.json();
  const text: string = (json?.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  const raw = text.match(/\{[\s\S]*\}/)?.[0];
  if (!raw) throw new Error("La IA no ha sabido reconocer el plato. Prueba con otra foto.");
  const g = JSON.parse(raw) as Partial<AiGuess>;
  const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? Math.max(0, v) : Number(v) > 0 ? Number(v) : 0);

  const match = g.key ? catalog.find((d) => d.key === g.key) : undefined;
  if (match) {
    return {
      key: match.key, name: match.name, portion: match.portion,
      portions: Math.max(0.5, Math.round(num(g.portions || 1) * 2) / 2),
      kcal: match.kcal, protein: match.protein, carbs: match.carbs, fat: match.fat,
      confidence: g.confidence ?? "media", note: g.note,
    };
  }
  return {
    name: String(g.name || "Plato"), portion: String(g.portion || "1 plato"), portions: 1,
    kcal: Math.round(num(g.kcal)), protein: Math.round(num(g.protein)), carbs: Math.round(num(g.carbs)), fat: Math.round(num(g.fat)),
    confidence: g.confidence ?? "baja", note: g.note,
  };
}
