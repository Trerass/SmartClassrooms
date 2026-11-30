import cron from "node-cron";
import { createMaintenanceAlerts } from "../repositories/alerts.js";
import { latestByClassroom } from "../repositories/readings.js";

export function scheduleAlertJobs() {
  cron.schedule("*/5 * * * *", async () => {
    const latest = await latestByClassroom();
    // shortcut: alerta a los 30 min sin lectura, pensada para cámaras que envían cada 15 s;
    // con una foto por clase hay que reemplazarla por la alerta de la T14 (salón sin foto en su franja).
    const stale = latest.filter((c) => c.detectedAt && (Date.now() - c.detectedAt.getTime()) / 60000 >= 30);
    await createMaintenanceAlerts(
      stale.map((c) => ({
        classroomId: c.classroomId,
        message: `El aula ${c.name} no reporta lecturas hace mas de 30 minutos.`
      }))
    );
  });
}
