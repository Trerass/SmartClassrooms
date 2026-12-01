import { Router } from "express";
import { listSchedules } from "../repositories/classrooms.js";

export const schedulesRouter = Router();

/** Clases programadas de un bloque o de un piso: ?building=38&floor=1. weekday: 1 = lunes ... 5 = viernes. */
schedulesRouter.get("/", async (req, res, next) => {
  try {
    const { building, floor } = req.query;
    if (typeof building !== "string" || !building) return res.status(400).json({ error: "Falta el bloque (building)" });
    if (floor !== undefined && !/^\d+$/.test(String(floor))) return res.status(400).json({ error: "floor debe ser un número" });
    res.json(await listSchedules({ buildingId: building, floor: floor === undefined ? undefined : Number(floor) }));
  } catch (error) {
    next(error);
  }
});
