import { Router } from "express";
import { getClassroomExtras } from "../repositories/classrooms.js";
import { latestByClassroom, listForClassroom } from "../repositories/readings.js";
import { withOccupancy } from "../services/occupancy.js";

export const classroomsRouter = Router();

/** Salones con su último conteo por rol. Filtros opcionales: ?building=38&floor=1 */
classroomsRouter.get("/", async (req, res, next) => {
  try {
    const { building, floor } = req.query;
    if (building !== undefined && typeof building !== "string") return res.status(400).json({ error: "building inválido" });
    if (floor !== undefined && !/^\d+$/.test(String(floor))) return res.status(400).json({ error: "floor debe ser un número" });
    const rows = await latestByClassroom({ buildingId: building, floor: floor === undefined ? undefined : Number(floor) });
    res.json(rows.map(withOccupancy));
  } catch (error) {
    next(error);
  }
});

classroomsRouter.get("/:id", async (req, res, next) => {
  try {
    const [[row], extras] = await Promise.all([latestByClassroom({ classroomId: req.params.id }), getClassroomExtras(req.params.id)]);
    if (!row || !extras) return res.status(404).json({ error: "Salón no encontrado" });
    res.json({ ...withOccupancy(row), ...extras });
  } catch (error) {
    next(error);
  }
});

classroomsRouter.get("/:id/readings", async (req, res, next) => {
  try {
    res.json(await listForClassroom(req.params.id));
  } catch (error) {
    next(error);
  }
});
