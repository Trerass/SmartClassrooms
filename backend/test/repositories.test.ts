// Prueba contra la base local: necesita `docker compose up -d postgres`, la migración y el seed (bloque 38).
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/prisma.js";
import { latestByClassroom, saveReading } from "../src/repositories/readings.js";
import { createMaintenanceAlerts, resolveMaintenanceAlerts } from "../src/repositories/alerts.js";

const SOURCE = "test-repositorios";
const lectura = (slot: string | null, total: number, minutos: number) => ({
  classroomId: "38-101",
  peopleCount: total,
  students: total - 1,
  cleaning: 1,
  confidence: 0.9,
  occupied: true,
  source: SOURCE,
  slot,
  detectedAt: new Date(Date.UTC(2030, 0, 1, 7, minutos))
});

after(async () => {
  await prisma.occupancyReading.deleteMany({ where: { source: SOURCE } });
  await prisma.alert.deleteMany({ where: { message: { startsWith: SOURCE } } });
  await prisma.$disconnect();
});

test("un reintento de la misma franja reemplaza la lectura", async () => {
  await saveReading(lectura("2030-01-01T07:00", 10, 30));
  await saveReading(lectura("2030-01-01T07:00", 12, 31));
  const filas = await prisma.occupancyReading.findMany({ where: { source: SOURCE, slot: "2030-01-01T07:00" } });
  assert.equal(filas.length, 1);
  assert.equal(filas[0].peopleCount, 12);
});

test("sin franja se guarda una lectura nueva cada vez", async () => {
  await saveReading(lectura(null, 3, 0));
  await saveReading(lectura(null, 4, 1));
  assert.equal(await prisma.occupancyReading.count({ where: { source: SOURCE, slot: null } }), 2);
});

test("la última lectura por salón, filtrada por bloque y piso", async () => {
  const piso1 = await latestByClassroom({ buildingId: "38", floor: 1 });
  assert.ok(piso1.length > 0 && piso1.every((c) => c.buildingId === "38" && c.floor === 1));
  const s101 = piso1.find((c) => c.classroomId === "38-101");
  assert.equal(s101?.total, 12); // la de 07:31, la más reciente
  assert.equal(s101?.students, 11);
  assert.equal(s101?.capacity, 40);
  const [solo] = await latestByClassroom({ classroomId: "38-102" });
  assert.equal(solo.classroomId, "38-102");
});

test("no duplica alertas de mantenimiento abiertas y las cierra cuando vuelven las lecturas", async () => {
  // Bloque y salón propios: los salones reales pueden tener ya alertas abiertas creadas por el job de 30 minutos.
  const bloque = "zz-test-repositorios";
  const salon = `${bloque}-101`;
  await prisma.building.upsert({ where: { id: bloque }, create: { id: bloque, name: bloque, floors: 1 }, update: {} });
  await prisma.classroom.upsert({
    where: { id: salon },
    create: { id: salon, name: salon, buildingId: bloque, floor: 1, capacity: 10 },
    update: {}
  });
  try {
    const alerta = [{ classroomId: salon, message: `${SOURCE}: sin lecturas` }];
    assert.equal(await createMaintenanceAlerts(alerta), 1);
    assert.equal(await createMaintenanceAlerts(alerta), 0);
    assert.equal(await resolveMaintenanceAlerts([salon]), 1);
    assert.equal(await resolveMaintenanceAlerts([salon]), 0);
    assert.equal(await createMaintenanceAlerts(alerta), 1); // cerrada la anterior, puede abrirse otra
  } finally {
    await prisma.alert.deleteMany({ where: { classroomId: salon } });
    await prisma.classroom.delete({ where: { id: salon } });
    await prisma.building.delete({ where: { id: bloque } });
  }
});
