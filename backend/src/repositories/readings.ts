import { Prisma } from "@prisma/client";
import { prisma } from "../prisma.js";

export type LatestReading = {
  classroomId: string;
  name: string;
  buildingId: string;
  floor: number;
  capacity: number;
  total: number | null;
  students: number | null;
  cleaning: number | null;
  security: number | null;
  undetermined: number | null;
  slot: string | null;
  detectedAt: Date | null;
};

/** Cada salón con su última lectura (campos en null si no tiene), filtrado por bloque, piso o salón. */
export function latestByClassroom(filter: { buildingId?: string; floor?: number; classroomId?: string } = {}) {
  const conditions = [Prisma.sql`TRUE`];
  if (filter.buildingId !== undefined) conditions.push(Prisma.sql`c."buildingId" = ${filter.buildingId}`);
  if (filter.floor !== undefined) conditions.push(Prisma.sql`c."floor" = ${filter.floor}`);
  if (filter.classroomId !== undefined) conditions.push(Prisma.sql`c."id" = ${filter.classroomId}`);

  // LATERAL: por cada salón, una búsqueda corta en el índice (classroomId, detectedAt). Un DISTINCT ON sobre
  // toda la tabla recorría el historial completo al filtrar por bloque o piso.
  return prisma.$queryRaw<LatestReading[]>`
    SELECT c."id" AS "classroomId", c."name", c."buildingId", c."floor", c."capacity",
           r."peopleCount" AS "total", r."students", r."cleaning", r."security", r."undetermined",
           r."slot", r."detectedAt"
    FROM "Classroom" c
    LEFT JOIN LATERAL (
      SELECT * FROM "OccupancyReading"
      WHERE "classroomId" = c."id"
      ORDER BY "detectedAt" DESC
      LIMIT 1
    ) r ON TRUE
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY c."buildingId", c."floor", c."id"`;
}

export function listForClassroom(classroomId: string, take = 200) {
  return prisma.occupancyReading.findMany({
    where: { classroomId },
    orderBy: { detectedAt: "desc" },
    take
  });
}

/** Con franja (slot), un reintento de la misma captura reemplaza la lectura en vez de agregar otra. */
export function saveReading(data: Prisma.OccupancyReadingUncheckedCreateInput) {
  if (!data.slot) return prisma.occupancyReading.create({ data });
  return prisma.occupancyReading.upsert({
    where: { classroomId_slot: { classroomId: data.classroomId, slot: data.slot } },
    create: data,
    update: data
  });
}
