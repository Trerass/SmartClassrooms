import cron from "node-cron";
import { createMaintenanceAlerts, resolveMaintenanceAlerts } from "../repositories/alerts.js";
import { listClassroomIds, readingsForCaptures } from "../repositories/captures.js";
import { pendingPhotos } from "../queue/fotos.js";
import { expiredCaptures } from "../services/scheduler.js";
import { missingPhotos, noPhotoMessage, queueBacklogged, QUEUE_BACKLOG_LIMIT } from "../services/alerts.js";

/**
 * T14: cada minuto revisa los salones cuya foto de la franja ya debía haber llegado (orden + 15 min).
 * Sin foto, la franja queda "sin datos" (no hay fila de conteo) y se abre una alerta de mantenimiento;
 * cuando la foto llega, la alerta se cierra.
 */
export function scheduleAlertJobs() {
  cron.schedule("* * * * *", async () => {
    try {
      const expired = expiredCaptures(await listClassroomIds(), new Date());
      const { missing, arrived } = missingPhotos(expired, await readingsForCaptures(expired));
      await resolveMaintenanceAlerts(arrived.map((c) => c.classroomId));
      await createMaintenanceAlerts(missing.map((c) => ({ classroomId: c.classroomId, message: noPhotoMessage(c) })));
    } catch (error) {
      // node-cron se traga el error: sin esto, si la base se cae nadie se entera.
      console.error("Falló el job de alertas", error);
    }

    try {
      const pending = await pendingPhotos();
      if (queueBacklogged(pending))
        console.warn(`Cola de fotos con ${pending} pendientes (límite ${QUEUE_BACKLOG_LIMIT}): faltan workers de visión`);
    } catch (error) {
      console.error("No se pudo revisar la cola de fotos (¿Redis caído?)", error);
    }
  });
}
