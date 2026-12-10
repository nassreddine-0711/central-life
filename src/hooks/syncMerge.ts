/* ============================================================
   Cómo se unen los datos de dos aparatos (móvil y ordenador).

   - mergeData(server, local): unión "sin perder nada". Se usa cuando no se
     sabe qué había antes (p. ej. al abrir la app con cambios sin subir).
     Su pega: lo borrado en un lado vuelve a aparecer si el otro lo tenía.
   - merge3(base, server, local): unión a tres bandas. "base" es lo último
     que este aparato vio en el servidor. Así se sabe qué ha cambiado cada
     lado: lo que borraste aquí no vuelve, lo que se borró en el otro aparato
     tampoco, y un campo que cambiaste aquí no lo pisa una copia vieja.
============================================================ */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

function isIdArray(v: unknown): v is { id: string }[] {
  return Array.isArray(v) && v.every((x) => x && typeof x === "object" && typeof (x as { id?: unknown }).id === "string");
}

/** Igualdad profunda. Un campo ausente y uno con valor undefined cuentan como iguales;
 *  el orden de las claves de un objeto no importa (la base de datos las reordena). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) if (!deepEqual(a[k], b[k])) return false;
    return true;
  }
  return false;
}

/** Une dos versiones SIN PERDER NADA, recursivamente:
 *   - listas de objetos con id: por cada id que esté en ambos lados, se funden sus campos;
 *     los elementos que solo existen en un lado se conservan siempre.
 *   - listas de valores simples (p. ej. categorías): unión sin duplicados.
 *   - objetos normales: se funde cada campo por separado (recursivamente).
 *   - valores sueltos (texto, número…): gana lo local. */
export function mergeData<T>(server: T, local: T): T {
  if (Array.isArray(server) && Array.isArray(local)) {
    if (isIdArray(server) && isIdArray(local)) {
      const serverById = new Map<string, unknown>();
      server.forEach((x) => serverById.set(x.id, x));
      const localIds = new Set(local.map((x) => x.id));
      const merged = local.map((x) => {
        const s = serverById.get(x.id);
        return s !== undefined ? mergeData(s, x) : x;
      });
      const onlyServer = server.filter((x) => !localIds.has(x.id));
      return [...merged, ...onlyServer] as unknown as T;
    }
    const out: unknown[] = [...local];
    server.forEach((x) => { if (!out.some((y) => JSON.stringify(y) === JSON.stringify(x))) out.push(x); });
    return out as unknown as T;
  }
  if (isObj(server) && isObj(local)) {
    const keys = new Set([...Object.keys(server), ...Object.keys(local)]);
    const out: Obj = {};
    keys.forEach((k) => {
      const sv = server[k], lv = local[k];
      out[k] = sv === undefined ? lv : lv === undefined ? sv : mergeData(sv, lv);
    });
    return out as T;
  }
  return local;
}

/** Unión a tres bandas (ver arriba). Si no hay base, hace la unión sin pérdidas de siempre. */
export function merge3<T>(base: T | undefined, server: T, local: T): T {
  if (base === undefined) return mergeData(server, local);
  return m3(base, server, local) as T;
}

function m3(base: unknown, server: unknown, local: unknown): unknown {
  // Si un lado no ha cambiado respecto a la base, vale lo que diga el otro.
  if (deepEqual(local, base)) return server;
  if (deepEqual(server, base)) return local;
  if (deepEqual(server, local)) return local;

  // Los dos han cambiado.
  if (isIdArray(local) && isIdArray(server)) {
    const b = new Map((isIdArray(base) ? base : []).map((x) => [x.id, x] as const));
    const s = new Map(server.map((x) => [x.id, x] as const));
    const l = new Set(local.map((x) => x.id));
    const out: unknown[] = [];
    for (const x of local) {
      const sx = s.get(x.id);
      const bx = b.get(x.id);
      if (sx !== undefined) out.push(m3(bx, sx, x));
      else if (bx === undefined) out.push(x);                 // nuevo aquí
      else if (!deepEqual(x, bx)) out.push(x);                // borrado allí, pero cambiado aquí: se guarda
      // si no: borrado en el otro aparato → fuera
    }
    for (const sx of server) {
      if (l.has(sx.id)) continue;
      const bx = b.get(sx.id);
      if (bx === undefined) out.push(sx);                     // nuevo en el otro aparato
      else if (!deepEqual(sx, bx)) out.push(sx);              // borrado aquí, pero cambiado allí: se guarda
      // si no: borrado aquí → fuera
    }
    return out;
  }

  if (Array.isArray(local) && Array.isArray(server)) {
    const b = Array.isArray(base) ? base : [];
    const has = (list: unknown[], v: unknown) => list.some((y) => deepEqual(y, v));
    const out: unknown[] = [];
    for (const x of local) if (has(server, x) || !has(b, x)) out.push(x);
    for (const x of server) if (!has(local, x) && !has(b, x) && !has(out, x)) out.push(x);
    return out;
  }

  if (isObj(local) && isObj(server)) {
    const b = isObj(base) ? base : {};
    const keys = new Set([...Object.keys(local), ...Object.keys(server)]);
    const out: Obj = {};
    keys.forEach((k) => {
      const v = m3(b[k], server[k], local[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }

  // Valores sueltos cambiados en los dos lados: gana lo de este aparato.
  return local;
}
