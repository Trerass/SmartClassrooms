import { Link } from "react-router";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { GraduationCap, Sparkles, Shield, HelpCircle, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { colorOcupacion, type Salon } from "../services/api";
import { cn } from "./ui/utils";

export function AulaCard({ salon }: { salon: Salon }) {
  const c = colorOcupacion(salon.occupancyPct);
  const hora = salon.detectedAt
    ? new Date(salon.detectedAt).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className={cn("w-3 h-3 rounded-full", c.bg)} />
              <h3 className="font-semibold text-lg text-gray-900">{salon.name}</h3>
            </div>
            <p className="text-sm text-gray-500">
              {salon.classroomId} · Capacidad: {salon.capacity} personas
            </p>
          </div>
          <Badge variant="outline">{c.label}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <Metric icon={<GraduationCap className="w-4 h-4 text-blue-600" />} label="Estudiantes" value={salon.students} tone="bg-blue-100" />
          <Metric icon={<Sparkles className="w-4 h-4 text-teal-600" />} label="Aseo" value={salon.cleaning} tone="bg-teal-100" />
          <Metric icon={<Shield className="w-4 h-4 text-indigo-600" />} label="Vigilancia" value={salon.security} tone="bg-indigo-100" />
          <Metric icon={<HelpCircle className="w-4 h-4 text-gray-600" />} label="Sin determinar" value={salon.undetermined} tone="bg-gray-100" />
        </div>

        <div className="mb-3">
          <div className="flex justify-between text-xs text-gray-600 mb-1">
            <span>Ocupación · {salon.total ?? "–"} personas</span>
            <span className="font-semibold">{salon.occupancyPct === null ? "Sin datos" : `${salon.occupancyPct}%`}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className={cn("h-2 rounded-full transition-all", c.bg)} style={{ width: `${Math.min(salon.occupancyPct ?? 0, 100)}%` }} />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <p className="text-xs text-gray-500">Última foto: {hora ?? "sin datos"}</p>
          <Link
            to={`/aula/${encodeURIComponent(salon.classroomId)}`}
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

function Metric({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number | null; tone: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={cn("p-2 rounded-lg", tone)}>{icon}</div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="font-semibold text-gray-900">{value ?? "–"}</p>
      </div>
    </div>
  );
}
