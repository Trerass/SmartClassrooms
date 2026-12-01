import { createServer } from "node:http";
import { env } from "./config.js";
import { app } from "./app.js";
import { createRealtimeServer } from "./realtime.js";
import { connectMqtt } from "./mqtt/client.js";
import { scheduleAlertJobs } from "./jobs/alerts.js";

const httpServer = createServer(app);
const io = createRealtimeServer(httpServer);

connectMqtt(io);
scheduleAlertJobs();

httpServer.listen(env.PORT, () => {
  console.log(`Backend escuchando en http://localhost:${env.PORT}`);
});
