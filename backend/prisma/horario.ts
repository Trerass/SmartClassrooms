// Horario de clases: el de ejemplo que carga el seed y el lector del horario real en CSV.
// Las reglas no usan Prisma, para probarlas sin base de datos; solo guardarHorario la recibe.
import type { PrismaClient } from "@prisma/client";

export type Clase = {
  classroomId: string;
  courseName: string;
  professor: string;
  weekday: number; // 1 = lunes ... 5 = viernes
  startsAt: string; // "HH:MM"
  endsAt: string;
  expectedStudents: number;
};

/** Inicio de las franjas de 90 min; igual que SLOT_STARTS en src/services/scheduler.ts. */
const FRANJAS = ["06:00", "07:30", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "19:30"];

const CURSOS = [
  "Cálculo diferencial", "Álgebra lineal", "Física I", "Programación", "Estructuras de datos",
  "Bases de datos", "Estadística", "Química general", "Contabilidad", "Microeconomía",
  "Derecho constitucional", "Diseño de software", "Redes", "Inteligencia artificial", "Inglés",
  "Ética", "Mercadeo", "Termodinámica", "Ecuaciones diferenciales", "Historia del arte"
];
const PROFESORES = ["Prof. Restrepo", "Prof. Gómez", "Prof. Martínez", "Prof. López", "Prof. Ramírez", "Prof. Ospina", "Prof. Cardona", "Prof. Henao"];

/** Generador pseudoaleatorio con semilla (mulberry32): el horario de ejemplo sale igual en cada seed. */
function aleatorio(semilla: string) {
  let a = [...semilla].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sumar = (hora: string, minutos: number) => {
  const [h, m] = hora.split(":").map(Number);
  const total = h * 60 + m + minutos;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * Horario de ejemplo: cada salón tiene clases en un poco más de la mitad de las franjas, de lunes a
 * viernes; una de cada cuatro dura 3 h (dos franjas seguidas). Sirve hasta tener el horario real.
 */
export function horarioDeEjemplo(salones: { id: string; capacity: number }[]): Clase[] {
  const clases: Clase[] = [];
  for (const salon of salones) {
    const rnd = aleatorio(salon.id);
    for (let weekday = 1; weekday <= 5; weekday++) {
      for (let i = 0; i < FRANJAS.length; i++) {
        if (rnd() > 0.55) continue;
        const larga = i + 1 < FRANJAS.length && rnd() < 0.25;
        clases.push({
          classroomId: salon.id,
          courseName: CURSOS[Math.floor(rnd() * CURSOS.length)],
          professor: PROFESORES[Math.floor(rnd() * PROFESORES.length)],
          weekday,
          startsAt: FRANJAS[i],
          endsAt: sumar(FRANJAS[i], larga ? 180 : 90),
          expectedStudents: Math.max(1, Math.round(salon.capacity * (0.6 + 0.4 * rnd())))
        });
        if (larga) i++; // la clase de 3 h ocupa también la franja siguiente
      }
    }
  }
  return clases;
}

const DIAS: Record<string, number> = { lunes: 1, martes: 2, miercoles: 3, miércoles: 3, jueves: 4, viernes: 5 };
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Separa una línea CSV respetando comillas ("Cálculo, grupo 2"). Acepta coma o punto y coma (Excel en español). */
function campos(linea: string, sep: string) {
  const out: string[] = [];
  let actual = "";
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"' && comillas && linea[i + 1] === '"') {
      actual += '"';
      i++;
    } else if (ch === '"') comillas = !comillas;
    else if (ch === sep && !comillas) {
      out.push(actual.trim());
      actual = "";
    } else actual += ch;
  }
  out.push(actual.trim());
  return out;
}

const COLUMNAS = ["salon", "curso", "profesor", "dia", "inicio", "fin", "estudiantes"] as const;

/**
 * Lee el horario real. Columnas: salon,curso,profesor,dia,inicio,fin,estudiantes
 *   38-101,Cálculo diferencial,Prof. Restrepo,lunes,07:30,09:00,35
 * dia: 1-5 o lunes..viernes; horas HH:MM. Devuelve las clases válidas y un error por cada fila mala,
 * para corregir el archivo antes de programar fotos a la hora equivocada.
 */
export function leerHorarioCsv(texto: string, salonesValidos: Set<string>) {
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
  const errores: string[] = [];
  const clases: Clase[] = [];
  if (lineas.length === 0) return { clases, errores: ["El archivo está vacío"] };

  const sep = lineas[0].includes(";") && !lineas[0].includes(",") ? ";" : ",";
  const encabezado = campos(lineas[0], sep).map((c) => c.toLowerCase());
  const faltan = COLUMNAS.filter((c) => !encabezado.includes(c));
  if (faltan.length) return { clases, errores: [`Faltan columnas en el encabezado: ${faltan.join(", ")}`] };
  const col = Object.fromEntries(COLUMNAS.map((c) => [c, encabezado.indexOf(c)])) as Record<(typeof COLUMNAS)[number], number>;

  lineas.slice(1).forEach((linea, i) => {
    const f = campos(linea, sep);
    const fila = `Fila ${i + 2}`;
    const salon = f[col.salon];
    const dia = /^\d$/.test(f[col.dia]) ? Number(f[col.dia]) : DIAS[f[col.dia]?.toLowerCase() ?? ""];
    const [inicio, fin] = [f[col.inicio], f[col.fin]].map((h) => (h?.length === 4 ? `0${h}` : h)); // "7:30" → "07:30"
    const estudiantes = Number(f[col.estudiantes] || 0);
    if (!salonesValidos.has(salon)) return errores.push(`${fila}: el salón "${salon}" no existe`);
    if (!f[col.curso]) return errores.push(`${fila}: falta el curso`);
    if (!(dia >= 1 && dia <= 5)) return errores.push(`${fila}: día "${f[col.dia]}" inválido (1-5 o lunes..viernes)`);
    if (!HORA.test(inicio ?? "") || !HORA.test(fin ?? "")) return errores.push(`${fila}: hora inválida (use HH:MM)`);
    if (inicio >= fin) return errores.push(`${fila}: la clase termina antes de empezar (${inicio}-${fin})`);
    if (!Number.isInteger(estudiantes) || estudiantes < 0) return errores.push(`${fila}: número de estudiantes inválido`);
    clases.push({
      classroomId: salon,
      courseName: f[col.curso],
      professor: f[col.profesor] ?? "",
      weekday: dia,
      startsAt: inicio,
      endsAt: fin,
      expectedStudents: estudiantes
    });
  });

  // Dos clases a la vez en el mismo salón suele ser un error de digitación.
  const porSalonDia = new Map<string, Clase[]>();
  for (const c of clases) {
    const k = `${c.classroomId}|${c.weekday}`;
    porSalonDia.set(k, [...(porSalonDia.get(k) ?? []), c]);
  }
  for (const lista of porSalonDia.values()) {
    lista.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    for (let i = 1; i < lista.length; i++)
      if (lista[i].startsAt < lista[i - 1].endsAt)
        errores.push(`Cruce en ${lista[i].classroomId} el día ${lista[i].weekday}: ${lista[i - 1].startsAt}-${lista[i - 1].endsAt} y ${lista[i].startsAt}-${lista[i].endsAt}`);
  }
  return { clases, errores };
}

/** Clases que no empiezan en una franja: la foto se toma igual (al minuto 30 de la franja), pero conviene saberlo. */
export function fueraDeFranja(clases: Clase[]) {
  return clases.filter((c) => !FRANJAS.includes(c.startsAt));
}

/** Reemplaza, en una sola transacción, el horario de los salones dados (los demás no se tocan). */
export async function guardarHorario(prisma: PrismaClient, clases: Clase[], salones: string[]) {
  await prisma.$transaction(async (tx) => {
    await tx.classSchedule.deleteMany({ where: { classroomId: { in: salones } } });
    for (let i = 0; i < clases.length; i += 2000) await tx.classSchedule.createMany({ data: clases.slice(i, i + 2000) });
  }, { timeout: 120_000 });
}
