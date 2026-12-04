import express from "express";
import cors from "cors";
import { env } from "./config.js";
import { buildingsRouter } from "./routes/buildings.js";
import { classroomsRouter } from "./routes/classrooms.js";
import { alertsRouter } from "./routes/alerts.js";
import { agenteRouter } from "./routes/agente.js";
import { schedulesRouter } from "./routes/schedules.js";
import { capturesRouter } from "./routes/captures.js";

// Separado de server.ts para poder probar las rutas sin arrancar MQTT ni los jobs.
export const app = express();
app.use(cors({ origin: env.FRONTEND_ORIGIN }));
app.use(express.json({ limit: "10mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "smart-campus-backend" });
});

app.use("/api/buildings", buildingsRouter);
app.use("/api/classrooms", classroomsRouter);
app.use("/api/alerts", alertsRouter);
app.use("/api/preguntar", agenteRouter);
app.use("/api/schedules", schedulesRouter);
app.use("/api/capturas", capturesRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "Error interno del servidor" });
});
