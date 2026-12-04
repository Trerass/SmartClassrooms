import { createServer } from "node:http";
import { env } from "./config.js";
import { app } from "./app.js";
import { createRealtimeServer } from "./realtime.js";
import { connectMqtt } from "./mqtt/client.js";
import { scheduleAlertJobs } from "./jobs/alerts.js";
import { scheduleCaptureJobs } from "./jobs/scheduler.js";

const httpServer = createServer(app);
const io = createRealtimeServer(httpServer);

const mqttClient = connectMqtt(io);
scheduleAlertJobs();
if (env.CAPTURE_SCHEDULER === "true") scheduleCaptureJobs(mqttClient);

httpServer.listen(env.PORT, () => {
  console.log(`Backend escuchando en http://localhost:${env.PORT}`);
});
