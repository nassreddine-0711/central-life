/* ============================================================
   COMIDAS — catálogo único de platos y alimentos.
   - Platos típicos ya cargados (marroquíes y de siempre). Los valores son
     aproximados por porción normal; se pueden editar (se guarda una copia tuya).
   - Alimentos sueltos: la base de siempre (foodDatabase.ts).
   - Tus platos: los que creas tú (customFoods en Salud), con icono y foto.
   Cada plato tiene una "clave" estable para fijarlo como habitual:
     p:<id>  plato típico      c:<id>  creado por ti      a:<nombre>  alimento suelto
============================================================ */
import { FOOD_DB, type Food } from "../foodDatabase";
import type { CustomFood, FoodEntry } from "../HealthContext";

export type DishKind = "plato" | "alimento";
export type DishGroup = "tuyos" | "marroqui" | "siempre" | "alimentos";

export interface Dish {
  key: string;
  name: string;
  /** Qué es 1 porción. */
  portion: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: string;
  photo?: string;
  kind: DishKind;
  group: DishGroup;
  /** Nombre con el que se apunta en el día (los alimentos de siempre conservan su nombre de antes). */
  entryName: string;
  customId?: string;
  presetId?: string;
}

interface Preset {
  id: string;
  name: string;
  portion: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: string;
  kind?: DishKind;
}

/** Platos marroquíes (porción normal, valores aproximados). */
export const MOROCCAN: Preset[] = [
  { id: "msemen", name: "Msemen", portion: "1 unidad", kcal: 300, protein: 6, carbs: 40, fat: 13, icon: "🫓" },
  { id: "baghrir", name: "Baghrir", portion: "1 unidad", kcal: 110, protein: 3.5, carbs: 22, fat: 0.7, icon: "🥞" },
  { id: "harcha", name: "Harcha", portion: "1 unidad", kcal: 280, protein: 5, carbs: 38, fat: 12, icon: "🫓" },
  { id: "khobz", name: "Pan marroquí", portion: "¼ de pan", kcal: 185, protein: 6, carbs: 37, fat: 1.2, icon: "🥖" },
  { id: "te", name: "Té marroquí", portion: "1 vaso, con azúcar", kcal: 60, protein: 0, carbs: 15, fat: 0, icon: "🍵" },
  { id: "chorba", name: "Chorba de fideos finos", portion: "1 bol", kcal: 220, protein: 10, carbs: 30, fat: 6, icon: "🍜" },
  { id: "harira", name: "Harira", portion: "1 bol", kcal: 250, protein: 12, carbs: 35, fat: 6, icon: "🍲" },
  { id: "msemen-miel", name: "Msemen con mantequilla y miel", portion: "1 unidad", kcal: 400, protein: 6.2, carbs: 57, fat: 17, icon: "🫓" },
  { id: "baghrir-miel", name: "Baghrir con mantequilla y miel", portion: "1 unidad", kcal: 210, protein: 3.6, carbs: 39, fat: 4.7, icon: "🥞" },
  { id: "batbout", name: "Batbout", portion: "1 unidad", kcal: 170, protein: 5.5, carbs: 34, fat: 1.2, icon: "🫓" },
  { id: "te-sin", name: "Té marroquí sin azúcar", portion: "1 vaso", kcal: 2, protein: 0, carbs: 0.5, fat: 0, icon: "🍵" },
  { id: "bissara", name: "Bissara", portion: "1 bol", kcal: 330, protein: 17, carbs: 40, fat: 12, icon: "🥣" },
  { id: "tajine-pollo", name: "Tajine de pollo con aceitunas", portion: "1 plato", kcal: 450, protein: 35, carbs: 12, fat: 28, icon: "🥘" },
  { id: "tajine-carne", name: "Tajine de carne con verduras", portion: "1 plato", kcal: 480, protein: 32, carbs: 25, fat: 27, icon: "🥘" },
  { id: "tajine-kefta", name: "Tajine de kefta con huevo", portion: "1 plato", kcal: 520, protein: 32, carbs: 12, fat: 38, icon: "🥘" },
  { id: "cuscus-pollo", name: "Cuscús con pollo y verduras", portion: "1 plato", kcal: 650, protein: 35, carbs: 85, fat: 18, icon: "🍛" },
  { id: "cuscus-carne", name: "Cuscús con carne y verduras", portion: "1 plato", kcal: 700, protein: 35, carbs: 85, fat: 24, icon: "🍛" },
  { id: "pastela", name: "Pastela de pollo", portion: "1 porción", kcal: 550, protein: 25, carbs: 45, fat: 30, icon: "🥧" },
  { id: "rfissa", name: "Rfissa", portion: "1 plato", kcal: 700, protein: 35, carbs: 70, fat: 30, icon: "🍲" },
  { id: "loubia", name: "Loubia (judías blancas)", portion: "1 plato", kcal: 380, protein: 18, carbs: 50, fat: 12, icon: "🫘" },
  { id: "adas", name: "Lentejas marroquíes", portion: "1 plato", kcal: 350, protein: 19, carbs: 50, fat: 8, icon: "🫘" },
  { id: "zaalouk", name: "Zaalouk", portion: "1 ración", kcal: 150, protein: 2.5, carbs: 12, fat: 11, icon: "🍆" },
  { id: "taktouka", name: "Taktouka", portion: "1 ración", kcal: 130, protein: 2, carbs: 10, fat: 9, icon: "🫑" },
  { id: "sardinas", name: "Sardinas con chermoula", portion: "1 ración", kcal: 300, protein: 30, carbs: 3, fat: 19, icon: "🐟" },
  { id: "sfenj", name: "Sfenj", portion: "1 unidad", kcal: 200, protein: 4, carbs: 25, fat: 9, icon: "🍩" },
  { id: "chebakia", name: "Chebakia", portion: "1 unidad", kcal: 140, protein: 2, carbs: 17, fat: 7, icon: "🍪" },
  { id: "amlou", name: "Amlou", portion: "1 cucharada", kcal: 120, protein: 3, carbs: 4, fat: 11, icon: "🥄", kind: "alimento" },
  { id: "datiles", name: "Dátiles", portion: "3 unidades", kcal: 200, protein: 1.5, carbs: 53, fat: 0.2, icon: "🌴", kind: "alimento" },
  { id: "aceitunas", name: "Aceitunas", portion: "10 unidades", kcal: 50, protein: 0.4, carbs: 1, fat: 5, icon: "🫒", kind: "alimento" },
];

/** Platos de siempre (uni, gym, fuera de casa). */
export const EVERYDAY: Preset[] = [
  { id: "huevos-revueltos", name: "Huevos revueltos (2 huevos)", portion: "1 plato", kcal: 200, protein: 13, carbs: 1.5, fat: 15, icon: "🍳" },
  { id: "tortilla-patatas", name: "Tortilla de patatas", portion: "1 porción", kcal: 300, protein: 10, carbs: 22, fat: 19, icon: "🍳" },
  { id: "pollo-arroz", name: "Pollo con arroz", portion: "1 plato", kcal: 550, protein: 40, carbs: 70, fat: 10, icon: "🍗" },
  { id: "pasta-tomate", name: "Pasta con tomate", portion: "1 plato", kcal: 520, protein: 16, carbs: 90, fat: 10, icon: "🍝" },
  { id: "ensalada-atun", name: "Ensalada de atún", portion: "1 plato", kcal: 300, protein: 25, carbs: 10, fat: 18, icon: "🥗" },
  { id: "lentejas", name: "Lentejas guisadas", portion: "1 plato", kcal: 380, protein: 22, carbs: 55, fat: 8, icon: "🫘" },
  { id: "bocadillo-pollo", name: "Bocadillo de pollo", portion: "1 unidad", kcal: 450, protein: 30, carbs: 50, fat: 12, icon: "🥪" },
  { id: "durum", name: "Dürüm / kebab de pollo", portion: "1 unidad", kcal: 650, protein: 35, carbs: 60, fat: 28, icon: "🌯" },
  { id: "yogur-avena", name: "Yogur griego con avena y fruta", portion: "1 bol", kcal: 350, protein: 20, carbs: 50, fat: 9, icon: "🥣" },
  { id: "batido-agua", name: "Batido de proteína con agua", portion: "1 vaso", kcal: 120, protein: 24, carbs: 3, fat: 1.5, icon: "🥤" },
  { id: "batido-leche", name: "Batido de proteína con leche", portion: "1 vaso", kcal: 250, protein: 30, carbs: 15, fat: 7, icon: "🥤" },
];

export const ICON_CHOICES = [
  "🍽️", "🫓", "🥖", "🍞", "🥞", "🍵", "☕", "🥛", "🍲", "🍜", "🥘", "🍛", "🍚", "🍝", "🥗", "🍳",
  "🍗", "🥩", "🐟", "🫘", "🥣", "🥪", "🌯", "🍕", "🍔", "🥤", "🍌", "🍎", "🍊", "🍇", "🥑", "🥜",
  "🍪", "🍩", "🍫", "🍯", "🧀", "🥔", "🍆", "🫑",
];

export const PORTION_CHOICES = ["1 plato", "1 unidad", "1 bol", "1 vaso", "1 ración", "1 cucharada", "100 g"];

/** Porciones que se ofrecen al apuntar. */
export const PORTION_STEPS = [0.5, 1, 1.5, 2, 3];

const ICON_RULES: [RegExp, string][] = [
  [/pollo|pavo/i, "🍗"], [/huevo|clara/i, "🥚"], [/atún|salmón|merluza|bacalao/i, "🐟"], [/gamba/i, "🍤"],
  [/ternera|cerdo/i, "🥩"], [/lenteja|garbanzo|judías cocidas|guisante/i, "🫘"], [/tofu|mantequilla/i, "🧈"],
  [/leche/i, "🥛"], [/yogur/i, "🥣"], [/queso/i, "🧀"], [/plátano/i, "🍌"], [/manzana/i, "🍎"], [/pera/i, "🍐"],
  [/naranja|mandarina/i, "🍊"], [/kiwi/i, "🥝"], [/fresa/i, "🍓"], [/arándano/i, "🫐"], [/uva/i, "🍇"],
  [/sandía/i, "🍉"], [/melón/i, "🍈"], [/piña/i, "🍍"], [/melocotón/i, "🍑"], [/cereza/i, "🍒"], [/aguacate/i, "🥑"],
  [/mango/i, "🥭"], [/tomate/i, "🍅"], [/lechuga|espinaca|rúcula/i, "🥬"], [/pepino/i, "🥒"], [/pimiento/i, "🫑"],
  [/zanahoria/i, "🥕"], [/cebolla/i, "🧅"], [/ajo/i, "🧄"], [/brócoli|coliflor/i, "🥦"], [/champiñ/i, "🍄"],
  [/maíz/i, "🌽"], [/patatas fritas/i, "🍟"], [/patata/i, "🥔"], [/boniato/i, "🍠"], [/calabacín|berenjena|espárrago|judías verdes/i, "🥒"],
  [/arroz/i, "🍚"], [/pasta/i, "🍝"], [/avena|cereales|quinoa/i, "🥣"], [/pan|tostada/i, "🍞"], [/galleta/i, "🍪"],
  [/almendra|nuez|nueces|avellana|pistacho|cacahuete|chía/i, "🥜"], [/aceite|mayonesa/i, "🫒"], [/café/i, "☕"],
  [/té/i, "🍵"], [/zumo/i, "🧃"], [/refresco|cola/i, "🥤"], [/pizza/i, "🍕"], [/hamburguesa/i, "🍔"],
  [/bocadillo/i, "🥪"], [/ensalada/i, "🥗"], [/sushi/i, "🍣"], [/chocolate/i, "🍫"], [/helado/i, "🍨"],
  [/croissant/i, "🥐"], [/magdalena/i, "🧁"], [/miel/i, "🍯"], [/cerveza|vino/i, "🥤"],
];

export function iconFor(name: string): string {
  for (const [re, icon] of ICON_RULES) if (re.test(name)) return icon;
  return "🍽️";
}

/** "Pollo a la plancha (100g)" → { name: "Pollo a la plancha", portion: "100g" } */
export function splitPortion(full: string): { name: string; portion: string } {
  const m = full.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (m) return { name: m[1], portion: m[2] };
  return { name: full, portion: "1 ración" };
}

function fromPreset(p: Preset, group: DishGroup): Dish {
  return {
    key: `p:${p.id}`, name: p.name, portion: p.portion, kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat,
    icon: p.icon, kind: p.kind ?? "plato", group, entryName: p.name, presetId: p.id,
  };
}

function fromDb(f: Food): Dish {
  const { name, portion } = splitPortion(f.name);
  return {
    key: `a:${f.name}`, name, portion, kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat,
    icon: iconFor(f.name), kind: "alimento", group: "alimentos", entryName: f.name,
  };
}

function fromCustom(c: CustomFood): Dish {
  const split = c.portion ? { name: c.name, portion: c.portion } : splitPortion(c.name);
  return {
    key: c.presetId ? `p:${c.presetId}` : `c:${c.id}`,
    name: split.name, portion: split.portion,
    kcal: c.kcal, protein: c.protein, carbs: c.carbs, fat: c.fat,
    icon: c.icon ?? iconFor(c.name), photo: c.photo,
    kind: c.kind ?? "plato", group: c.presetId ? presetGroup(c.presetId) : "tuyos",
    entryName: c.name, customId: c.id, presetId: c.presetId,
  };
}

function presetGroup(id: string): DishGroup {
  return MOROCCAN.some((p) => p.id === id) ? "marroqui" : "siempre";
}

/** Todo el catálogo. Una versión tuya de un plato típico sustituye al original. */
export function buildCatalog(customFoods: CustomFood[]): Dish[] {
  const overrides = new Map(customFoods.filter((c) => c.presetId).map((c) => [c.presetId!, c]));
  const own = customFoods.filter((c) => !c.presetId).map(fromCustom);
  const presets = [
    ...MOROCCAN.map((p) => (overrides.has(p.id) ? fromCustom(overrides.get(p.id)!) : fromPreset(p, "marroqui"))),
    ...EVERYDAY.map((p) => (overrides.has(p.id) ? fromCustom(overrides.get(p.id)!) : fromPreset(p, "siempre"))),
  ];
  return [...own, ...presets, ...FOOD_DB.map(fromDb)];
}

export const fmtPortion = (n: number) =>
  n === 0.5 ? "½" : n === 1.5 ? "1½" : n === 2.5 ? "2½" : String(n);

/** Lo que se apunta en el día para n porciones: enteras como entradas repetidas (así se
 *  agrupan como siempre, "×2") y la media porción como una entrada aparte "½ …". */
export function entriesFor(d: Dish, n: number): { entry: Omit<FoodEntry, "id">; count: number }[] {
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  const base = { kcal: d.kcal, protein: d.protein, carbs: d.carbs, fat: d.fat };
  const out: { entry: Omit<FoodEntry, "id">; count: number }[] = [];
  if (whole > 0) out.push({ entry: { name: d.entryName, ...base }, count: whole });
  if (half) {
    const r = (x: number) => Math.round(x * 5) / 10;
    out.push({
      entry: { name: `½ ${d.entryName}`, kcal: Math.round(d.kcal / 2), protein: r(d.protein), carbs: r(d.carbs), fat: r(d.fat) },
      count: 1,
    });
  }
  return out;
}

/** Normaliza para buscar sin tildes. */
export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
