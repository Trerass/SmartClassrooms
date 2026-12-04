import { prisma } from "../prisma.js";

/** Ids de todos los salones: a todos se les toma foto en cada franja, haya clase o no. */
export async function listClassroomIds() {
  const rows = await prisma.classroom.findMany({ select: { id: true }, orderBy: { id: "asc" } });
  return rows.map((r) => r.id);
}

export async function classroomExists(id: string) {
  return (await prisma.classroom.count({ where: { id } })) > 0;
}

/** De las capturas dadas, las que ya tienen conteo guardado. Una sola consulta para los 600 salones. */
export async function readingsForCaptures(captures: { classroomId: string; slot: string }[]) {
  if (captures.length === 0) return [];
  const rows = await prisma.occupancyReading.findMany({
    where: { OR: captures.map((c) => ({ classroomId: c.classroomId, slot: c.slot })) },
    select: { classroomId: true, slot: true }
  });
  return rows.map((r) => ({ classroomId: r.classroomId, slot: r.slot! }));
}
