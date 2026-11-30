import { Router } from "express";
import { listRecent, resolve } from "../repositories/alerts.js";

export const alertsRouter = Router();

alertsRouter.get("/", async (_req, res, next) => {
  try {
    res.json(await listRecent());
  } catch (error) {
    next(error);
  }
});

alertsRouter.patch("/:id/resolve", async (req, res, next) => {
  try {
    res.json(await resolve(req.params.id));
  } catch (error) {
    next(error);
  }
});
