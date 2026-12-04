import cron from "node-cron";
import type { MqttClient } from "mqtt";
import { listClassroomIds } from "../repositories/captures.js";
import { dueCaptures } from "../services/scheduler.js";
import { publishCapture } from "../mqtt/client.js";

/** Si el backend estuvo caído más que esto, no se ordenan fotos viejas: esas franjas quedan sin datos. */
const MAX_CATCH_UP_MS = 10 * 60_000;

/**
 * T12: cada minuto busca los salones que llegan a su minuto de captura y les publica el comando
 * MQTT con la franja. Revisa desde la última vez (no solo el último minuto) para no saltarse salones
 * si un minuto el cron se demora.
 */
export function scheduleCaptureJobs(mqttClient: MqttClient) {
  let last = new Date();
  let running = false;

  cron.schedule("* * * * *", async () => {
    if (running) return; // una revisión lenta no se cruza con la siguiente
    running = true;
    const now = new Date();
    const from = new Date(Math.max(last.getTime(), now.getTime() - MAX_CATCH_UP_MS));
    try {
      const due = dueCaptures(await listClassroomIds(), from, now);
      const results = await Promise.allSettled(due.map((c) => publishCapture(mqttClient, c)));
      const failed = results.filter((r) => r.status === "rejected").length;
      if (due.length) console.log(`Programador: ${due.length - failed} órdenes de captura enviadas${failed ? `, ${failed} fallaron` : ""}`);
      last = now; // si la base o el broker fallan, la próxima vuelta reintenta desde el mismo punto
    } catch (error) {
      console.error("Falló el programador de capturas", error);
    } finally {
      running = false;
    }
  });
}
