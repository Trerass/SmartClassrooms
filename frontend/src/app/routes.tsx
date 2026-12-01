import { createBrowserRouter } from "react-router";
import { RootLayout } from "./components/RootLayout";
import { Campus } from "./components/Campus";
import { Bloque } from "./components/Bloque";
import { Piso } from "./components/Piso";
import { AulaDetalle } from "./components/AulaDetalle";
import { Alertas } from "./components/Alertas";
import { Reportes } from "./components/Reportes";
import { Horarios } from "./components/Horarios";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: RootLayout,
    children: [
      { index: true, Component: Campus },
      { path: "bloque/:bloqueId", Component: Bloque },
      { path: "bloque/:bloqueId/piso/:piso", Component: Piso },
      { path: "aula/:aulaId", Component: AulaDetalle },
      { path: "alertas", Component: Alertas },
      { path: "reportes", Component: Reportes },
      { path: "horarios", Component: Horarios },
    ],
  },
]);
