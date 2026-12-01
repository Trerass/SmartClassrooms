import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowRight, Clock, User, Users } from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Estado, Migas } from "./Migas";
import { api, useApi, type Clase } from "../services/api";
import { cn } from "./ui/utils";

// Horarios: misma navegación que el dashboard (Campus → Bloque → Piso → Salón), pero mostrando las clases.

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];

/** Día de la semana de hoy (1 = lunes ... 5 = viernes); en fin de semana, el lunes. */
function diaDeHoy() {
  const d = new Date().getDay();
  return d >= 1 && d <= 5 ? d : 1;
}

/** Si la clase está ocurriendo ahora. Las horas son "HH:MM", así que se comparan como texto. */
function enCurso(c: Clase, ahora = new Date()) {
  const hhmm = ahora.toTimeString().slice(0, 5);
  return c.weekday === ahora.getDay() && c.startsAt <= hhmm && hhmm < c.endsAt;
}

const base = "/horarios";
const migaCampus = { label: "Horarios", to: base };

export function HorariosCampus() {
  const { data, loading, error, reload } = useApi(api.bloques, "horarios-campus");
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Horarios</h2>
        <p className="text-gray-500 mt-1">Elige un bloque, luego un piso, para ver las clases de cada salón.</p>
      </div>
      <Estado loading={loading} error={error} onRetry={reload} />
      {data && data.length === 0 && <p className="text-gray-500">No hay bloques registrados.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {data?.map((b) => (
          <Link
            key={b.id}
            to={`${base}/bloque/${encodeURIComponent(b.id)}`}
            className="rounded-lg border bg-white p-3 shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <p className="text-lg font-bold text-gray-900">{b.id}</p>
            <p className="text-xs text-gray-500">{b.classrooms} salones · {b.floors} pisos</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function HorariosBloque() {
  const { bloqueId = "" } = useParams();
  const { data, loading, error, reload } = useApi(() => api.bloque(bloqueId), `horarios-${bloqueId}`);
  return (
    <div className="space-y-6">
      <Migas items={[migaCampus, { label: data?.name ?? `Bloque ${bloqueId}` }]} />
      <h2 className="text-2xl font-bold text-gray-900">Horarios · {data?.name ?? `Bloque ${bloqueId}`}</h2>
      <Estado loading={loading} error={error} onRetry={reload} />
      {data && data.floorsSummary.length === 0 && <p className="text-gray-500">Este bloque no tiene salones registrados.</p>}
      <div className="space-y-3">
        {data?.floorsSummary.map((p) => (
          <Link key={p.floor} to={`${base}/bloque/${encodeURIComponent(bloqueId)}/piso/${p.floor}`} className="block">
            <Card className="transition hover:shadow-md">
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 font-bold text-blue-700">{p.floor}</div>
                <p className="flex-1 font-semibold text-gray-900">Piso {p.floor} <span className="font-normal text-gray-500">· {p.classrooms} salones</span></p>
                <ArrowRight className="h-4 w-4 text-gray-400" aria-hidden />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Un piso en un día: cada salón con sus clases de ese día y si hay clase ahora. */
export function HorariosPiso() {
  const { bloqueId = "", piso = "" } = useParams();
  const [dia, setDia] = useState(diaDeHoy);
  const salones = useApi(() => api.salones(bloqueId, Number(piso)), `horarios-salones-${bloqueId}/${piso}`);
  const clases = useApi(() => api.horarios(bloqueId, Number(piso)), `horarios-clases-${bloqueId}/${piso}`);
  const error = salones.error ?? clases.error;

  return (
    <div className="space-y-6">
      <Migas
        items={[migaCampus, { label: `Bloque ${bloqueId}`, to: `${base}/bloque/${encodeURIComponent(bloqueId)}` }, { label: `Piso ${piso}` }]}
      />
      <h2 className="text-2xl font-bold text-gray-900">Horarios · Bloque {bloqueId} · Piso {piso}</h2>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Día de la semana">
        {DIAS.map((nombre, i) => (
          <button
            key={nombre}
            role="tab"
            aria-selected={dia === i + 1}
            onClick={() => setDia(i + 1)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium",
              dia === i + 1 ? "border-blue-600 bg-blue-600 text-white" : "bg-white text-gray-700 hover:bg-gray-50"
            )}
          >
            {nombre}
          </button>
        ))}
      </div>

      <Estado loading={salones.loading || clases.loading} error={error} onRetry={() => (salones.reload(), clases.reload())} />
      {salones.data && salones.data.length === 0 && <p className="text-gray-500">No hay salones en este piso.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {salones.data?.map((s) => {
          const delDia = (clases.data ?? []).filter((c) => c.classroomId === s.classroomId && c.weekday === dia);
          const ahora = delDia.find((c) => enCurso(c));
          return (
            <Card key={s.classroomId}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-gray-900">{s.name}</h3>
                    <p className="text-sm text-gray-500">Capacidad: {s.capacity} personas</p>
                  </div>
                  {ahora ? <Badge>En clase ahora</Badge> : <Badge variant="outline">Libre ahora</Badge>}
                </div>
                {delDia.length === 0 ? (
                  <p className="text-sm text-gray-500">Sin clases el {DIAS[dia - 1].toLowerCase()}.</p>
                ) : (
                  <ul className="space-y-2">
                    {delDia.map((c) => <FilaClase key={c.id} clase={c} />)}
                  </ul>
                )}
                <Link to={`${base}/aula/${encodeURIComponent(s.classroomId)}`} className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700">
                  Ver semana completa <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/** La semana de un salón: una columna por día. */
export function HorarioSalon() {
  const { aulaId = "" } = useParams();
  const { data, loading, error, reload } = useApi(() => api.salon(aulaId), `horario-${aulaId}`);
  const bloque = data?.buildingId;

  return (
    <div className="space-y-6">
      <Migas
        items={[
          migaCampus,
          ...(data
            ? [
                { label: `Bloque ${bloque}`, to: `${base}/bloque/${encodeURIComponent(bloque!)}` },
                { label: `Piso ${data.floor}`, to: `${base}/bloque/${encodeURIComponent(bloque!)}/piso/${data.floor}` }
              ]
            : []),
          { label: aulaId }
        ]}
      />
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Horario · {data?.name ?? aulaId}</h2>
        {data && <p className="text-gray-500 mt-1">Capacidad: {data.capacity} personas · {data.schedules.length} clases por semana</p>}
      </div>
      <Estado loading={loading} error={error} onRetry={reload} />
      {data && data.schedules.length === 0 && <p className="text-gray-500">Este salón no tiene horario cargado.</p>}
      {data && data.schedules.length > 0 && (
        <div className="grid gap-4 md:grid-cols-5">
          {DIAS.map((nombre, i) => {
            const delDia = data.schedules.filter((c) => c.weekday === i + 1);
            return (
              <section key={nombre} aria-label={nombre} className="space-y-2">
                <h3 className={cn("font-semibold", i + 1 === new Date().getDay() ? "text-blue-600" : "text-gray-900")}>{nombre}</h3>
                {delDia.length === 0 ? (
                  <p className="text-sm text-gray-400">Libre</p>
                ) : (
                  <ul className="space-y-2">{delDia.map((c) => <FilaClase key={c.id} clase={c} />)}</ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FilaClase({ clase: c }: { clase: Clase }) {
  const ahora = enCurso(c);
  return (
    <li className={cn("rounded-md border p-3 text-sm", ahora ? "border-green-500 bg-green-50" : "bg-white")}>
      <p className="flex items-center gap-1 font-medium text-gray-900">
        <Clock className="h-3.5 w-3.5 text-gray-500" aria-hidden /> {c.startsAt}–{c.endsAt}
        {ahora && <span className="ml-auto text-xs font-semibold text-green-700">Ahora</span>}
      </p>
      <p className="mt-1 text-gray-900">{c.courseName}</p>
      <p className="mt-1 flex items-center gap-1 text-gray-500"><User className="h-3.5 w-3.5" aria-hidden /> {c.professor}</p>
      <p className="flex items-center gap-1 text-gray-500"><Users className="h-3.5 w-3.5" aria-hidden /> {c.expectedStudents} estudiantes esperados</p>
    </li>
  );
}
