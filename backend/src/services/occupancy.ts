// Reglas de ocupación: solo números, sin Prisma ni Express, para probarlas sin base de datos.

export type ClassroomCount = { capacity: number; total: number | null; floor: number; buildingId: string };

export type Summary = {
  classrooms: number;
  withData: number;
  people: number;
  occupancyPct: number | null;
};

/** Porcentaje con un decimal. Puede pasar de 100 (sobrecupo); con capacidad 0 no hay porcentaje. */
export function occupancyPct(people: number, capacity: number): number | null {
  return capacity > 0 ? Math.round((1000 * people) / capacity) / 10 : null;
}

/**
 * Resumen de un grupo de salones. El porcentaje usa solo la capacidad de los salones con lectura:
 * un salón sin foto no cuenta como vacío, porque no sabemos cuántas personas tiene.
 */
export function summarize(rows: ClassroomCount[]): Summary {
  const withData = rows.filter((r) => r.total !== null);
  const people = withData.reduce((s, r) => s + (r.total ?? 0), 0);
  const capacity = withData.reduce((s, r) => s + r.capacity, 0);
  return {
    classrooms: rows.length,
    withData: withData.length,
    people,
    occupancyPct: withData.length ? occupancyPct(people, capacity) : null
  };
}

export type Situation = "NORMAL" | "MISSED_CLASS" | "IRREGULAR_OCCUPANCY" | "NO_DATA";

/**
 * Cruza la foto de una franja con el horario. Solo cuentan estudiantes e indeterminados:
 * aseo o vigilancia dentro de un salón no prueban que haya clase ni son uso indebido.
 */
export function classify(hasClass: boolean, reading: { students: number; undetermined: number } | null): Situation {
  if (!reading) return "NO_DATA";
  const people = reading.students + reading.undetermined > 0;
  if (hasClass) return people ? "NORMAL" : "MISSED_CLASS";
  return people ? "IRREGULAR_OCCUPANCY" : "NORMAL";
}

/** Un resumen por cada valor de la llave (bloque o piso), en el orden en que aparecen. */
export function summarizeBy<K extends string | number>(rows: ClassroomCount[], key: (r: ClassroomCount) => K) {
  const groups = new Map<K, ClassroomCount[]>();
  for (const r of rows) {
    const k = key(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  return [...groups].map(([k, g]) => ({ key: k, ...summarize(g) }));
}

/** Agrega el porcentaje a un salón con su último conteo; sin foto queda en null ("Sin datos"). */
export function withOccupancy<T extends { total: number | null; capacity: number }>(row: T) {
  return { ...row, occupancyPct: row.total === null ? null : occupancyPct(row.total, row.capacity) };
}
