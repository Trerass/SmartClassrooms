import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import type { Salon } from "./api";

const socketUrl = import.meta.env.VITE_SOCKET_URL ?? "http://localhost:4000";

export const socket = io(socketUrl, { autoConnect: false });

/**
 * Se une a la sala del bloque y llama a `alCambiar` con cada salón actualizado (misma forma que GET /classrooms).
 * Devuelve si hay conexión en vivo.
 */
export function useBloqueEnVivo(bloqueId: string, alCambiar: (salon: Salon) => void) {
  const [conectado, setConectado] = useState(socket.connected);
  const callback = useRef(alCambiar);
  callback.current = alCambiar;

  useEffect(() => {
    const unirse = () => {
      setConectado(true);
      socket.emit("bloque:mirar", bloqueId); // también al reconectar: el servidor olvida las salas
    };
    const caido = () => setConectado(false);
    const cambio = (s: Salon) => s.buildingId === bloqueId && callback.current(s);

    socket.on("connect", unirse);
    socket.on("disconnect", caido);
    socket.on("occupancy:updated", cambio);
    if (socket.connected) unirse();
    else socket.connect();

    return () => {
      socket.off("connect", unirse);
      socket.off("disconnect", caido);
      socket.off("occupancy:updated", cambio);
    };
  }, [bloqueId]);

  return conectado;
}
