import { SectionPage } from "@/components/SectionPage";
import { BibliotecaPanel } from "@/features/cerebro/panels/BibliotecaPanel";
import "@/features/knowledge/atelier.css";

export default function Biblioteca() {
  return (
    <SectionPage title="Biblioteca" subtitle="Libros, pelis, series, podcasts y tus habilidades.">
      <BibliotecaPanel />
    </SectionPage>
  );
}
