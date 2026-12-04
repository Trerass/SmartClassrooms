import mqtt from "mqtt";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import type { Server } from "socket.io";
import { env } from "../config.js";
import { saveReading } from "../repositories/readings.js";
import { notifyReading } from "../realtime.js";

const detectionSchema = z.object({
  aulaId: z.string(),
  peopleCount: z.number().int().min(0),
  confidence: z.number().min(0).max(1),
  occupied: z.boolean(),
  source: z.string().default("yolo"),
  frameId: z.string().optional(),
  timestamp: z.string().datetime().optional()
});

/** Aviso del worker de visión: el conteo ya está guardado en PostgreSQL (UPSERT por salón y franja). */
const countSchema = z.object({
  aulaId: z.string(),
  slot: z.string(),
  total: z.number().int().min(0)
});

export const captureTopic = (aulaId: string) => `campus/eafit/aulas/${aulaId}/capturar`;

export function connectMqtt(io: Server) {
  const client = mqtt.connect(env.MQTT_URL);

  client.on("connect", () => {
    client.subscribe([env.MQTT_TOPIC_DETECTIONS, env.MQTT_TOPIC_HEALTH, env.MQTT_TOPIC_COUNTS]);
    console.log(`MQTT conectado en ${env.MQTT_URL}`);
  });

  client.on("message", async (topic, payload) => {
    if (topic.endsWith("/conteo")) {
      try {
        await handleCount(io, payload.toString(), topic);
      } catch (error) {
        console.error(`Aviso de conteo inválido (${topic})`, error);
      }
      return;
    }
    if (!topic.endsWith("/detections")) {
      io.emit("device:health", { topic, payload: payload.toString() });
      return;
    }

    try {
      await handleDetection(io, payload.toString(), topic);
    } catch (error) {
      console.error(`${motivoError(error)} (${topic})`, error);
    }
  });

  return client;
}

/** Valida una detección, la guarda y avisa al bloque. Separada del broker para poder probarla. */
export async function handleDetection(io: Server, payload: string, topic: string) {
  const parsed = detectionSchema.parse(JSON.parse(payload));
  // El tema es campus/eafit/aulas/<aulaId>/detections: si no coincide, no sabemos a qué salón creerle.
  const aulaDelTema = topic.split("/").at(-2);
  if (aulaDelTema !== parsed.aulaId)
    throw new DeteccionRechazada(`El salón del mensaje (${parsed.aulaId}) no coincide con el del tema (${aulaDelTema})`);
  // Una cámara con el reloj adelantado dejaría su lectura como "la última" hasta que llegue esa hora.
  const detectedAt = parsed.timestamp ? new Date(parsed.timestamp) : new Date();
  if (detectedAt.getTime() - Date.now() > 5 * 60_000)
    throw new DeteccionRechazada(`Hora de la detección en el futuro (${parsed.timestamp}): revisar el reloj de la cámara`);
  await saveReading({
    classroomId: parsed.aulaId,
    peopleCount: parsed.peopleCount,
    // Este mensaje no trae roles: las personas quedan con rol desconocido, no como 0 estudiantes.
    undetermined: parsed.peopleCount,
    confidence: parsed.confidence,
    occupied: parsed.occupied,
    source: parsed.source,
    frameId: parsed.frameId,
    detectedAt
  });
  // La lectura ya quedó guardada: si falla el aviso en vivo no se reporta como detección perdida.
  await notifyReading(io, parsed.aulaId).catch((e) => console.error("Lectura guardada, pero no se pudo avisar en vivo", e));
}

/**
 * El worker ya guardó el conteo: solo falta avisar a quienes miran el bloque. No se guarda nada aquí,
 * así un aviso repetido no cuenta doble.
 */
export async function handleCount(io: Server, payload: string, topic: string) {
  const parsed = countSchema.parse(JSON.parse(payload));
  const aulaDelTema = topic.split("/").at(-2);
  if (aulaDelTema !== parsed.aulaId)
    throw new DeteccionRechazada(`El salón del aviso (${parsed.aulaId}) no coincide con el del tema (${aulaDelTema})`);
  await notifyReading(io, parsed.aulaId);
}

/** Ordena a la cámara del salón tomar la foto de la franja. QoS 1: el broker la reintenta si se pierde. */
export function publishCapture(client: mqtt.MqttClient, capture: { classroomId: string; slot: string }) {
  return client.publishAsync(captureTopic(capture.classroomId), JSON.stringify({ slot: capture.slot }), { qos: 1 });
}

/** Mensaje bien formado pero que no se debe guardar; su texto ya explica la causa. */
export class DeteccionRechazada extends Error {}

/** Explica por qué no se guardó una detección, para que el registro diga dónde buscar. */
export function motivoError(error: unknown) {
  if (error instanceof DeteccionRechazada) return error.message;
  if (error instanceof SyntaxError || error instanceof z.ZodError) return "Mensaje MQTT inválido (no es JSON o le faltan campos)";
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003")
    return "Detección de un salón que no está registrado";
  return "No se pudo guardar la detección MQTT (¿base de datos caída?)";
}
