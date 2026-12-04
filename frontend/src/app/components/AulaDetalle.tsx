import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, CalendarDays, GraduationCap, HelpCircle, Shield, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { EnVivo, Estado, Migas } from "./Migas";
import { api, colorOcupacion, useApi, type Clase, type Lectura, type Salon } from "../services/api";
import { useBloqueEnVivo } from "../services/realtime";
import { cn } from "./ui/utils";

// Colores por rol, validados para daltonismo (azul, verde azulado, violeta, ámbar). Siempre con leyenda y número.
const ROLES = [
  { key: "students", label: "Estudiantes", color: "#2563eb" },
  { key: "cleaning", label: "Aseo", color: "#0d9488" },
  { key: "security", label: "Vigilancia", color: "#7c3aed" },
  { key: "undetermined", label: "Sin determinar", color: "#d97706" }
] as const;

const FRANJAS = ["06:00", "07:30", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "19:30"];
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** Fecha de hoy en Medellín ("2026-12-01"), aunque el navegador esté en otra zona. */
const hoyColombia = (ahora = new Date()) => new Date(ahora.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);

/** Franja de la lectura; las viejas (sin franja) se ubican por su hora en Colombia. */
const franjaDe = (l: Lectura) => l.slot ?? new Date(new Date(l.detectedAt).getTime() - 5 * 3_600_000).toISOString().slice(0, 16);

export function AulaDetalle() {
  const { aulaId = "" } = useParams();
  const salon = useApi(() => api.salon(aulaId), `salon-${aulaId}`);
  const lecturas = useApi(() => api.lecturas(aulaId), `lecturas-${aulaId}`);

  // Un conteo nuevo de este salón llega en vivo: reemplaza el último y recarga las gráficas.
  const [vivo, setVivo] = useState<Salon | null>(null);
  useEffect(() => setVivo(null), [aulaId]);
  const conectado = useBloqueEnVivo(salon.data?.buildingId ?? "", (s) => {
    if (s.classroomId !== aulaId) return;
    setVivo(s);
    lecturas.reload();
  });

  const s = salon.data ? { ...salon.data, ...(vivo ?? {}) } : null;
  const c = colorOcupacion(s?.occupancyPct ?? null);

  return (
    <div className="space-y-6">
      <Migas
        items={[
          { label: "Campus", to: "/" },
          ...(s
            ? [
                { label: `Bloque ${s.buildingId}`, to: `/bloque/${encodeURIComponent(s.buildingId)}` },
                { label: `Piso ${s.floor}`, to: `/bloque/${encodeURIComponent(s.buildingId)}/piso/${s.floor}` }
              ]
            : []),
          { label: aulaId }
        ]}
      />
      <Estado loading={salon.loading && !s} error={salon.error} onRetry={salon.reload} />

      {s && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className={cn("w-4 h-4 rounded-full", c.bg)} />
                <h2 className="text-2xl font-bold text-gray-900">{s.name}</h2>
                <Badge variant="outline">{c.label}</Badge>
              </div>
              <p className="text-gray-500">
                Bloque {s.buildingId} · Piso {s.floor} · Capacidad: {s.capacity} personas
              </p>
            </div>
            <EnVivo conectado={conectado} />
          </div>

          {s.alerts.length > 0 && (
            <Card className="border-red-200 bg-red-50" role="alert">
              <CardContent className="p-4 space-y-2">
                {s.alerts.map((a) => (
                  <p key={a.id} className="flex items-start gap-2 text-sm text-red-800">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>
                      {a.message} <span className="text-red-600">({new Date(a.createdAt).toLocaleString("es-CO")})</span>
                    </span>
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          <UltimoConteo salon={s} />

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Hoy, por franja</CardTitle>
              </CardHeader>
              <CardContent>
                <Estado loading={lecturas.loading && !lecturas.data} error={lecturas.error} onRetry={lecturas.reload} />
                {lecturas.data && <GraficaDia lecturas={lecturas.data} />}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Últimos 7 días</CardTitle>
              </CardHeader>
              <CardContent>
                {lecturas.data && <GraficaSemana lecturas={lecturas.data} capacidad={s.capacity} />}
              </CardContent>
            </Card>
          </div>

          <HorarioDeHoy clases={s.schedules} aulaId={aulaId} />
        </>
      )}
    </div>
  );
}

function UltimoConteo({ salon: s }: { salon: Salon }) {
  const iconos: Record<(typeof ROLES)[number]["key"], ReactNode> = {
    students: <GraduationCap className="w-5 h-5" />,
    cleaning: <Sparkles className="w-5 h-5" />,
    security: <Shield className="w-5 h-5" />,
    undetermined: <HelpCircle className="w-5 h-5" />
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>Último conteo</CardTitle>
      </CardHeader>
      <CardContent>
        {s.total === null ? (
          <p className="text-gray-500">Sin datos: este salón aún no ha enviado ninguna foto.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {ROLES.map((r) => (
                <div key={r.key} className="flex items-center gap-3">
                  <div className="p-3 rounded-lg text-white" style={{ background: r.color }}>{iconos[r.key]}</div>
                  <div>
                    <p className="text-sm text-gray-500">{r.label}</p>
                    <p className="text-2xl font-bold text-gray-900">{s[r.key] ?? 0}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-gray-200 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600">
              <span>
                Total: <strong className="text-gray-900">{s.total} personas</strong>
                {s.occupancyPct !== null && ` · ${s.occupancyPct}% de la capacidad`}
              </span>
              <span>Foto: {s.detectedAt ? new Date(s.detectedAt).toLocaleString("es-CO") : "—"}</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function GraficaDia({ lecturas }: { lecturas: Lectura[] }) {
  const hoy = hoyColombia();
  const datos = useMemo(() => {
    const porFranja = new Map(lecturas.filter((l) => franjaDe(l).startsWith(hoy)).map((l) => [franjaDe(l).slice(11, 16), l]));
    return FRANJAS.map((hora) => {
      const l = porFranja.get(hora);
      return { hora, students: l?.students, cleaning: l?.cleaning, security: l?.security, undetermined: l?.undetermined, total: l?.peopleCount };
    });
  }, [lecturas, hoy]);

  if (datos.every((d) => d.total === undefined))
    return <p className="text-gray-500 py-8 text-center">Hoy no hay fotos todavía. La primera se toma hacia las 6:30.</p>;

  return (
    <>
      <div className="h-64" role="img" aria-label="Personas por rol en cada franja de hoy">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="hora" tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={{ stroke: "#d1d5db" }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: "#f3f4f6" }} formatter={(v, nombre) => [v ?? "Sin datos", nombre]} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {ROLES.map((r, i) => (
              <Bar
                key={r.key}
                dataKey={r.key}
                name={r.label}
                stackId="roles"
                fill={r.color}
                stroke="#fff"
                strokeWidth={2}
                radius={i === ROLES.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={28}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-gray-600">Ver como tabla</summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-gray-500">
            <tr><th>Franja</th>{ROLES.map((r) => <th key={r.key}>{r.label}</th>)}<th>Total</th></tr>
          </thead>
          <tbody>
            {datos.map((d) => (
              <tr key={d.hora} className="border-t border-gray-100">
                <td>{d.hora}</td>
                {ROLES.map((r) => <td key={r.key}>{d[r.key] ?? "—"}</td>)}
                <td>{d.total ?? "Sin datos"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

function GraficaSemana({ lecturas, capacidad }: { lecturas: Lectura[]; capacidad: number }) {
  const datos = useMemo(() => {
    const hoy = new Date(`${hoyColombia()}T00:00:00Z`);
    return Array.from({ length: 7 }, (_, i) => {
      const dia = new Date(hoy.getTime() - (6 - i) * 86_400_000);
      const fecha = dia.toISOString().slice(0, 10);
      const delDia = lecturas.filter((l) => franjaDe(l).startsWith(fecha));
      const promedio = delDia.length ? delDia.reduce((s, l) => s + l.peopleCount, 0) / delDia.length : null;
      return {
        dia: `${DIAS[dia.getUTCDay()]} ${dia.getUTCDate()}`,
        pct: promedio === null || capacidad <= 0 ? null : Math.round((1000 * promedio) / capacidad) / 10,
        fotos: delDia.length
      };
    });
  }, [lecturas, capacidad]);

  if (datos.every((d) => d.pct === null)) return <p className="text-gray-500 py-8 text-center">Sin fotos en los últimos 7 días.</p>;

  return (
    <div className="h-64" role="img" aria-label="Ocupación promedio por día, últimos 7 días">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="dia" tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={{ stroke: "#d1d5db" }} />
          <YAxis unit="%" tick={{ fontSize: 12, fill: "#6b7280" }} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "#f3f4f6" }}
            formatter={(v, _n, item) => [v === null || v === undefined ? "Sin datos" : `${v}% (${item.payload.fotos} fotos)`, "Ocupación promedio"]}
          />
          <Bar dataKey="pct" name="Ocupación promedio" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function HorarioDeHoy({ clases, aulaId }: { clases: Clase[]; aulaId: string }) {
  const dia = new Date(`${hoyColombia()}T00:00:00Z`).getUTCDay();
  const deHoy = clases.filter((c) => c.weekday === dia);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Horario de hoy</CardTitle>
        <Link to={`/horarios/aula/${encodeURIComponent(aulaId)}`} className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium">
          <CalendarDays className="w-4 h-4" /> Semana completa
        </Link>
      </CardHeader>
      <CardContent>
        {deHoy.length === 0 ? (
          <p className="text-gray-500">{dia === 0 || dia === 6 ? "Fin de semana: no se toman fotos." : "Sin clases hoy en este salón."}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {deHoy.map((c) => (
              <li key={c.id} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-medium text-gray-900">{c.startsAt}–{c.endsAt} · {c.courseName}</span>
                <span className="text-gray-500">{c.professor} · {c.expectedStudents} estudiantes esperados</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
