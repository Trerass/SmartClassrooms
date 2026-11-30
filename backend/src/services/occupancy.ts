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
