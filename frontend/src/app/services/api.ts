import { useEffect, useState } from "react";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export type Resumen = { classrooms: number; withData: number; people: number; occupancyPct: number | null };
export type Bloque = Resumen & { id: string; name: string; floors: number };
export type PisoResumen = Resumen & { floor: number; openAlerts: number };
export type BloqueDetalle = Bloque & { floorsSummary: PisoResumen[] };
export type Salon = {
  classroomId: string;
  name: string;
  buildingId: string;
  floor: number;
  capacity: number;
  total: number | null; // null = no llegó foto ("Sin datos")
  students: number | null;
  cleaning: number | null;
  security: number | null;
  undetermined: number | null;
  occupancyPct: number | null;
  detectedAt: string | null;
};

/** Una clase del horario. weekday: 1 = lunes ... 5 = viernes; horas "HH:MM". */
export type Clase = {
  id: string;
  classroomId: string;
  courseName: string;
  professor: string;
  weekday: number;
  startsAt: string;
  endsAt: string;
  expectedStudents: number;
};

/** Un conteo guardado (GET /classrooms/:id/readings), del más nuevo al más viejo. */
export type Lectura = {
  id: string;
  classroomId: string;
  slot: string | null; // franja "2026-12-01T07:30"; null en lecturas viejas sin franja
  peopleCount: number;
  students: number;
  cleaning: number;
  security: number;
  undetermined: number;
  detectedAt: string;
};

export type Alerta = { id: string; type: string; message: string; priority: string; createdAt: string };

export type Paso ={ herramienta: string; argumentos: unknown; resultado: unknown };
export type Respuesta = { respuesta: string; pasos: Paso[]; limite_alcanzado: boolean };

async function get<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${apiUrl}/api${path}`, init);
  } catch {
    throw new Error("No hay conexión con el servidor. Revisa tu red o que el backend esté corriendo.");
  }
  if (!res.ok) {
    // El backend y el agente explican el error en { error } o { detail }; si no, un texto genérico.
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? body.detail ?? (res.status === 404 ? "No encontrado" : `Error ${res.status} del servidor`));
  }
  return res.json();
}

export const api = {
  preguntar: (pregunta: string) =>
    get<Respuesta>("/preguntar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pregunta })
    }),
  horarios: (bloque: string, piso: number) =>
    get<Clase[]>(`/schedules?building=${encodeURIComponent(bloque)}&floor=${piso}`),
  salon: (id: string) => get<Salon & { schedules: Clase[]; alerts: Alerta[] }>(`/classrooms/${encodeURIComponent(id)}`),
  lecturas: (id: string) => get<Lectura[]>(`/classrooms/${encodeURIComponent(id)}/readings`),
  bloques: () => get<Bloque[]>("/buildings"),
  bloque: (id: string) => get<BloqueDetalle>(`/buildings/${encodeURIComponent(id)}`),
  salones: (bloque: string, piso: number) =>
    get<Salon[]>(`/classrooms?building=${encodeURIComponent(bloque)}&floor=${piso}`)
};

/** Carga una vez por cada `key` (o al llamar `reload`); ignora respuestas viejas si el usuario ya navegó a otra vista. */
export function useApi<T>(load: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let vigente = true;
    setState((s) => ({ data: s.data, loading: true })); // conserva lo anterior mientras recarga: sin parpadeo
    load()
      .then((data) => vigente && setState({ data, loading: false }))
      .catch((e: Error) => vigente && setState({ error: e.message, loading: false }));
    return () => {
      vigente = false;
    };
  }, [key, intento]);
  return { ...state, reload: () => setIntento((n) => n + 1) };
}

/** Mismo criterio de color en campus, bloque, piso y salón. */
export function colorOcupacion(pct: number | null) {
  if (pct === null) return { bg: "bg-slate-200", text: "text-slate-600", label: "Sin datos" };
  if (pct === 0) return { bg: "bg-gray-300", text: "text-gray-700", label: "Vacío" };
  if (pct > 90) return { bg: "bg-red-500", text: "text-white", label: "Lleno" };
  if (pct > 50) return { bg: "bg-green-500", text: "text-white", label: "Ocupado" };
  return { bg: "bg-yellow-400", text: "text-gray-900", label: "Parcial" };
}
