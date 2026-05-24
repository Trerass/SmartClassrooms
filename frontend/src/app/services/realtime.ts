import { io } from "socket.io-client";

export interface OccupancyReadingEvent {
  id: string;
  classroomId: string;
  peopleCount: number;
  confidence: number;
  occupied: boolean;
  source: string;
  detectedAt: string;
}

const socketUrl = import.meta.env.VITE_SOCKET_URL ?? "http://localhost:4000";

export const socket = io(socketUrl, {
  autoConnect: false
});
