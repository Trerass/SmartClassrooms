import cron from "node-cron";
import { createMaintenanceAlerts, resolveMaintenanceAlerts } from "../repositories/alerts.js";
import { latestByClassroom } from "../repositories/readings.js";

export function scheduleAlertJobs() {
  cron.schedule("*/5 * * * *", async () => {
    try {
      const latest = await latestByClassroom();
      // shortcut: alerta a los 30 min sin lectura, pensada para cámaras que envían cada 15 s;
      // con una foto por clase hay que reemplazarla por la alerta de la T14 (salón sin foto en su franja).
      const minutos = (c: (typeof latest)[number]) => (Date.now() - c.detectedAt!.getTime()) / 60000;
      const conLectura = latest.filter((c) => c.detectedAt);
      await resolveMaintenanceAlerts(conLectura.filter((c) => minutos(c) < 30).map((c) => c.classroomId));
      await createMaintenanceAlerts(
        conLectura
          .filter((c) => minutos(c) >= 30)
          .map((c) => ({ classroomId: c.classroomId, message: `El aula ${c.name} no reporta lecturas hace mas de 30 minutos.` }))
      );
    } catch (error) {
      // node-cron se traga el error: sin esto, si la base se cae nadie se entera.
      console.error("Falló el job de alertas", error);
    }
  });
}
