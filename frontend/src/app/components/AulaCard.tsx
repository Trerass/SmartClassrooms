import { Link } from "react-router";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Wifi, Bluetooth, Activity, Users, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Aula } from "../utils/mockData";
import { cn } from "./ui/utils";

interface AulaCardProps {
  aula: Aula;
}

export function AulaCard({ aula }: AulaCardProps) {
  const { estadoActual, ultimaLectura, capacidad } = aula;

  const estadoConfig = {
    OCUPADA: { color: "bg-green-500", text: "Ocupada", badge: "default" as const },
    VACIA: { color: "bg-gray-400", text: "Vacia", badge: "secondary" as const },
    PARCIAL: { color: "bg-yellow-500", text: "Parcial", badge: "outline" as const },
    SIN_DATOS: { color: "bg-slate-300", text: "Sin datos", badge: "outline" as const },
  };

  const config = estadoConfig[estadoActual];
  const porcentajeOcupacion = ultimaLectura
    ? ((ultimaLectura.totalDispositivos / capacidad) * 100).toFixed(0)
    : null;

  const horaUltimaLectura = ultimaLectura
    ? new Date(ultimaLectura.timestamp).toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit'
      })
    : null;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className={cn("w-3 h-3 rounded-full", config.color)} />
              <h3 className="font-semibold text-lg text-gray-900">{aula.nombre}</h3>
            </div>
            <p className="text-sm text-gray-500">
              Piso {aula.piso} - Capacidad: {capacidad} personas
            </p>
          </div>

          <Badge variant={config.badge}>{config.text}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <Metric icon={<Wifi className="w-4 h-4 text-blue-600" />} label="WiFi" value={ultimaLectura?.wifi} tone="bg-blue-100" />
          <Metric icon={<Bluetooth className="w-4 h-4 text-indigo-600" />} label="BLE" value={ultimaLectura?.ble} tone="bg-indigo-100" />
          <Metric icon={<Activity className="w-4 h-4 text-purple-600" />} label="Movimiento" value={ultimaLectura ? (ultimaLectura.movimiento ? "Si" : "No") : undefined} tone="bg-purple-100" />
          <Metric icon={<Users className="w-4 h-4 text-green-600" />} label="Total" value={ultimaLectura?.totalDispositivos} tone="bg-green-100" />
        </div>

        <div className="mb-3">
          <div className="flex justify-between text-xs text-gray-600 mb-1">
            <span>Ocupacion estimada</span>
            <span className="font-semibold">{porcentajeOcupacion ? `${porcentajeOcupacion}%` : "Sin datos"}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={cn(
                "h-2 rounded-full transition-all",
                porcentajeOcupacion && parseInt(porcentajeOcupacion) > 90 ? "bg-red-500" :
                porcentajeOcupacion && parseInt(porcentajeOcupacion) > 50 ? "bg-green-500" : "bg-gray-400"
              )}
              style={{ width: porcentajeOcupacion ? `${Math.min(parseInt(porcentajeOcupacion), 100)}%` : "0%" }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <p className="text-xs text-gray-500">
            Ultima lectura: {horaUltimaLectura ?? "pendiente"}
          </p>

          <Link
            to={`/aula/${aula.id}`}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            Ver detalles
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function Metric({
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
    <div className="flex items-center gap-2">
      <div className={cn("p-2 rounded-lg", tone)}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="font-semibold text-gray-900">{value ?? "Sin datos"}</p>
      </div>
    </div>
  );
}
