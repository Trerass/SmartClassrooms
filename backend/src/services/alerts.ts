// Reglas de alertas (T14): deciden cuándo hay alerta, sin Prisma, MQTT ni Express.
// Cada alerta es una función: una nueva se agrega aquí sin tocar las demás.
import type { Capture } from "./scheduler.js";

/** Con más fotos esperando que esto, los workers no alcanzan: hay que agregar más (T16, T39). */
export const QUEUE_BACKLOG_LIMIT = 300;

const key = (c: Capture) => `${c.classroomId}|${c.slot}`;

/**
 * Separa las capturas vencidas en las que no trajeron foto (alerta de mantenimiento, la franja
 * queda "sin datos") y las que sí (se cierra la alerta del salón si la tenía).
 */
export function missingPhotos(expired: Capture[], received: Capture[]) {
  const got = new Set(received.map(key));
  return {
    missing: expired.filter((c) => !got.has(key(c))),
    arrived: expired.filter((c) => got.has(key(c)))
  };
}

export function noPhotoMessage(c: Capture) {
  const hora = c.slot.slice(11);
  return `El salón ${c.classroomId} no envió la foto de la franja de las ${hora} (${c.slot.slice(0, 10)}): revisar la cámara.`;
}

export function queueBacklogged(pending: number) {
  return pending > QUEUE_BACKLOG_LIMIT;
}
