import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { env } from "./config.js";
import { createRealtimeServer } from "./realtime.js";
import { connectMqtt } from "./mqtt/client.js";
import { scheduleAlertJobs } from "./jobs/alerts.js";
import { classroomsRouter } from "./routes/classrooms.js";
import { alertsRouter } from "./routes/alerts.js";

const app = express();
app.use(cors({ origin: env.FRONTEND_ORIGIN }));
app.use(express.json({ limit: "10mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "smart-campus-backend" });
});

app.use("/api/classrooms", classroomsRouter);
app.use("/api/alerts", alertsRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: "Error interno del servidor" });
});

const httpServer = createServer(app);
const io = createRealtimeServer(httpServer);

connectMqtt(io);
scheduleAlertJobs();

httpServer.listen(env.PORT, () => {
  console.log(`Backend escuchando en http://localhost:${env.PORT}`);
});
