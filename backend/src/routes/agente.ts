import { Router } from "express";
import { z } from "zod";
import { env } from "../config.js";

export const agenteRouter = Router();

const Pregunta = z.object({ pregunta: z.string().trim().min(1).max(500) });

/** Reenvía la pregunta al agente (vision-service/agente_api.py) y devuelve su respuesta y sus pasos. */
agenteRouter.post("/", async (req, res) => {
  const p = Pregunta.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Escribe una pregunta de máximo 500 caracteres." });
  try {
    // El agente puede encadenar varias llamadas al modelo; 90 s evita que una petición quede colgada para siempre.
    const r = await fetch(`${env.AGENTE_URL}/preguntar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(p.data),
      signal: AbortSignal.timeout(90_000)
    });
    res.status(r.status).json(await r.json());
  } catch (error) {
    console.error("Agente no disponible:", error);
    res.status(502).json({ error: "El asistente no está disponible en este momento." });
  }
});
