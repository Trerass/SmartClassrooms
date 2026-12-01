import { createBrowserRouter } from "react-router";
import { RootLayout } from "./components/RootLayout";
import { Campus } from "./components/Campus";
import { Bloque } from "./components/Bloque";
import { Piso } from "./components/Piso";
import { ErrorPagina, NoEncontrada } from "./components/ErrorPagina";
import { AulaDetalle } from "./components/AulaDetalle";
import { Alertas } from "./components/Alertas";
import { Reportes } from "./components/Reportes";
import { HorarioSalon, HorariosBloque, HorariosCampus, HorariosPiso } from "./components/Horarios";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: RootLayout,
    ErrorBoundary: ErrorPagina,
    children: [
      { index: true, Component: Campus },
      { path: "bloque/:bloqueId", Component: Bloque },
      { path: "bloque/:bloqueId/piso/:piso", Component: Piso },
      { path: "aula/:aulaId", Component: AulaDetalle },
      { path: "alertas", Component: Alertas },
      { path: "reportes", Component: Reportes },
      { path: "horarios", Component: HorariosCampus },
      { path: "horarios/bloque/:bloqueId", Component: HorariosBloque },
      { path: "horarios/bloque/:bloqueId/piso/:piso", Component: HorariosPiso },
      { path: "horarios/aula/:aulaId", Component: HorarioSalon },
      { path: "*", Component: NoEncontrada },
    ],
  },
]);
