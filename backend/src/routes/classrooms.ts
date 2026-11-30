import { Router } from "express";
import { prisma } from "../prisma.js";

export const classroomsRouter = Router();

classroomsRouter.get("/", async (_req, res, next) => {
  try {
    const classrooms = await prisma.classroom.findMany({
      orderBy: [{ buildingId: "asc" }, { floor: "asc" }, { id: "asc" }],
      include: {
        readings: {
          orderBy: { detectedAt: "desc" },
          take: 1
        },
        alerts: {
          where: { resolved: false },
          orderBy: { createdAt: "desc" }
        }
      }
    });

    res.json(classrooms);
  } catch (error) {
    next(error);
  }
});

classroomsRouter.get("/:id/readings", async (req, res, next) => {
  try {
    const readings = await prisma.occupancyReading.findMany({
      where: { classroomId: req.params.id },
      orderBy: { detectedAt: "desc" },
      take: 200
    });

    res.json(readings);
  } catch (error) {
    next(error);
  }
});
