import { AlertPriority, AlertType } from "@prisma/client";
import { prisma } from "../prisma.js";

export function listRecent(take = 100) {
  return prisma.alert.findMany({
    include: { classroom: true },
    orderBy: { createdAt: "desc" },
    take
  });
}

export function resolve(id: string) {
  return prisma.alert.update({ where: { id }, data: { resolved: true } });
}

/** Crea las alertas de mantenimiento que no estén ya abiertas, con dos consultas para cualquier número de salones. */
export async function createMaintenanceAlerts(alerts: { classroomId: string; message: string }[]) {
  if (alerts.length === 0) return 0;
  const open = await prisma.alert.findMany({
    where: { type: AlertType.MAINTENANCE, resolved: false, classroomId: { in: alerts.map((a) => a.classroomId) } },
    select: { classroomId: true }
  });
  const alreadyOpen = new Set(open.map((a) => a.classroomId));
  const { count } = await prisma.alert.createMany({
    data: alerts
      .filter((a) => !alreadyOpen.has(a.classroomId))
      .map((a) => ({ ...a, type: AlertType.MAINTENANCE, priority: AlertPriority.HIGH }))
  });
  return count;
}

/** Alertas abiertas por salón de un bloque, en una sola consulta. */
export async function openAlertCounts(buildingId: string) {
  const groups = await prisma.alert.groupBy({
    by: ["classroomId"],
    where: { resolved: false, classroom: { buildingId } },
    _count: { _all: true }
  });
  return new Map(groups.map((g) => [g.classroomId, g._count._all]));
}

/** Cierra las alertas de mantenimiento abiertas de salones que volvieron a enviar lecturas. */
export async function resolveMaintenanceAlerts(classroomIds: string[]) {
  if (classroomIds.length === 0) return 0;
  const { count } = await prisma.alert.updateMany({
    where: { type: AlertType.MAINTENANCE, resolved: false, classroomId: { in: classroomIds } },
    data: { resolved: true }
  });
  return count;
}
