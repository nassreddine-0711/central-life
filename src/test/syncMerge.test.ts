import { describe, expect, it } from "vitest";
import { deepEqual, merge3, mergeData } from "@/hooks/syncMerge";

const t = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: id, done: false, ...extra });

describe("merge3", () => {
  it("lo borrado en este aparato no vuelve aunque el otro haya guardado otra cosa", () => {
    const base = [t("a"), t("b"), t("c")];
    const local = [t("a"), t("c")];                       // borré b aquí
    const server = [t("a"), t("b"), t("c", { done: true })]; // el otro marcó c
    expect(merge3(base, server, local)).toEqual([t("a"), t("c", { done: true })]);
  });

  it("lo borrado en el otro aparato no lo resucita una copia vieja", () => {
    const base = [t("a"), t("b")];
    const server = [t("a")];                              // borrado allí
    const local = [t("a", { done: true }), t("b")];       // aquí solo marqué a
    expect(merge3(base, server, local)).toEqual([t("a", { done: true })]);
  });

  it("una copia vieja no pisa un cambio hecho en el otro aparato", () => {
    const base = [t("a")];
    const server = [t("a", { title: "nuevo" })];
    const local = [t("a"), t("x")];                       // aquí no toqué a, añadí x
    expect(merge3(base, server, local)).toEqual([t("a", { title: "nuevo" }), t("x")]);
  });

  it("quitar un campo aquí (p. ej. tipo de fecha) se respeta", () => {
    const base = [t("a", { eventType: "examen" })];
    const server = [t("a", { eventType: "examen" }), t("z")];
    const local = [t("a")];
    expect(merge3(base, server, local)).toEqual([t("a"), t("z")]);
  });

  it("si se cambia el mismo campo en los dos, gana este aparato", () => {
    const base = { n: 1, list: ["x"] };
    expect(merge3(base, { n: 2, list: ["x", "y"] }, { n: 3, list: ["x"] })).toEqual({ n: 3, list: ["x", "y"] });
  });

  it("listas simples: quitar aquí y añadir allí", () => {
    expect(merge3(["a", "b"], ["a", "b", "c"], ["a"])).toEqual(["a", "c"]);
  });

  it("objetos por fecha (dia_log): cada día se une por separado", () => {
    const base = { "2026-12-01": { prayers: ["fajr"] } };
    const server = { "2026-12-01": { prayers: ["fajr", "dhuhr"] }, "2026-12-02": { badDay: true } };
    const local = { "2026-12-01": { prayers: ["fajr"], comerBien: true } };
    expect(merge3(base, server, local)).toEqual({
      "2026-12-01": { prayers: ["fajr", "dhuhr"], comerBien: true },
      "2026-12-02": { badDay: true },
    });
  });

  it("sin base, une sin perder nada (como antes)", () => {
    expect(merge3(undefined, [t("a"), t("b")], [t("a")])).toEqual(mergeData([t("a"), t("b")], [t("a")]));
  });

  it("borrado allí pero cambiado aquí: se conserva", () => {
    const base = [t("a")];
    expect(merge3(base, [], [t("a", { done: true })])).toEqual([t("a", { done: true })]);
  });
});

describe("deepEqual", () => {
  it("ignora el orden de claves y los undefined", () => {
    expect(deepEqual({ a: 1, b: undefined, c: [1, { x: 1, y: 2 }] }, { c: [1, { y: 2, x: 1 }], a: 1 })).toBe(true);
    expect(deepEqual({ a: 1 }, { a: 2 })).toBe(false);
  });
});
