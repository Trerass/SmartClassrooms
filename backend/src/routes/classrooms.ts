import { Router } from "express";
import { listWithLatestAndAlerts } from "../repositories/classrooms.js";
import { listForClassroom } from "../repositories/readings.js";

export const classroomsRouter = Router();

classroomsRouter.get("/", async (_req, res, next) => {
  try {
    res.json(await listWithLatestAndAlerts());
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
