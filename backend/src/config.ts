import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  MQTT_URL: z.string().default("mqtt://localhost:1883"),
  MQTT_TOPIC_DETECTIONS: z.string().default("campus/eafit/aulas/+/detections"),
  MQTT_TOPIC_HEALTH: z.string().default("campus/eafit/aulas/+/health"),
  FRONTEND_ORIGIN: z.string().default("http://localhost:5173"),
  AGENTE_URL: z.string().default("http://localhost:8001")
});

export const env = envSchema.parse(process.env);
