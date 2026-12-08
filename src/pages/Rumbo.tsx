/* ============================================================
   RUMBO — para cuando te pierdes o necesitas motivación.
   De arriba a abajo: hacia dónde vas (sueños), en qué estás ahora
   (proyectos en curso con su diario), lo que ya has logrado, tu yo
   de hace unos meses y la línea de tu vida.
============================================================ */
import { useState, type ReactNode } from "react";
import { SectionPage } from "@/components/SectionPage";
import { SuenosPanel } from "@/features/cerebro/panels/SuenosPanel";
import { LineaTemporalPanel } from "@/features/cerebro/panels/LineaTemporalPanel";
import { ProjectModal } from "@/features/cerebro/panels/ProjectsPanel";
import { ActiveProjects } from "@/features/rumbo/ActiveProjects";
import { Logros } from "@/features/rumbo/Logros";
import { QuarterCompare } from "@/features/rumbo/QuarterCompare";

const SECTIONS = [
  { id: "suenos", label: "Sueños" },
  { id: "ahora", label: "En qué estás" },
  { id: "logros", label: "Logros" },
  { id: "antes", label: "Tu yo de antes" },
  { id: "vida", label: "Tu vida" },
];

function Block({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {hint && <p className="mb-4 mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      {!hint && <div className="mb-4" />}
      {children}
    </section>
  );
}

export default function Rumbo() {
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [focusDreamId, setFocusDreamId] = useState<string | null>(null);

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const openDream = (id: string) => { go("suenos"); setFocusDreamId(id); };

  return (
    <SectionPage title="Rumbo" subtitle="Para cuando te pierdes: hacia dónde vas, en qué estás y todo lo que ya has hecho.">
      <nav className="sticky top-14 z-20 -mx-4 mb-8 flex gap-2 overflow-x-auto bg-background/80 px-4 py-2 backdrop-blur md:mx-0 md:rounded-full md:px-2">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => go(s.id)}
            className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            {s.label}
          </button>
        ))}
      </nav>

      <div className="space-y-14">
        <Block id="suenos" title="Hacia dónde vas" hint="Tus sueños, por qué los quieres y el tiempo que te queda.">
          <SuenosPanel onOpenProject={setOpenProjectId} focusDreamId={focusDreamId} onFocusHandled={() => setFocusDreamId(null)} />
        </Block>

        <Block id="ahora" title="En qué estás ahora" hint="Lo que llevas y lo que te falta. Apunta en el diario lo que vas haciendo, con fotos si quieres.">
          <ActiveProjects onOpen={setOpenProjectId} />
        </Block>

        <Block id="logros" title="Lo que ya has logrado" hint="Esto no se pierde aunque tengas un mal día.">
          <Logros />
        </Block>

        <Block id="antes" title="Tu yo de hace unos meses">
          <QuarterCompare />
        </Block>

        <Block id="vida" title="La línea de tu vida" hint="Tus sueños arriba y tus proyectos abajo, en su sitio dentro de tu vida.">
          <LineaTemporalPanel onOpenDream={openDream} onOpenProject={setOpenProjectId} />
        </Block>
      </div>

      {openProjectId && <ProjectModal projectId={openProjectId} onClose={() => setOpenProjectId(null)} />}
    </SectionPage>
  );
}
