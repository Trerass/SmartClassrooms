// T07: 40 bloques × 3 pisos × 5 salones = 600 salones, con capacidad y horario.
// Si existe prisma/horario.csv (el horario real), se carga ese; si no, uno de ejemplo.
// Se puede correr varias veces: no borra conteos ni alertas, solo reemplaza el horario.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { fueraDeFranja, guardarHorario, horarioDeEjemplo, leerHorarioCsv, type Clase } from "./horario.js";

const prisma = new PrismaClient();

const BLOQUES = 40;
const PISOS = 3;
const SALONES_POR_PISO = 5;
const CAPACIDADES = [25, 30, 35, 40, 45, 50];

/** Salones del campus: "38-101" es el bloque 38, piso 1, salón 01. */
function salonesDelCampus() {
  const salones: { id: string; name: string; buildingId: string; floor: number; capacity: number }[] = [];
  for (let b = 1; b <= BLOQUES; b++)
    for (let piso = 1; piso <= PISOS; piso++)
      for (let n = 1; n <= SALONES_POR_PISO; n++) {
        const id = `${b}-${piso}${String(n).padStart(2, "0")}`;
        // El último salón de cada piso es un laboratorio, más pequeño.
        const laboratorio = n === SALONES_POR_PISO;
        salones.push({
          id,
          name: `${laboratorio ? "Laboratorio" : "Aula"} ${id}`,
          buildingId: String(b),
          floor: piso,
          capacity: laboratorio ? 25 : CAPACIDADES[(b * 7 + piso * 3 + n) % CAPACIDADES.length]
        });
      }
  return salones;
}

async function main() {
  const salones = salonesDelCampus();

  for (let b = 1; b <= BLOQUES; b++) {
    const id = String(b);
    await prisma.building.upsert({
      where: { id },
      update: { name: `Bloque ${id}`, floors: PISOS },
      create: { id, name: `Bloque ${id}`, floors: PISOS }
    });
  }
  await prisma.$transaction(
    salones.map((s) => prisma.classroom.upsert({ where: { id: s.id }, update: s, create: s }))
  );

  const csv = fileURLToPath(new URL("./horario.csv", import.meta.url));
  let clases: Clase[];
  if (existsSync(csv)) {
    const { clases: reales, errores } = leerHorarioCsv(readFileSync(csv, "utf8"), new Set(salones.map((s) => s.id)));
    if (errores.length) {
      console.error(`prisma/horario.csv tiene ${errores.length} errores; corríjalos antes de cargarlo:\n  ${errores.slice(0, 30).join("\n  ")}`);
      process.exitCode = 1;
      return;
    }
    clases = reales;
    console.log(`Horario real: ${clases.length} clases de prisma/horario.csv`);
  } else {
    clases = horarioDeEjemplo(salones);
    console.log(`Horario de ejemplo: ${clases.length} clases (para el real, ver backend/README.md › Horario)`);
  }
  const fuera = fueraDeFranja(clases);
  if (fuera.length) console.warn(`${fuera.length} clases no empiezan en una franja de 90 min (ej.: ${fuera[0].classroomId} ${fuera[0].startsAt})`);
  await guardarHorario(prisma, clases, salones.map((s) => s.id));
  console.log(`Seed listo: ${BLOQUES} bloques y ${salones.length} salones`);
}

main().finally(() => prisma.$disconnect());
