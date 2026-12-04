import { Redis } from "ioredis";
import { env } from "../config.js";

/**
 * Cola de fotos en Redis (stream "fotos", grupo "workers"). Con un stream y un grupo de consumidores,
 * cada foto la toma un solo worker, y si ese worker se cae a mitad, otro la reclama (XAUTOCLAIM).
 * El worker borra la foto (XDEL) apenas guarda el conteo: las fotos nunca quedan guardadas.
 */
export const STREAM = "fotos";
export const GROUP = "workers";

let redis: Redis | null = null;
function client() {
  // lazyConnect: importar las rutas (por ejemplo en las pruebas) no abre una conexión.
  redis ??= new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 2 });
  return redis;
}

export type Foto = { aulaId: string; slot: string; foto: Buffer };

export async function enqueuePhoto({ aulaId, slot, foto }: Foto) {
  return client().xadd(STREAM, "*", "aulaId", aulaId, "slot", slot, "recibidaEn", new Date().toISOString(), "foto", foto);
}

/** Fotos en la cola, incluidas las que un worker está analizando. */
export async function pendingPhotos() {
  return client().xlen(STREAM);
}

export async function closeQueue() {
  await redis?.quit();
  redis = null;
}
