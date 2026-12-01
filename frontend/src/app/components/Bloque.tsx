import { useState } from "react";
import { Link, useParams } from "react-router";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Card, CardContent } from "./ui/card";
import { EnVivo, Estado, Migas } from "./Migas";
import { useBloqueEnVivo } from "../services/realtime";
import { api, colorOcupacion, useApi } from "../services/api";
import { cn } from "./ui/utils";

export function Bloque() {
  const { bloqueId = "" } = useParams();
  // Cada aviso en vivo vuelve a pedir el resumen: los % por piso se calculan en el backend.
  const [version, setVersion] = useState(0);
  const conectado = useBloqueEnVivo(bloqueId, () => setVersion((v) => v + 1));
  const { data, error, reload } = useApi(() => api.bloque(bloqueId), `${bloqueId}#${version}`);
  const loading = !data && !error;

  return (
    <div className="space-y-6">
      <Migas items={[{ label: "Campus", to: "/" }, { label: data?.name ?? `Bloque ${bloqueId}` }]} />
      <Estado loading={loading} error={error} onRetry={reload} />
      {data && (
        <>
          <div>
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-2xl font-bold text-gray-900">{data.name}</h2>
              <EnVivo conectado={conectado} />
            </div>
            <p className="text-gray-500 mt-1">
              {data.classrooms} salones, {data.withData} con datos, {data.people} personas ·{" "}
              {data.occupancyPct === null ? "sin datos" : `${data.occupancyPct}% de ocupación`}
            </p>
          </div>
          {data.floorsSummary.length === 0 && <p className="text-gray-500">Este bloque no tiene salones registrados.</p>}
          <div className="space-y-3">
            {data.floorsSummary.map((p) => {
              const c = colorOcupacion(p.occupancyPct);
              return (
                <Link key={p.floor} to={`/bloque/${encodeURIComponent(bloqueId)}/piso/${p.floor}`} className="block">
                  <Card className="transition hover:shadow-md">
                    <CardContent className="flex items-center gap-4 p-4">
                      <div className={cn("flex h-12 w-12 items-center justify-center rounded-lg font-bold", c.bg, c.text)}>{p.floor}</div>
                      <div className="flex-1">
                        <p className="font-semibold text-gray-900">Piso {p.floor}</p>
                        <p className="text-sm text-gray-500">
                          {p.occupancyPct === null ? "Sin datos" : `${p.occupancyPct}%`} · {p.people} personas ·{" "}
                          {p.withData}/{p.classrooms} salones con datos
                        </p>
                      </div>
                      {p.openAlerts > 0 && (
                        <span className="flex items-center gap-1 text-sm text-orange-600">
                          <AlertTriangle className="h-4 w-4" aria-hidden /> {p.openAlerts} alerta{p.openAlerts > 1 ? "s" : ""}
                        </span>
                      )}
                      <ArrowRight className="h-4 w-4 text-gray-400" aria-hidden />
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
