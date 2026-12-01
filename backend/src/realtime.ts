import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { env } from "./config.js";
import { latestByClassroom } from "./repositories/readings.js";
import { withOccupancy } from "./services/occupancy.js";

const sala = (buildingId: string) => `bloque:${buildingId}`;

export function createRealtimeServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.FRONTEND_ORIGIN,
      methods: ["GET", "POST"]
    }
  });

  // Cada navegador mira un bloque a la vez: al cambiar de bloque sale de la sala anterior.
  io.on("connection", (socket) => {
    socket.on("bloque:mirar", (buildingId: unknown) => {
      for (const room of socket.rooms) if (room.startsWith("bloque:")) socket.leave(room);
      if (typeof buildingId === "string" && buildingId.length <= 20) socket.join(sala(buildingId));
    });
  });

  return io;
}

/**
 * Avisa a quienes miran el bloque que un salón cambió. Envía la misma forma que GET /api/classrooms,
 * así el dashboard la usa sin otra consulta. Lo llama quien guarda una lectura.
 */
export async function notifyReading(io: Server, classroomId: string) {
  const [row] = await latestByClassroom({ classroomId });
  if (row) io.to(sala(row.buildingId)).emit("occupancy:updated", withOccupancy(row));
}
