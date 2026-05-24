import mqtt from "mqtt";
import { z } from "zod";
import type { Server } from "socket.io";
import { env } from "../config.js";
import { prisma } from "../prisma.js";

const detectionSchema = z.object({
  aulaId: z.string(),
  peopleCount: z.number().int().min(0),
  confidence: z.number().min(0).max(1),
  occupied: z.boolean(),
  source: z.string().default("yolo"),
  frameId: z.string().optional(),
  timestamp: z.string().datetime().optional()
});

export function connectMqtt(io: Server) {
  const client = mqtt.connect(env.MQTT_URL);

  client.on("connect", () => {
    client.subscribe([env.MQTT_TOPIC_DETECTIONS, env.MQTT_TOPIC_HEALTH]);
    console.log(`MQTT conectado en ${env.MQTT_URL}`);
  });

  client.on("message", async (topic, payload) => {
    if (!topic.endsWith("/detections")) {
      io.emit("device:health", { topic, payload: payload.toString() });
      return;
    }

    try {
      const parsed = detectionSchema.parse(JSON.parse(payload.toString()));
      const reading = await prisma.occupancyReading.create({
        data: {
          classroomId: parsed.aulaId,
          peopleCount: parsed.peopleCount,
          confidence: parsed.confidence,
          occupied: parsed.occupied,
          source: parsed.source,
          frameId: parsed.frameId,
          detectedAt: parsed.timestamp ? new Date(parsed.timestamp) : new Date()
        }
      });

      io.emit("occupancy:updated", reading);
    } catch (error) {
      console.error("Payload MQTT invalido", error);
    }
  });

  return client;
}
