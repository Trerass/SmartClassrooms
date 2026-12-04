import { Router, type ErrorRequestHandler } from "express";
import multer from "multer";
import { classroomExists } from "../repositories/captures.js";
import { enqueuePhoto } from "../queue/fotos.js";

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const AULA = /^[A-Za-z0-9-]{1,20}$/;
const SLOT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// En memoria: la foto pasa directo a la cola y nunca se escribe en el disco del backend.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } });

/** Todo JPEG empieza con FF D8 FF; una foto cortada o un archivo de otro tipo no entra a la cola. */
export function isJpeg(data: Buffer) {
  return data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
}

export const capturesRouter = Router();

/**
 * POST /api/capturas (multipart): foto (JPEG ≤ 15 MB), aulaId "38-101" y slot "2026-12-01T07:30".
 * No analiza nada: mete la foto en la cola y responde 202 de inmediato, para que la cámara no espere al modelo.
 */
capturesRouter.post("/", upload.single("foto"), async (req, res, next) => {
  try {
    const { aulaId, slot } = req.body as { aulaId?: unknown; slot?: unknown };
    if (typeof aulaId !== "string" || !AULA.test(aulaId)) return res.status(400).json({ error: "aulaId inválido" });
    if (typeof slot !== "string" || !SLOT.test(slot)) return res.status(400).json({ error: "slot inválido: use AAAA-MM-DDTHH:MM" });
    if (!req.file) return res.status(400).json({ error: "Falta la foto (campo 'foto')" });
    if (!isJpeg(req.file.buffer)) return res.status(415).json({ error: "La foto debe ser JPEG" });
    // Una cámara sin salón asignado está viva, pero su foto no tiene a quién contarle.
    if (!(await classroomExists(aulaId))) return res.status(404).json({ error: `El salón ${aulaId} no está registrado` });
    try {
      await enqueuePhoto({ aulaId, slot, foto: req.file.buffer });
    } catch (error) {
      // 503 y no 500: la cámara reintenta con la misma franja y el reintento no cuenta doble.
      console.error("No se pudo encolar la foto (¿Redis caído?)", error);
      return res.status(503).json({ error: "Cola de fotos no disponible, reintente" });
    }
    res.status(202).json({ recibida: true });
  } catch (error) {
    next(error);
  }
});

/** Errores de multer (foto muy grande, campos de más) con su código HTTP, en vez de un 500. */
export const uploadErrors: ErrorRequestHandler = (error, _req, res, next) => {
  if (!(error instanceof multer.MulterError)) return next(error);
  if (error.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "La foto supera los 15 MB" });
  return res.status(400).json({ error: `Petición inválida: ${error.message}` });
};

capturesRouter.use(uploadErrors);
