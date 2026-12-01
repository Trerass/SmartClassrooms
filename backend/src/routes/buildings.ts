import { Router } from "express";
import { getBuilding, listBuildings } from "../repositories/classrooms.js";
import { latestByClassroom } from "../repositories/readings.js";
import { openAlertCounts } from "../repositories/alerts.js";
import { summarize, summarizeBy } from "../services/occupancy.js";

export const buildingsRouter = Router();

// shortcut: resume en memoria las 600 filas de latestByClassroom; pasar a GROUP BY en SQL si el campus supera unos miles de salones.
buildingsRouter.get("/", async (_req, res, next) => {
  try {
    const [buildings, rows] = await Promise.all([listBuildings(), latestByClassroom()]);
    const byBuilding = new Map(summarizeBy(rows, (r) => r.buildingId).map(({ key, ...s }) => [key, s]));
    res.json(buildings.map((b) => ({ ...b, ...(byBuilding.get(b.id) ?? summarize([])) })));
  } catch (error) {
    next(error);
  }
});

buildingsRouter.get("/:id", async (req, res, next) => {
  try {
    const building = await getBuilding(req.params.id);
    if (!building) return res.status(404).json({ error: "Bloque no encontrado" });
    const [rows, alerts] = await Promise.all([latestByClassroom({ buildingId: building.id }), openAlertCounts(building.id)]);
    const floors = summarizeBy(rows, (r) => r.floor).map(({ key, ...s }) => ({
      floor: key,
      ...s,
      openAlerts: rows.filter((r) => r.floor === key).reduce((n, r) => n + (alerts.get(r.classroomId) ?? 0), 0)
    }));
    res.json({ ...building, ...summarize(rows), floorsSummary: floors });
  } catch (error) {
    next(error);
  }
});
