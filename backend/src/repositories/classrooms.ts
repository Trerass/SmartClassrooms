import { prisma } from "../prisma.js";

export function listBuildings() {
  return prisma.building.findMany({ orderBy: { id: "asc" } });
}

export function getBuilding(id: string) {
  return prisma.building.findUnique({ where: { id } });
}

/** Lo que la vista de salón muestra además del último conteo: su horario y sus alertas abiertas. */
export function getClassroomExtras(id: string) {
  return prisma.classroom.findUnique({
    where: { id },
    select: {
      schedules: { orderBy: [{ weekday: "asc" }, { startsAt: "asc" }] },
      alerts: { where: { resolved: false }, orderBy: { createdAt: "desc" } }
    }
  });
}
