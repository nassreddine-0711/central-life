import { useEffect, useRef, useCallback, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/AuthContext";
import { toast } from "sonner";
import { deepEqual, merge3, mergeData } from "./syncMerge";

/* ============================================================
   Sincronización con Supabase pensada para NO perder datos.

   - Lo local se guarda al instante en el navegador (lo hace cada contexto);
     en Supabase se guarda a los pocos cientos de ms de cada cambio, y de
     inmediato al ocultar/cerrar la pestaña o salir de la pantalla.
   - Si quedan cambios sin subir (pestaña cerrada, sin red…), se recuerdan
     en el navegador ("pendiente"). En la siguiente carga NO se descartan:
     se unen con lo que haya en el servidor.
   - Si la carga inicial falla, NO se guarda nada hasta cargar bien (antes un
     fallo de red dejaba guardar un estado vacío encima de los datos reales).
   - Si otro dispositivo/pestaña guardó entre medias, se unen ambas versiones
     a tres bandas (ver syncMerge.ts): lo borrado no vuelve y una copia vieja
     no pisa lo que se cambió en el otro aparato.
   - Al volver a la app (o cada 2 minutos con ella abierta) se trae lo último del
     servidor, para no trabajar sobre una copia vieja.
   - Devuelve { ready }: true cuando ya se ha cargado lo del servidor.
============================================================ */

const SAVE_DELAY_MS = 400;
const RETRY_DELAY_MS = 4000;
const PULL_EVERY_MS = 120_000;

const pendingKey = (userId: string, module: string) => `sync-pending:${userId}:${module}`;
function readPending(key: string) {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}
function writePending(key: string, on: boolean) {
  try { if (on) localStorage.setItem(key, "1"); else localStorage.removeItem(key); } catch { /* sin espacio / modo privado */ }
}

// Red de seguridad extra: antes de sobrescribir lo que hay en el servidor, guarda una copia
// de lo que había justo antes en este navegador (fuera de Supabase). No sustituye al fundido
// sin pérdida de arriba, pero da un "por si acaso" offline ante cualquier fallo que no se
// haya previsto. Limitado a payloads pequeños para no arriesgar quedarse sin espacio local.
const BACKUP_MAX_PER_MODULE = 5;
const BACKUP_MAX_BYTES = 300_000;
function backupKey(userId: string, module: string) { return `sync-backup:${userId}:${module}`; }
function pushBackup(userId: string, module: string, prevServerData: unknown) {
  try {
    const json = JSON.stringify(prevServerData);
    if (!json || json.length > BACKUP_MAX_BYTES) return;
    const key = backupKey(userId, module);
    const raw = localStorage.getItem(key);
    const list: { at: string; data: unknown }[] = raw ? JSON.parse(raw) : [];
    list.push({ at: new Date().toISOString(), data: prevServerData });
    while (list.length > BACKUP_MAX_PER_MODULE) list.shift();
    localStorage.setItem(key, JSON.stringify(list));
  } catch { /* localStorage lleno o modo privado: la copia es solo un extra, no pasa nada */ }
}

export interface SyncOptions<T> {
  /** Dice si un valor es solo el contenido "de ejemplo"/vacío inicial. Evita que un dato de relleno
   *  pise (o sea pisado por) los datos reales que existen en otro sitio. */
  isDefault?: (v: T) => boolean;
}

export function useSupabaseSync<T>(
  module: string,
  value: T,
  setValue: (v: T) => void,
  options?: SyncOptions<T>
): { ready: boolean } {
  const { user, loading } = useAuth();
  const userId = user?.id;
  const [ready, setReady] = useState(false);

  const initialized = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  const setValueRef = useRef(setValue);
  setValueRef.current = setValue;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const mountValueRef = useRef(value);
  const mountJsonRef = useRef<string | null>(null);
  const dirtyBeforeLoadRef = useRef(false); // el usuario/la app cambió algo mientras cargaba
  const versionRef = useRef(0);             // cuenta de cambios locales
  const stampRef = useRef<string | null>(null); // updated_at de la última versión del servidor que conocemos
  const runningRef = useRef(false);
  const againRef = useRef(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Lo último que este aparato sabe que hay en el servidor (para unir a tres bandas). */
  const baseRef = useRef<T | undefined>(undefined);
  /** Valor que acaba de llegar del servidor: al verlo pasar no hay que volver a subirlo. */
  const externalRef = useRef<{ v: unknown } | null>(null);

  /** Pone en pantalla lo que viene del servidor sin marcarlo como cambio propio. */
  const applyFromServer = useCallback((data: T) => {
    externalRef.current = { v: data };
    valueRef.current = data;
    setValueRef.current(data);
    try { localStorage.setItem(module, JSON.stringify(data)); } catch { /* espejo opcional */ }
  }, [module]);

  /** Sube la versión más reciente. Une con el servidor si alguien más guardó entre medias. */
  const persist = useCallback(async () => {
    if (!userId) return;
    const key = pendingKey(userId, module);

    // Espejo en localStorage para el módulo de Versiones/Snapshots.
    try { localStorage.setItem(module, JSON.stringify(valueRef.current)); } catch (e) {
      console.error("Error al guardar espejo en localStorage para", module, e);
    }

    const { data: cur } = await supabase
      .from("user_data")
      .select("data, updated_at")
      .eq("user_id", userId)
      .eq("module", module)
      .maybeSingle();

    // Tomamos lo más reciente DESPUÉS de la espera, por si se ha seguido escribiendo.
    let toSave = valueRef.current;
    if (cur && cur.data !== null && cur.data !== undefined) {
      pushBackup(userId, module, cur.data); // por si acaso, antes de tocar lo que había
      const changedElsewhere =
        stampRef.current === null || new Date(cur.updated_at).getTime() !== new Date(stampRef.current).getTime();
      if (changedElsewhere) {
        const local = valueRef.current;
        toSave = merge3(baseRef.current, cur.data as T, local);
        if (!deepEqual(toSave, local)) applyFromServer(toSave);
      }
    }
    const version = versionRef.current;
    const stampSent = new Date().toISOString();

    const { data: up, error } = await supabase
      .from("user_data")
      .upsert(
        { user_id: userId, module, data: toSave as Json, updated_at: stampSent },
        { onConflict: "user_id,module" }
      )
      .select("updated_at")
      .maybeSingle();

    if (error) throw error;

    let stamp = up?.updated_at ?? null;
    if (!stamp) {
      const { data: after } = await supabase
        .from("user_data").select("updated_at").eq("user_id", userId).eq("module", module).maybeSingle();
      stamp = after?.updated_at ?? stampSent;
    }
    stampRef.current = stamp;
    baseRef.current = toSave;
    if (versionRef.current === version) writePending(key, false);
  }, [userId, module, applyFromServer]);

  const flush = useCallback(async () => {
    if (!userId || !initialized.current) return;
    if (runningRef.current) { againRef.current = true; return; }
    runningRef.current = true;
    try {
      do {
        againRef.current = false;
        await persist();
      } while (againRef.current);
    } catch (e) {
      console.error(`Error saving module ${module} to Supabase:`, e);
      toast.error("Error de sincronización", {
        description: `No se pudieron guardar los datos de ${module}. Se reintentará solo; tus cambios siguen guardados en este navegador.`,
      });
      if (retryTimeout.current) clearTimeout(retryTimeout.current);
      retryTimeout.current = setTimeout(() => { void flushRef.current(); }, RETRY_DELAY_MS);
    } finally {
      runningRef.current = false;
    }
  }, [userId, module, persist]);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  // Carga inicial desde Supabase
  useEffect(() => {
    if (initialized.current) return;
    if (!userId) {
      if (!loading) setReady(true); // sin sesión: solo local
      return;
    }
    let cancelled = false;
    const key = pendingKey(userId, module);

    const attempt = async () => {
      const { data, error } = await supabase
        .from("user_data")
        .select("data, updated_at")
        .eq("user_id", userId)
        .eq("module", module)
        .maybeSingle();
      if (cancelled) return;

      if (error) {
        // No inicializamos: mientras no carguemos bien, NO se guarda nada (así no se pisa lo del servidor).
        console.error(`Error loading module ${module} from Supabase:`, error);
        retryTimeout.current = setTimeout(attemptSafe, RETRY_DELAY_MS);
        return;
      }

      const local = valueRef.current;
      const localNewer = dirtyBeforeLoadRef.current || readPending(key);
      stampRef.current = data?.updated_at ?? null;
      const serverData = data?.data as T | null | undefined;
      if (serverData !== null && serverData !== undefined) baseRef.current = serverData;

      if (serverData === null || serverData === undefined) {
        initialized.current = true;
        setReady(true);
        // El servidor aún no tiene nada de este módulo: se sube lo local (así nace la copia en la nube).
        const placeholder = optionsRef.current?.isDefault?.(local) ?? false;
        if (localNewer || (!placeholder && !(Array.isArray(local) && local.length === 0))) {
          versionRef.current += 1;
          writePending(key, true);
          void flushRef.current();
        }
        return;
      }

      // Si lo del servidor es solo contenido de relleno y lo local son datos reales, mandan los reales.
      const isDef = optionsRef.current?.isDefault;
      const localIsPlaceholder = !!isDef && isDef(local);
      const localBeatsPlaceholder = !!isDef && isDef(serverData) && !localIsPlaceholder;

      // Un "pendiente" puede haber quedado marcado de una sesión anterior que se cerró a
      // medias (pestaña cerrada de golpe, sin red…) ANTES de que este módulo llegara a
      // cargar nada: en ese caso "local" no es más que el estado inicial de ejemplo, no un
      // cambio real que haya que subir. Si lo tratáramos como "más nuevo" lo pisaríamos
      // sobre tus datos reales del servidor. Así que un pendiente así solo cuenta si lo
      // local no es, según el propio módulo, puro contenido de relleno.
      const trustLocal = (localNewer && !localIsPlaceholder) || localBeatsPlaceholder;

      if (trustLocal) {
        // Hay cambios locales sin subir: se unen con el servidor, nunca se descartan.
        const merged = mergeData(serverData, local);
        valueRef.current = merged;
        setValueRef.current(merged);
        initialized.current = true;
        setReady(true);
        versionRef.current += 1;
        writePending(key, true);
        void flushRef.current();
      } else {
        initialized.current = true;
        applyFromServer(serverData);
        setReady(true);
        // Esa marca de "pendiente" no correspondía a nada real: se limpia para no
        // arrastrarla a la próxima carga.
        if (localNewer) writePending(key, false);
      }
    };

    // Un fallo de red también lanza excepción: reintentamos sin inicializar (no se guarda nada hasta cargar bien).
    const attemptSafe = async () => {
      try { await attempt(); } catch (e) {
        if (cancelled) return;
        console.error(`Error loading module ${module} from Supabase:`, e);
        retryTimeout.current = setTimeout(attemptSafe, RETRY_DELAY_MS);
      }
    };

    void attemptSafe();
    return () => {
      cancelled = true;
      if (retryTimeout.current) clearTimeout(retryTimeout.current);
    };
  }, [userId, loading, module, applyFromServer]);

  // Cada cambio: se marca como pendiente y se guarda enseguida.
  useEffect(() => {
    if (value === mountValueRef.current) return;
    if (externalRef.current) {
      // Si es justo lo que acaba de llegar del servidor, no es un cambio nuestro.
      const ext = externalRef.current.v;
      externalRef.current = null;
      if (deepEqual(value, ext)) return;
    }
    if (!initialized.current) {
      // Solo cuenta como "cambio" si cambia el CONTENIDO (no basta con que sea un objeto nuevo).
      try {
        if (mountJsonRef.current === null) mountJsonRef.current = JSON.stringify(mountValueRef.current);
        if (JSON.stringify(value) !== mountJsonRef.current) dirtyBeforeLoadRef.current = true;
      } catch { dirtyBeforeLoadRef.current = true; }
      return;
    }
    versionRef.current += 1;
    if (userId) writePending(pendingKey(userId, module), true);
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => { saveTimeout.current = null; void flushRef.current(); }, SAVE_DELAY_MS);
  }, [value, userId, module]);

  // Guardar ya al ocultar/cerrar la pestaña o salir de la pantalla.
  useEffect(() => {
    if (!userId) return;
    const key = pendingKey(userId, module);
    const flushNow = () => {
      if (saveTimeout.current) { clearTimeout(saveTimeout.current); saveTimeout.current = null; }
      if (initialized.current && readPending(key)) void flushRef.current();
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") flushNow(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushNow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushNow);
      flushNow(); // al desmontar
    };
  }, [userId, module]);

  // Traer lo último del servidor al volver a la app, al recuperar la red y cada 2 minutos.
  // Así un móvil que estaba en segundo plano no trabaja sobre una copia vieja.
  useEffect(() => {
    if (!userId) return;
    const key = pendingKey(userId, module);
    let busy = false;
    const pull = async () => {
      if (busy || !initialized.current || runningRef.current) return;
      if (document.visibilityState !== "visible") return;
      busy = true;
      try {
        const v0 = versionRef.current;
        const { data, error } = await supabase
          .from("user_data")
          .select("data, updated_at")
          .eq("user_id", userId)
          .eq("module", module)
          .maybeSingle();
        if (error || !data || data.data === null || data.data === undefined) return;
        const same = stampRef.current !== null
          && new Date(data.updated_at).getTime() === new Date(stampRef.current).getTime();
        if (same) return;
        const pendingHere = versionRef.current !== v0 || readPending(key) || saveTimeout.current !== null || runningRef.current;
        if (pendingHere) {
          // Hay cambios nuestros sin subir: al guardar se unen con lo del servidor.
          void flushRef.current();
          return;
        }
        baseRef.current = data.data as T;
        stampRef.current = data.updated_at;
        if (!deepEqual(data.data, valueRef.current)) applyFromServer(data.data as T);
      } catch { /* sin red: ya se intentará */ } finally {
        busy = false;
      }
    };
    const onVisible = () => { if (document.visibilityState === "visible") void pull(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);
    const timer = setInterval(() => void pull(), PULL_EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("online", onVisible);
      clearInterval(timer);
    };
  }, [userId, module, applyFromServer]);

  return { ready };
}

type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]
