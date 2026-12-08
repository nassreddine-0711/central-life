/* Carpetas fijas del Archivo: "Ideas para el futuro" y "Enlaces y referencias".
   No se crean solas al abrir la app (para no duplicarlas entre el móvil y el ordenador):
   se crean la primera vez que hacen falta. */
import { useCallback } from "react";
import { useCerebro } from "./CerebroContext";
import type { ApunteFolder } from "./types";

export const IDEAS_FOLDER = "Ideas para el futuro";
export const LINKS_FOLDER = "Enlaces y referencias";
/** Carpeta "virtual" con las notas tomadas desde la Biblioteca (libros, pelis, hitos). */
export const BIBLIO_NODE = "__biblioteca";

const norm = (s: string) => s.trim().toLowerCase();

export function findRootFolder(folders: ApunteFolder[], ...names: string[]): ApunteFolder | undefined {
  const wanted = names.map(norm);
  for (const w of wanted) {
    const f = folders.find((x) => !x.parentId && !x.projectId && norm(x.name) === w);
    if (f) return f;
  }
  return undefined;
}

export const isSpecialFolder = (f?: ApunteFolder) =>
  !!f && !f.parentId && !f.projectId && [norm(IDEAS_FOLDER), norm(LINKS_FOLDER)].includes(norm(f.name));

/** Devuelve el id de la carpeta fija, creándola si no existe. La antigua carpeta "Ideas"
 *  (la que creaba la revisión semanal) pasa a llamarse "Ideas para el futuro". */
export function useFixedFolders() {
  const { apunteFolders, addApunteFolder, renameApunteFolder } = useCerebro();

  const ensureIdeas = useCallback(() => {
    const full = findRootFolder(apunteFolders, IDEAS_FOLDER);
    if (full) return full.id;
    const old = findRootFolder(apunteFolders, "Ideas");
    if (old) { renameApunteFolder(old.id, IDEAS_FOLDER); return old.id; }
    return addApunteFolder(IDEAS_FOLDER, null).id;
  }, [apunteFolders, addApunteFolder, renameApunteFolder]);

  const ensureLinks = useCallback(() => {
    const f = findRootFolder(apunteFolders, LINKS_FOLDER, "Enlaces", "Referencias");
    return f ? f.id : addApunteFolder(LINKS_FOLDER, null).id;
  }, [apunteFolders, addApunteFolder]);

  return { ensureIdeas, ensureLinks };
}
