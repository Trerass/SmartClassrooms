// Prueba contra la base local: necesita postgres arriba, la migración y el seed (bloque 38).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { app } from "../src/app.js";
import { prisma } from "../src/prisma.js";

let server: Server;
let base = "";
const get = async (path: string) => {
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
};

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
after(async () => {
  server.close();
  await prisma.$disconnect();
});

test("GET /buildings trae cada bloque con su resumen", async () => {
  const { status, body } = await get("/buildings");
  assert.equal(status, 200);
  const b38 = body.find((b: { id: string }) => b.id === "38");
  assert.equal(b38.name, "Bloque 38");
  assert.equal(b38.classrooms, await prisma.classroom.count({ where: { buildingId: "38" } }));
  assert.ok("occupancyPct" in b38 && "withData" in b38);
});

test("GET /buildings/:id trae sus pisos y 404 si no existe", async () => {
  const { status, body } = await get("/buildings/38");
  assert.equal(status, 200);
  assert.deepEqual(body.floorsSummary.map((f: { floor: number }) => f.floor), [1, 2, 3]);
  assert.ok(body.floorsSummary.every((f: { openAlerts: number }) => Number.isInteger(f.openAlerts)));
  assert.equal((await get("/buildings/no-existe")).status, 404);
});

test("GET /classrooms filtra por bloque y piso y valida el piso", async () => {
  const { status, body } = await get("/classrooms?building=38&floor=1");
  assert.equal(status, 200);
  assert.ok(body.length > 0 && body.every((c: { buildingId: string; floor: number }) => c.buildingId === "38" && c.floor === 1));
  for (const c of body) assert.equal(c.occupancyPct === null, c.total === null);
  assert.equal((await get("/classrooms?floor=uno")).status, 400);
});

test("GET /classrooms/:id trae horario y alertas, y 404 si no existe", async () => {
  const { status, body } = await get("/classrooms/38-101");
  assert.equal(status, 200);
  assert.equal(body.classroomId, "38-101");
  assert.ok(Array.isArray(body.schedules) && Array.isArray(body.alerts));
  assert.equal((await get("/classrooms/no-existe")).status, 404);
});

test("POST /preguntar rechaza preguntas vacías o muy largas sin llamar al agente", async () => {
  for (const pregunta of ["", "   ", "x".repeat(501)]) {
    const res = await fetch(`${base}/preguntar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pregunta })
    });
    assert.equal(res.status, 400);
  }
});

test("GET /schedules exige el bloque y filtra por piso", async () => {
  assert.equal((await get("/schedules")).status, 400);
  assert.equal((await get("/schedules?building=38&floor=uno")).status, 400);
  const { status, body } = await get("/schedules?building=38&floor=1");
  assert.equal(status, 200);
  const pisos = new Set((await prisma.classroom.findMany({ where: { buildingId: "38", floor: 1 } })).map((c) => c.id));
  assert.ok(body.every((c: { classroomId: string }) => pisos.has(c.classroomId)));
});
