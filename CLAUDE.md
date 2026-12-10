# central-life — Notas para Claude

Resumen del proyecto para no tener que re-analizar la estructura en cada sesión.
Actualízalo cuando cambie algo estructural importante (nuevas features, cambio de stack, etc.).

## Qué es

App personal de "gestión de vida" (roadmap de objetivos, salud, finanzas, viajes,
notas/segundo cerebro). Nombre interno del manifest PWA: "My Life NB". Generada
originalmente con **Lovable** (quedan restos: `.lovable/plan.md`, `lovable-tagger`
en devDependencies, el `package.json` se llama `vite_react_shadcn_ts`).

- Repo: https://github.com/nassreddine-0711/central-life
- Carpeta local: `C:\Users\nasse\central-life`
- Owner del proyecto: org.docc@gmail.com

## Stack

- **Build**: Vite 5 + React 18 + TypeScript, plugin `@vitejs/plugin-react-swc`.
- **UI**: shadcn/ui (componentes en `src/components/ui/*`, generados, normalmente
  no se tocan a mano salvo necesidad puntual) + Tailwind CSS + `tailwindcss-animate`
  + `framer-motion` para animaciones.
- **Routing**: `react-router-dom` (rutas en `src/App.tsx`).
- **Estado/datos**: React Context por feature (ver abajo) + `@tanstack/react-query`.
- **Backend**: Supabase (`@supabase/supabase-js`, cliente en
  `src/integrations/supabase/client.ts`, project_id en `supabase/config.toml` =
  `lxjqhkshnxdtxredtpla`). Auth propio vía `AuthContext`.
- **PWA**: `vite-plugin-pwa`, manifest e iconos en `public/`, cache de red para
  Supabase con `NetworkFirst`.
- **Gráficos/3D**: `recharts` (gráficas), `three` + `@react-three/fiber` + `@react-three/drei`
  (usado en `Globe3D.tsx` de Viajes).
- **Tests**: `vitest` + Testing Library (`src/test/`).
- **Lint**: ESLint (`eslint.config.js`).
- **Gestor de paquetes**: hay `bun.lockb` Y `package-lock.json`. El usuario no
  sabe cuál usa (todo generado con IA/Lovable). No hay CI (`.github` no existe)
  que lo aclare. Como no es crítico, usar **npm** por defecto (`npm install` /
  `npm run dev`) salvo que se compruebe que tiene bun instalado — es la opción
  más compatible y no rompe nada si en algún momento se decide fijar una sola.

## Despliegue

- **Vercel** (`vercel.json` con rewrite SPA a `index.html`). Cada push a la rama
  desplegada en Vercel se publica automáticamente → por eso conviene trabajar
  siempre en rama + PR, nunca commitear directo a `main`.
- Build: `npm run build` (o `bun run build`) → Vite genera estático en `dist/`.
- Dev local: `npm run dev` (puerto 8080, host `::`).

## Estructura de carpetas

```
src/
  App.tsx            # rutas + providers anidados (orden importa)
  main.tsx           # entry point
  components/        # layout compartido (AppLayout, AppSidebar, ThemeToggle...)
  components/ui/      # shadcn/ui — generados, no tocar salvo necesidad
  config/nav.ts       # items del menú lateral (título, url, icono) + TARGET_DATE (sin uso, ver abajo)
  pages/              # una página por sección, montadas en App.tsx
  features/           # lógica y componentes de cada módulo, con su propio Context
  hooks/              # hooks genéricos (use-mobile, use-toast, useSupabaseSync)
  integrations/supabase/  # cliente y types de Supabase
  lib/utils.ts        # helper cn() de clases (shadcn)
  test/               # setup y ejemplo de vitest
supabase/config.toml  # solo project_id
.lovable/plan.md       # último plan de refactor generado por Lovable (histórico,
                        # puede no reflejar el estado actual del código)
```

## Sistema diario (menú principal, desde dic 2026)

El menú (`nav.ts`) ya solo muestra 4 pantallas pensadas para el día a día; el resto
de secciones siguen existiendo igual y se abren desde **Más**:

| Menú    | Ruta       | Página              | Qué hace |
|---|---|---|---|
| Ahora   | `/ahora`   | `pages/Ahora.tsx`   | Una sola cosa: el rezo de ahora y la tarea que toca. `/` redirige aquí. |
| Hoy     | `/hoy`     | `pages/Hoy.tsx`     | El día en 4 tramos marcados por los rezos (usa `Task.dayPart`). |
| Bandeja | `/bandeja` | `pages/Bandeja.tsx` | Captura rápida (tareas con `inbox: true`) y pasar a Hoy. |
| Más     | `/mas`     | `pages/Mas.tsx`     | Accesos a Second Brain (`?tab=`), Salud, Viajes, Finanzas, etc. |

- Lógica en `src/features/dia/`: `prayerTimes.ts` (cálculo propio de los rezos de
  Barcelona, método Liga Mundial Musulmana, verificado contra la librería `adhan`),
  `dayParts.ts` (tramos), `DiaContext.tsx` (rezos marcados, día mínimo, día malo;
  módulo Supabase `dia_log`), `components.tsx`.
- Las ventanas de tareas/notas (`TaskDialog`, `NoteSheet`, `QuickCaptureDrawer`) se
  montan ahora en `AppLayout` para que funcionen en todas las pantallas.
- **Planificador** (`/planificador`, `pages/Planificador.tsx` + `features/dia/planner/`): semanas x 4 tramos,
  bloques agrupados por proyecto (cada asignatura es un proyecto), fechas clave = tareas `kind: "event"`
  con `eventType` (examen/entrega/presentacion) que colorean el día; días libres; arrastrar con @dnd-kit.
- **Semana tipo** (`features/dia/semanaTipo.ts`, módulo `semana_tipo`): bloques fijos que salen en Hoy y
  en el Planificador. Sustituye a la cuadrícula de `RutinasPanel` (su código y datos siguen, sin mostrarse).
- **Bandeja / Inbox general** (`features/dia/inbox.ts`): misma lista de tareas `inbox: true`; lo que lleva
  7 días (desde `inboxAt` o `createdAt`) o tiene `inboxKind: "general"` va al Inbox general (`/inbox`).
  Revisión semanal cosa a cosa en `/revision` (marca `reviewDone` en `dia_log`).
- Agua y movimiento del día mínimo se conectan con Salud (`useHealth().setGlassesOn`, `getDayStats`).
- Second Brain ya no tiene pestañas: `/cerebro` redirige; Proyectos, Biblioteca y Archivo tienen ruta
  propia. `AccionEnfoquePanel`, `DayView` y `RutinasPanel` quedan sin usar (datos intactos).
- **Rumbo** (`/rumbo`, `pages/Rumbo.tsx` + `features/rumbo/`): una página para la motivación con
  Sueños (`SuenosPanel`, mega contador), proyectos en curso con progreso y diario (`ProjectUpdate` con
  `photos` comprimidas), logros, "tu yo de hace unos meses" y la línea temporal. Proyectos (`/proyectos`)
  queda solo con el kanban; `?p=<id>` abre un proyecto. `ProjectModal` (exportado) tiene 4 pestañas:
  Resumen (con Objetivos, y Presupuesto/Tiempo plegados), Tareas, Diario (con Retrospectiva), Notas.
- **Evolución temporal**: las fotos viven en `features/versions/SnapshotsContext.tsx` (módulo Supabase
  `versions_snapshots`, espejo en `versions.snapshots.v1`); se toma una sola cada 90 días, 20 s después
  de abrir la app. `snapshots.ts` lee de los contextos vivos (antes leía claves viejas y salía vacío).
- **Comidas** (Salud → tarjeta `features/health/comidas/ComidasCard.tsx`, sustituye en la página a
  `FoodIntakeCard`, que sigue en el código): "te quedan X kcal" para perder grasa (base × 1,3 + entreno −
  `kcalDeficit`, nunca por debajo de la base), habituales de 1 toque (`favorites` + lo más usado), platos
  típicos marroquíes y de siempre (`dishes.ts`, valores aproximados), alimentos sueltos (`FOOD_DB`), porciones
  ½–3 (la media se apunta como "½ nombre"), crear/editar platos con icono, foto e ingredientes (`CustomFood`
  ampliado; editar un típico guarda una copia con `presetId`). Foto con IA (`ai.ts`): Claude Haiku 5.5 desde el
  navegador con la clave del usuario guardada solo en localStorage (`comidas.ai.key`).
- **Fase 5**: Biblioteca muestra también Habilidades (`SkillTree`, diplomas e hitos). Archivo: dos carpetas fijas
  (`archivoFolders.ts`: "Ideas para el futuro", que sustituye a la antigua "Ideas" de la revisión, y "Enlaces y
  referencias"; se crean al abrirlas, no solas, para no duplicarlas entre aparatos) y una carpeta virtual "De la
  Biblioteca". Las notas rápidas (`Note`, módulo cerebro_notes) ya se ven en el Archivo junto a las `ApunteDoc`.
  Audio a texto: solo se ven los audios pendientes, sin botón de subir. Google Docs: ya no se ofrece convertir.
  "Comer bien" es un extra del día mínimo (`DayLog.comerBien`) que no cuenta para ganar el día.
- **Planificador: una sola ventana** (`planner/PlanItemDialog.tsx`, sustituye a AddBlockDialog y KeyDateDialog)
  para añadir, cambiar y borrar: Tarea (varias, una por línea), Cita o evento (con hora opcional → `Task.time`,
  el tramo sale de la hora) y Fecha importante (`eventType`: examen, entrega, presentación u `otro` = azul).
  Se usa en el Planificador (+ de cada hueco, botón Añadir, menú del día, tira de fechas) y en Hoy.
  `TaskDialog` también tiene Borrar. Pulsar Gym/Piscina… abre la semana tipo; la asignatura abre el proyecto.
- **Sincronización** (`hooks/syncMerge.ts`): unión a tres bandas con la última versión vista del servidor, para
  que lo borrado no vuelva y una copia vieja (p. ej. el móvil en segundo plano) no pise cambios. Además se trae
  lo último del servidor al volver a la app y cada 2 minutos. Tests en `src/test/syncMerge.test.ts`.
- **Avisos** (`/avisos`, `features/dia/avisos.ts`): archivo .ics con rezos (aviso a la hora), semana tipo
  (semanal, aviso 15 min antes) y fechas clave, para importar en Google Calendar (Android). Las suscripciones
  por URL de Google no respetan los avisos; importar el archivo sí. `DayLog.avisosUntil` guarda hasta cuándo
  llegan y Ahora avisa 5 días antes de que se acaben.

## Secciones / features (nav.ts)

| Título (menú) | Ruta          | Página                  | Feature/Context                          |
|---|---|---|---|
| RoadMap       | `/objetivos`  | `pages/Objetivos.tsx`   | (objetivos + `features/versions`)        |
| Health        | `/salud`      | `pages/Salud.tsx`       | `features/health/HealthContext`          |
| Second Brain  | `/cerebro`    | `pages/Cerebro.tsx`     | `features/cerebro/CerebroContext`        |
| Trips         | `/viajes`     | `pages/Viajes.tsx`      | `features/travel/TravelContext`          |
| Finance       | `/finanzas`   | `pages/Finanzas.tsx`    | `features/finance/FinanceContext`        |

Notas:
- `/objetivos` (Objetivos.tsx, ~65 KB, el archivo más grande del repo) integra
  además un tab de "Evolución Temporal" con `features/versions/VersionsModule.tsx`,
  que compara snapshots guardados en localStorage.
- `/conocimiento` redirige a `/cerebro` (ruta legacy).
- Hay una sección "knowledge" (`features/knowledge/`: Library, Audiovisual,
  SkillTree, LanguageRadar...) que no aparece en el nav.ts actual — puede estar
  en desarrollo, integrada dentro de otra página, o ser código huérfano. Revisar
  si se pregunta por ella.
- Toda la app requiere login (`AuthContext` + Supabase); si no hay `user`, se
  muestra `Login.tsx` en vez de las rutas.
- Providers en `App.tsx` están anidados en este orden: Finance > Health > Travel
  > Knowledge > Audiovisual > Cerebro. Si una feature necesita datos de otra,
  revisar este orden (el que está más afuera está disponible para los de dentro).

## Convenciones observadas

- Nombres de páginas y rutas en español (Objetivos, Salud, Viajes, Finanzas),
  nombres de archivos/componentes en inglés o español mezclado.
- Cada feature grande tiene su propio `*Context.tsx` con estado + persistencia
  (localStorage y/o Supabase vía `useSupabaseSync`).
- Estética oscura/premium (ver comentarios de estilo en `.lovable/plan.md`:
  `bg-gradient-primary`, tracking-widest, etc.) — mantener consistencia visual
  al tocar UI.
- `src/components/ui/*` son componentes shadcn "de librería": para cambios de
  diseño puntuales es mejor no editarlos directamente sino envolver/estilizar
  desde el componente que los usa, salvo que el cambio deba aplicar globalmente.

## Cómo trabajar en este proyecto (flujo con el usuario)

- El usuario clona/tiene el repo en su PC y lo conecta a Claude Desktop; yo edito
  archivos ahí directamente.
- Cambios siempre en una rama nueva, nunca directo a `main` (Vercel despliega
  automáticamente desde la rama de producción).
- El usuario revisa (`git diff`), hace commit y push, y abre/mergea el PR él mismo
  salvo que pida lo contrario.
- Para tareas puntuales ("arregla X", "añade Y"), no hace falta releer todo el
  repo: usar este archivo como mapa y solo leer los archivos concretos afectados.

## Pendiente / cosas a confirmar con el usuario

- Si `bun` o `npm` es el gestor de paquetes real que usa.
- Qué es exactamente `features/knowledge/` y si está en uso.
- `TARGET_DATE` en `nav.ts` tiene un TODO pendiente ("replace with the user's
  actual date").
