import { prisma } from "../prisma.js";

/** La misma forma que ya lee el dashboard: cada salón con su última lectura y sus alertas abiertas. */
export function listWithLatestAndAlerts() {
  return prisma.classroom.findMany({
    orderBy: [{ buildingId: "asc" }, { floor: "asc" }, { id: "asc" }],
    include: {
      readings: { orderBy: { detectedAt: "desc" }, take: 1 },
      alerts: { where: { resolved: false }, orderBy: { createdAt: "desc" } }
    }
  });
}
