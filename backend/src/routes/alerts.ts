import { Router } from "express";
import { prisma } from "../prisma.js";

export const alertsRouter = Router();

alertsRouter.get("/", async (_req, res, next) => {
  try {
    const alerts = await prisma.alert.findMany({
      include: { classroom: true },
      orderBy: { createdAt: "desc" },
      take: 100
    });

    res.json(alerts);
  } catch (error) {
    next(error);
  }
});

alertsRouter.patch("/:id/resolve", async (req, res, next) => {
  try {
    const alert = await prisma.alert.update({
      where: { id: req.params.id },
      data: { resolved: true }
    });

    res.json(alert);
  } catch (error) {
    next(error);
  }
});
