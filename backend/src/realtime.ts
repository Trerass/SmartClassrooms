import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { env } from "./config.js";

export function createRealtimeServer(httpServer: HttpServer) {
  return new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_ORIGIN,
      methods: ["GET", "POST"]
    }
  });
}
