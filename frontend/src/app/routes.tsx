import { createBrowserRouter } from "react-router";
import { RootLayout } from "./components/RootLayout";
import { Dashboard } from "./components/Dashboard";
import { AulaDetalle } from "./components/AulaDetalle";
import { Alertas } from "./components/Alertas";
import { Reportes } from "./components/Reportes";
import { Horarios } from "./components/Horarios";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: RootLayout,
    children: [
      { index: true, Component: Dashboard },
      { path: "aula/:aulaId", Component: AulaDetalle },
      { path: "alertas", Component: Alertas },
      { path: "reportes", Component: Reportes },
      { path: "horarios", Component: Horarios },
    ],
  },
]);
