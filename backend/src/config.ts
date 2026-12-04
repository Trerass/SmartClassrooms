import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  MQTT_URL: z.string().default("mqtt://localhost:1883"),
  MQTT_TOPIC_DETECTIONS: z.string().default("campus/eafit/aulas/+/detections"),
  MQTT_TOPIC_HEALTH: z.string().default("campus/eafit/aulas/+/health"),
  // Aviso del worker de visión al guardar un conteo: el backend lo reenvía al bloque por Socket.IO.
  MQTT_TOPIC_COUNTS: z.string().default("campus/eafit/aulas/+/conteo"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  // "false" apaga el programador de capturas (por ejemplo, en un segundo backend o en pruebas).
  CAPTURE_SCHEDULER: z.enum(["true", "false"]).default("true"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:5173"),
  AGENTE_URL: z.string().default("http://localhost:8001")
});

export const env = envSchema.parse(process.env);
