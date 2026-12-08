import { SectionPage } from "@/components/SectionPage";
import { ProjectsPanel } from "@/features/cerebro/panels/ProjectsPanel";

export default function Proyectos() {
  return (
    <SectionPage title="Proyectos" subtitle="Asignaturas, agencia y todo lo que estás construyendo. Cada proyecto tiene su resumen, tareas, diario y notas.">
      <ProjectsPanel />
    </SectionPage>
  );
}
