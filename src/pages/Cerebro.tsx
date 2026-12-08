import { Navigate, useSearchParams } from "react-router-dom";

/* "Second Brain" ya no es una pantalla con pestañas: cada parte tiene la suya
   (Planificador, Biblioteca, Archivo, Proyectos). Esta ruta solo redirige los
   enlaces antiguos al sitio nuevo. */
export default function Cerebro() {
  const [params] = useSearchParams();
  const tab = params.get("tab");
  const to = tab === "biblioteca" ? "/biblioteca" : tab === "archivo" ? "/archivo" : "/planificador";
  return <Navigate to={to} replace />;
}
