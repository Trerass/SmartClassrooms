// Reglas de ocupación: no necesitan base de datos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, occupancyPct, summarize, summarizeBy, type ClassroomCount } from "../src/services/occupancy.js";

const salon = (buildingId: string, floor: number, capacity: number, total: number | null): ClassroomCount => ({
  buildingId, floor, capacity, total
});

test("porcentaje con 0 personas, lleno y sobrecupo", () => {
  assert.equal(occupancyPct(0, 40), 0);
  assert.equal(occupancyPct(40, 40), 100);
  assert.equal(occupancyPct(50, 40), 125);
  assert.equal(occupancyPct(5, 35), 14.3);
  assert.equal(occupancyPct(5, 0), null);
});

test("los salones sin lectura no cuentan como vacíos", () => {
  const r = summarize([salon("38", 1, 40, 20), salon("38", 1, 60, null)]);
  assert.deepEqual(r, { classrooms: 2, withData: 1, people: 20, occupancyPct: 50 });
});

test("un grupo sin ninguna lectura no tiene porcentaje", () => {
  assert.deepEqual(summarize([salon("38", 1, 40, null)]), { classrooms: 1, withData: 0, people: 0, occupancyPct: null });
  assert.deepEqual(summarize([]), { classrooms: 0, withData: 0, people: 0, occupancyPct: null });
});

test("resumen por piso y por bloque", () => {
  const rows = [salon("38", 1, 40, 10), salon("38", 1, 40, 30), salon("38", 2, 50, 50), salon("19", 1, 30, 0)];
  const bloque38 = rows.filter((r) => r.buildingId === "38");
  assert.deepEqual(summarizeBy(bloque38, (r) => r.floor).map((g) => [g.key, g.occupancyPct]), [[1, 50], [2, 100]]);
  assert.deepEqual(summarizeBy(rows, (r) => r.buildingId).map((g) => [g.key, g.people, g.occupancyPct]), [["38", 90, 69.2], ["19", 0, 0]]);
});

test("las 4 situaciones de una franja, con o sin clase", () => {
  const foto = (students: number, undetermined = 0) => ({ students, undetermined });
  assert.equal(classify(true, foto(25)), "NORMAL");
  assert.equal(classify(true, foto(0)), "MISSED_CLASS");
  assert.equal(classify(false, foto(3)), "IRREGULAR_OCCUPANCY");
  assert.equal(classify(false, foto(0, 1)), "IRREGULAR_OCCUPANCY");
  assert.equal(classify(false, foto(0)), "NORMAL");
  assert.equal(classify(true, null), "NO_DATA");
  assert.equal(classify(false, null), "NO_DATA");
});
