import cron from "node-cron";
import { AlertPriority, AlertType } from "@prisma/client";
import { prisma } from "../prisma.js";

export function scheduleAlertJobs() {
  cron.schedule("*/5 * * * *", async () => {
    const classrooms = await prisma.classroom.findMany({
      include: {
        readings: {
          orderBy: { detectedAt: "desc" },
          take: 1
        }
      }
    });

    for (const classroom of classrooms) {
      const lastReading = classroom.readings[0];
      if (!lastReading) continue;

      const minutesSinceLastReading = (Date.now() - lastReading.detectedAt.getTime()) / 60000;
      if (minutesSinceLastReading < 30) continue;

      const existing = await prisma.alert.findFirst({
        where: {
          classroomId: classroom.id,
          type: AlertType.MAINTENANCE,
          resolved: false
        }
      });

      if (!existing) {
        await prisma.alert.create({
          data: {
            classroomId: classroom.id,
            type: AlertType.MAINTENANCE,
            priority: AlertPriority.HIGH,
            message: `El aula ${classroom.name} no reporta lecturas hace mas de 30 minutos.`
          }
        });
      }
    }
  });
}
