// Reglas del programador, de las alertas, del horario y de la recepción de fotos: sin base de datos.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  captureAt, dueCaptures, expiredCaptures, MAX_OFFSET_SECONDS, offsetSeconds, slotsOfDay, slotStart
} from "../src/services/scheduler.js";
import { missingPhotos, noPhotoMessage, queueBacklogged } from "../src/services/alerts.js";
import { fueraDeFranja, horarioDeEjemplo, leerHorarioCsv } from "../prisma/horario.js";
import { isJpeg } from "../src/routes/captures.js";

const salones = Array.from({ length: 600 }, (_, i) => `${1 + Math.floor(i / 15)}-${1 + Math.floor((i % 15) / 5)}0${1 + (i % 5)}`);
const minutos = (a: Date, b: Date) => (a.getTime() - b.getTime()) / 60_000;

test("el desfase es fijo por salón, está entre −5 y +5 min y reparte los salones", () => {
  assert.equal(offsetSeconds("38-101"), offsetSeconds("38-101"));
  const desfases = salones.map(offsetSeconds);
  assert.ok(desfases.every((d) => Math.abs(d) <= MAX_OFFSET_SECONDS));
  // Repartidos: ningún minuto de la ventana de 10 concentra más del 20 % de los salones.
  const porMinuto = new Map<number, number>();
  for (const d of desfases) porMinuto.set(Math.floor(d / 60), (porMinuto.get(Math.floor(d / 60)) ?? 0) + 1);
  assert.ok(Math.max(...porMinuto.values()) < 600 * 0.2, JSON.stringify([...porMinuto]));
});

test("la foto se toma al tercio de la franja (min 30) más el desfase, en hora de Colombia", () => {
  // Franja de las 7:30 del martes 1 de diciembre de 2026 en Medellín = 12:30 UTC.
  assert.equal(slotStart("2026-12-01T07:30").toISOString(), "2026-12-01T12:30:00.000Z");
  const at = captureAt("2026-12-01T07:30", "38-101");
  assert.equal(minutos(at, slotStart("2026-12-01T07:30")), 30 + offsetSeconds("38-101") / 60);
  // El desfase no cambia entre días: el salón dispara siempre en el mismo minuto de la franja.
  const otroDia = captureAt("2026-12-02T07:30", "38-101");
  assert.equal(otroDia.getTime() - at.getTime(), 24 * 3_600_000);
  // Una clase de 3 h ocupa dos franjas: fotos a los minutos 30 y 120.
  assert.equal(minutos(captureAt("2026-12-01T09:00", "38-101"), at), 90);
});

test("diez franjas de lunes a viernes y ninguna el fin de semana", () => {
  assert.equal(slotsOfDay("2026-12-01").length, 10); // martes
  assert.equal(slotsOfDay("2026-12-01")[0], "2026-12-01T06:00");
  assert.equal(slotsOfDay("2026-12-01").at(-1), "2026-12-01T19:30");
  assert.deepEqual(slotsOfDay("2026-12-05"), []); // sábado
  assert.deepEqual(slotsOfDay("2026-12-06"), []); // domingo
});

test("en cada franja se ordena una sola foto por salón, repartidas en 10 minutos", () => {
  const inicio = slotStart("2026-12-01T07:30");
  const ordenes = [];
  for (let m = 0; m < 90; m++) {
    const desde = new Date(inicio.getTime() + m * 60_000);
    ordenes.push(...dueCaptures(salones, desde, new Date(desde.getTime() + 60_000)).map((c) => ({ ...c, m })));
  }
  assert.equal(ordenes.length, 600);
  assert.equal(new Set(ordenes.map((o) => o.classroomId)).size, 600);
  assert.ok(ordenes.every((o) => o.slot === "2026-12-01T07:30"));
  const ms = ordenes.map((o) => o.m);
  assert.ok(Math.min(...ms) >= 25 && Math.max(...ms) <= 35, `${Math.min(...ms)}..${Math.max(...ms)}`);
  // Peor minuto: unas 60 órdenes (600 en 10 min), nunca las 600 juntas.
  const porMinuto = Math.max(...[...new Set(ms)].map((m) => ms.filter((x) => x === m).length));
  assert.ok(porMinuto < 120, String(porMinuto));
});

test("un intervalo largo (cron atrasado) no pierde salones ni los repite", () => {
  const inicio = slotStart("2026-12-01T07:30");
  const todo = dueCaptures(salones, inicio, new Date(inicio.getTime() + 90 * 60_000));
  assert.equal(todo.length, 600);
  assert.equal(dueCaptures(salones, new Date("2026-12-05T11:00:00Z"), new Date("2026-12-05T23:00:00Z")).length, 0); // sábado
});

test("la captura vence 15 min después de la orden, y se revisa solo la franja más reciente", () => {
  const id = "38-101";
  const orden = captureAt("2026-12-01T07:30", id);
  assert.deepEqual(expiredCaptures([id], new Date(orden.getTime() + 14 * 60_000)), [{ classroomId: id, slot: "2026-12-01T06:00" }]);
  assert.deepEqual(expiredCaptures([id], new Date(orden.getTime() + 15 * 60_000)), [{ classroomId: id, slot: "2026-12-01T07:30" }]);
  assert.deepEqual(expiredCaptures([id], new Date("2026-12-01T08:00:00Z")), []); // 3:00 a. m. en Medellín
});

test("sin foto a los 15 min hay alerta; con foto se cierra", () => {
  const vencidas = [{ classroomId: "38-101", slot: "2026-12-01T07:30" }, { classroomId: "38-102", slot: "2026-12-01T07:30" }];
  const { missing, arrived } = missingPhotos(vencidas, [{ classroomId: "38-102", slot: "2026-12-01T07:30" }, { classroomId: "38-101", slot: "2026-12-01T06:00" }]);
  assert.deepEqual(missing.map((c) => c.classroomId), ["38-101"]);
  assert.deepEqual(arrived.map((c) => c.classroomId), ["38-102"]);
  assert.match(noPhotoMessage(missing[0]), /38-101.*07:30/);
  assert.equal(queueBacklogged(300), false);
  assert.equal(queueBacklogged(301), true);
});

test("el horario de ejemplo cabe en las franjas y no se cruza", () => {
  const clases = horarioDeEjemplo([{ id: "38-101", capacity: 40 }, { id: "38-102", capacity: 30 }]);
  assert.deepEqual(clases, horarioDeEjemplo([{ id: "38-101", capacity: 40 }, { id: "38-102", capacity: 30 }]));
  assert.ok(clases.length > 30);
  assert.deepEqual(fueraDeFranja(clases), []);
  assert.ok(clases.some((c) => c.endsAt === "10:30" && c.startsAt === "07:30")); // hay clases de 3 h
  // Si el ejemplo pasa por el lector de CSV, sale sin errores (no hay cruces).
  const csv = ["salon,curso,profesor,dia,inicio,fin,estudiantes", ...clases.map((c) => [c.classroomId, c.courseName, c.professor, c.weekday, c.startsAt, c.endsAt, c.expectedStudents].join(","))].join("\n");
  assert.deepEqual(leerHorarioCsv(csv, new Set(["38-101", "38-102"])).errores, []);
});

test("el horario real en CSV se valida fila por fila", () => {
  const validos = new Set(["38-101", "38-102"]);
  const ok = leerHorarioCsv('﻿salon;curso;profesor;dia;inicio;fin;estudiantes\n38-101;"Cálculo; grupo 2";Prof. X;Lunes;7:30;09:00;35', validos);
  assert.deepEqual(ok.errores, []);
  assert.deepEqual(ok.clases[0], { classroomId: "38-101", courseName: "Cálculo; grupo 2", professor: "Prof. X", weekday: 1, startsAt: "07:30", endsAt: "09:00", expectedStudents: 35 });

  const malo = leerHorarioCsv(
    [
      "salon,curso,profesor,dia,inicio,fin,estudiantes",
      "99-999,Física,P,1,07:30,09:00,20", // salón inexistente
      "38-101,Física,P,sabado,07:30,09:00,20", // sábado
      "38-101,Física,P,1,9:00,07:30,20", // termina antes de empezar
      "38-102,Física,P,2,07:30,10:30,20",
      "38-102,Química,P,2,09:00,10:30,20" // se cruza con la anterior
    ].join("\n"),
    validos
  );
  assert.equal(malo.errores.length, 4, malo.errores.join("\n"));
  assert.match(leerHorarioCsv("salon,curso\n", validos).errores[0], /Faltan columnas/);
});

test("solo entran fotos JPEG", () => {
  assert.equal(isJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])), true);
  assert.equal(isJpeg(Buffer.from("\x89PNG\r\n")), false);
  assert.equal(isJpeg(Buffer.alloc(0)), false);
});
