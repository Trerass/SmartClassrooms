import { useParams, Link } from "react-router";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  ArrowLeft, Wifi, Bluetooth, Activity, Users,
  TrendingUp, Clock, Download, Radio
} from "lucide-react";
import { aulas, calcularEstadisticas, generarDatosHistoricos } from "../utils/mockData";
import type { ReactNode } from "react";

export function AulaDetalle() {
  const { aulaId } = useParams();
  const aula = aulas.find(a => a.id === aulaId);

  if (!aula) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Aula no encontrada</p>
        <Link to="/">
          <Button className="mt-4">Volver al Dashboard</Button>
        </Link>
      </div>
    );
  }

  const datosHistoricos = generarDatosHistoricos(aula.id);
  const estadisticas = calcularEstadisticas(datosHistoricos);
  const hayLecturas = Boolean(aula.ultimaLectura);

  const estadoConfig = {
    OCUPADA: { color: "bg-green-500", text: "Ocupada", badge: "default" as const },
    VACIA: { color: "bg-gray-400", text: "Vacia", badge: "secondary" as const },
    PARCIAL: { color: "bg-yellow-500", text: "Parcial", badge: "outline" as const },
    SIN_DATOS: { color: "bg-slate-300", text: "Sin datos", badge: "outline" as const },
  };

  const config = estadoConfig[aula.estadoActual];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Volver
            </Button>
          </Link>

          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className={`w-4 h-4 rounded-full ${config.color}`} />
              <h2 className="text-2xl font-bold text-gray-900">{aula.nombre}</h2>
              <Badge variant={config.badge}>{config.text}</Badge>
            </div>
            <p className="text-gray-500">
              Edificio {aula.edificio} - Piso {aula.piso} - Capacidad: {aula.capacidad} personas
            </p>
          </div>
        </div>

        <Button variant="outline" disabled={!hayLecturas}>
          <Download className="w-4 h-4 mr-2" />
          Exportar Datos
        </Button>
      </div>

      {!hayLecturas && (
        <Card className="border-slate-200 bg-slate-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Radio className="w-5 h-5 text-slate-600" />
              <div>
                <p className="font-semibold text-slate-900">Esta aula aun no tiene lecturas</p>
                <p className="text-sm text-slate-600">
                  Los indicadores apareceran cuando la camara o sensor del aula envie datos al backend.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<TrendingUp className="w-4 h-4" />} title="Tasa de Ocupacion" value={estadisticas.tasaOcupacion} hint="Ultimas 24 horas" tone="text-blue-600" />
        <StatCard icon={<Users className="w-4 h-4" />} title="Promedio Personas" value={estadisticas.promedioDispositivos} hint="Por lectura" tone="text-green-600" />
        <StatCard icon={<Clock className="w-4 h-4" />} title="Horas Ocupada" value={estadisticas.horasOcupadas === 'Sin datos' ? 'Sin datos' : `${estadisticas.horasOcupadas}h`} hint="De 24 horas" tone="text-purple-600" />
        <StatCard icon={<Activity className="w-4 h-4" />} title="Lecturas Totales" value={estadisticas.totalLecturas} hint="Cada 15 minutos" tone="text-orange-600" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estado Actual</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <CurrentMetric icon={<Wifi className="w-6 h-6 text-blue-600" />} label="Dispositivos WiFi" value={aula.ultimaLectura?.wifi} tone="bg-blue-100" />
            <CurrentMetric icon={<Bluetooth className="w-6 h-6 text-indigo-600" />} label="Dispositivos BLE" value={aula.ultimaLectura?.ble} tone="bg-indigo-100" />
            <CurrentMetric icon={<Activity className="w-6 h-6 text-purple-600" />} label="Movimiento" value={aula.ultimaLectura ? (aula.ultimaLectura.movimiento ? "Si" : "No") : undefined} tone="bg-purple-100" />
            <CurrentMetric icon={<Users className="w-6 h-6 text-green-600" />} label="Total Detectado" value={aula.ultimaLectura?.totalDispositivos} tone="bg-green-100" />
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              Ultima actualizacion: {aula.ultimaLectura ? new Date(aula.ultimaLectura.timestamp).toLocaleString('es-CO') : 'pendiente'}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historico de ocupacion</CardTitle>
        </CardHeader>
        <CardContent className="p-12 text-center">
          <Activity className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <p className="font-medium text-gray-900">Sin datos historicos</p>
          <p className="text-sm text-gray-500 mt-1">
            Las graficas se habilitaran cuando existan lecturas reales de esta aula.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon,
  title,
  value,
  hint,
  tone
}: {
  icon: ReactNode;
  title: string;
  value: string;
  hint: string;
  tone: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-gray-500 flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className={`text-3xl font-bold ${tone}`}>{value}</p>
        <p className="text-xs text-gray-500 mt-1">{hint}</p>
      </CardContent>
    </Card>
  );
}

function CurrentMetric({
  icon,
  label,
  value,
  tone
}: {
  icon: ReactNode;
  label: string;
  value: number | string | undefined;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={`${tone} p-3 rounded-lg`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value ?? "Sin datos"}</p>
      </div>
    </div>
  );
}
