import { create } from "zustand";
import { socket, type OccupancyReadingEvent } from "../services/realtime";

interface RealtimeState {
  connected: boolean;
  latestReadings: Record<string, OccupancyReadingEvent>;
  connect: () => void;
  disconnect: () => void;
}

export const useRealtimeStore = create<RealtimeState>((set) => ({
  connected: false,
  latestReadings: {},
  connect: () => {
    socket.connect();
    socket.on("connect", () => set({ connected: true }));
    socket.on("disconnect", () => set({ connected: false }));
    socket.on("occupancy:updated", (reading: OccupancyReadingEvent) => {
      set((state) => ({
        latestReadings: {
          ...state.latestReadings,
          [reading.classroomId]: reading
        }
      }));
    });
  },
  disconnect: () => {
    socket.disconnect();
    set({ connected: false });
  }
}));
