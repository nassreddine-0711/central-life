import { SectionPage } from "@/components/SectionPage";
import { ArchivoPanel } from "@/features/cerebro/panels/ArchivoPanel";

export default function Archivo() {
  return (
    <SectionPage title="Archivo" subtitle="Notas, ideas y referencias, ordenadas en carpetas.">
      <ArchivoPanel />
    </SectionPage>
  );
}
