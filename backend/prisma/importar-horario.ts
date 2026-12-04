// Carga el horario real desde un CSV y reemplaza el de los salones que aparecen en el archivo.
//   pnpm --filter backend horario:importar ruta/al/horario.csv
// Columnas: salon,curso,profesor,dia,inicio,fin,estudiantes (ver horario.ejemplo.csv).
// Si alguna fila tiene un error no se carga nada, para no quedar con medio horario.
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { fueraDeFranja, guardarHorario, leerHorarioCsv } from "./horario.js";

const archivo = process.argv[2];
if (!archivo) {
  console.error("Uso: pnpm --filter backend horario:importar ruta/al/horario.csv");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const salones = new Set((await prisma.classroom.findMany({ select: { id: true } })).map((s) => s.id));
  const { clases, errores } = leerHorarioCsv(readFileSync(archivo, "utf8"), salones);
  if (errores.length) {
    console.error(`No se cargó nada: ${errores.length} errores en ${archivo}\n  ${errores.slice(0, 50).join("\n  ")}`);
    process.exitCode = 1;
  } else {
    const conClase = [...new Set(clases.map((c) => c.classroomId))];
    await guardarHorario(prisma, clases, conClase);
    const fuera = fueraDeFranja(clases);
    if (fuera.length) console.warn(`Aviso: ${fuera.length} clases no empiezan en una franja de 90 min (ej.: ${fuera[0].classroomId} ${fuera[0].startsAt})`);
    console.log(`Horario cargado: ${clases.length} clases en ${conClase.length} salones. Los salones que no están en el archivo conservan su horario.`);
  }
} finally {
  await prisma.$disconnect();
}
