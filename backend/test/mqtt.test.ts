// Prueba contra la base local: necesita postgres arriba, la migración y el seed (bloque 38).
import { after, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "socket.io";
import { handleDetection, motivoError } from "../src/mqtt/client.js";
import { prisma } from "../src/prisma.js";

const SOURCE = "test-mqtt";
const tema = (aulaId: string) => `campus/eafit/aulas/${aulaId}/detections`;
after(async () => {
  await prisma.occupancyReading.deleteMany({ where: { source: SOURCE } });
  await prisma.$disconnect();
});

test("una detección sin roles se guarda como indeterminados y avisa solo a su bloque", async () => {
  const enviados: { sala: string; evento: string; salon: { classroomId: string; total: number } }[] = [];
  const io = { to: (sala: string) => ({ emit: (evento: string, salon: never) => enviados.push({ sala, evento, salon }) }) } as unknown as Server;

  await handleDetection(io, JSON.stringify({ aulaId: "38-201", peopleCount: 35, confidence: 0.9, occupied: true, source: SOURCE, timestamp: new Date().toISOString() }), tema("38-201"));

  const r = await prisma.occupancyReading.findFirstOrThrow({ where: { source: SOURCE } });
  assert.deepEqual([r.peopleCount, r.students, r.cleaning, r.security, r.undetermined], [35, 0, 0, 0, 35]);
  assert.equal(enviados.length, 1);
  assert.deepEqual([enviados[0].sala, enviados[0].evento, enviados[0].salon.classroomId, enviados[0].salon.total], ["bloque:38", "occupancy:updated", "38-201", 35]);
});

test("un mensaje inválido no guarda nada", async () => {
  const io = { to: () => ({ emit: () => assert.fail("no debía avisar") }) } as unknown as Server;
  await assert.rejects(handleDetection(io, JSON.stringify({ aulaId: "38-201", peopleCount: -1, confidence: 0.9, occupied: true, source: SOURCE }), tema("38-201")));
  await assert.rejects(handleDetection(io, "no es json", tema("38-201")));
});

test("cada error se registra con su causa", async () => {
  const io = { to: () => ({ emit: () => assert.fail("no debía avisar") }) } as unknown as Server;
  const causa = (payload: string, topic = tema("38-201")) => handleDetection(io, payload, topic).then(() => assert.fail("debía fallar"), motivoError);
  assert.match(await causa("no es json"), /inválido/);
  assert.match(await causa(JSON.stringify({ aulaId: "38-201" })), /inválido/);
  const ok = { peopleCount: 3, confidence: 0.9, occupied: true, source: SOURCE };
  assert.match(await causa(JSON.stringify({ aulaId: "99-999", ...ok }), tema("99-999")), /no está registrado/);
  assert.match(await causa(JSON.stringify({ aulaId: "38-202", ...ok })), /no coincide con el del tema/);
  const enUnaHora = new Date(Date.now() + 3_600_000).toISOString();
  assert.match(await causa(JSON.stringify({ aulaId: "38-201", ...ok, timestamp: enUnaHora })), /futuro/);
  assert.match(motivoError(new Error("timeout")), /base de datos/);
});
