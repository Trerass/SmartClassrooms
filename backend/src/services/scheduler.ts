// Reglas del programador de capturas (T11): solo fechas y números, sin MQTT, HTTP ni Prisma,
// para probarlas sin broker ni base de datos.
//
// Una foto por salón en cada franja de 90 minutos, de lunes a viernes, haya clase o no
// (docs/arquitectura-escalable.md, sección 3). Momento de la foto:
//   inicio de la franja + 30 min (el tercio de una clase de 1,5 h) + desfase fijo del salón.
// El desfase reparte las 600 fotos de una franja en una ventana de 10 minutos (±5 min), para que
// no lleguen todas en el mismo segundo; cada salón dispara siempre en el mismo minuto.

/** Inicio de cada franja, hora local del campus. Deben coincidir con el horario que carga el seed. */
export const SLOT_STARTS = ["06:00", "07:30", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "19:30"];
export const SLOT_MINUTES = 90;
/** El tercio de una clase de 1,5 h: los que llegan tarde ya entraron y casi nadie se ha ido. */
export const THIRD_MINUTES = 30;
/** Desfase máximo de un salón, hacia adelante o hacia atrás. */
export const MAX_OFFSET_SECONDS = 5 * 60;
/** Si a los 15 minutos de la orden no llegó foto, la franja queda "sin datos" (T14). */
export const NO_PHOTO_MINUTES = 15;
/** Colombia no tiene horario de verano: la hora del campus es siempre UTC−5. */
export const CAMPUS_UTC_OFFSET_MINUTES = -5 * 60;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export type Capture = { classroomId: string; slot: string };

/** FNV-1a de 32 bits: el mismo id da siempre el mismo número, en cualquier equipo y en cualquier día. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Desfase fijo del salón, en segundos, entre −300 y +300. */
export function offsetSeconds(classroomId: string) {
  return (hash(classroomId) % (2 * MAX_OFFSET_SECONDS + 1)) - MAX_OFFSET_SECONDS;
}

/** Fecha local del campus ("2026-12-01") y día de la semana (0 = domingo) de un instante. */
function localDay(at: Date, utcOffsetMin: number) {
  const local = new Date(at.getTime() + utcOffsetMin * MINUTE);
  return { date: local.toISOString().slice(0, 10), weekday: local.getUTCDay() };
}

/** Franjas de un día local: diez de lunes a viernes, ninguna el fin de semana. Ej.: "2026-12-01T07:30". */
export function slotsOfDay(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 6) return [];
  return SLOT_STARTS.map((start) => `${date}T${start}`);
}

/** Instante en que empieza una franja ("2026-12-01T07:30", hora local). */
export function slotStart(slot: string, utcOffsetMin = CAMPUS_UTC_OFFSET_MINUTES) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(slot)) throw new Error(`Franja inválida: ${slot}`);
  return new Date(new Date(`${slot}:00Z`).getTime() - utcOffsetMin * MINUTE);
}

/** Instante en que el salón debe tomar la foto de la franja. */
export function captureAt(slot: string, classroomId: string, utcOffsetMin = CAMPUS_UTC_OFFSET_MINUTES) {
  return new Date(slotStart(slot, utcOffsetMin).getTime() + THIRD_MINUTES * MINUTE + offsetSeconds(classroomId) * 1000);
}

/** Días locales que toca el intervalo [from, to), para no recorrer más franjas de las necesarias. */
function daysBetween(from: Date, to: Date, utcOffsetMin: number) {
  const days = new Set<string>();
  for (let t = from.getTime() - DAY; t <= to.getTime() + DAY; t += DAY) days.add(localDay(new Date(t), utcOffsetMin).date);
  return [...days];
}

/**
 * Capturas que caen en [from, to): las que el programador debe ordenar ahora.
 * Con from = última revisión, un minuto que el cron se salte no deja salones sin foto.
 */
export function dueCaptures(classroomIds: string[], from: Date, to: Date, utcOffsetMin = CAMPUS_UTC_OFFSET_MINUTES): Capture[] {
  const due: Capture[] = [];
  for (const date of daysBetween(from, to, utcOffsetMin))
    for (const slot of slotsOfDay(date))
      for (const classroomId of classroomIds) {
        const at = captureAt(slot, classroomId, utcOffsetMin).getTime();
        if (at >= from.getTime() && at < to.getTime()) due.push({ classroomId, slot });
      }
  return due;
}

/**
 * Por cada salón, la franja más reciente cuyo plazo de foto (orden + 15 min) ya venció, si venció
 * hace menos de una franja. Es la que hay que revisar para la alerta de salón sin foto.
 */
export function expiredCaptures(classroomIds: string[], now: Date, utcOffsetMin = CAMPUS_UTC_OFFSET_MINUTES): Capture[] {
  const slots = daysBetween(new Date(now.getTime() - DAY), now, utcOffsetMin).flatMap(slotsOfDay);
  const result: Capture[] = [];
  for (const classroomId of classroomIds) {
    let latest: Capture | null = null;
    for (const slot of slots) {
      const deadline = captureAt(slot, classroomId, utcOffsetMin).getTime() + NO_PHOTO_MINUTES * MINUTE;
      if (deadline <= now.getTime() && now.getTime() - deadline < SLOT_MINUTES * MINUTE) latest = { classroomId, slot };
    }
    if (latest) result.push(latest);
  }
  return result;
}
