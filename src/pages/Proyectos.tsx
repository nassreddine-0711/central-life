import { SectionPage } from "@/components/SectionPage";
import { ProjectsPanel } from "@/features/cerebro/panels/ProjectsPanel";

export default function Proyectos() {
  return (
    <SectionPage title="Proyectos" subtitle="Asignaturas, agencia y lo que quieres lograr: sueños, proyectos y línea temporal.">
      <ProjectsPanel />
    </SectionPage>
  );
}
