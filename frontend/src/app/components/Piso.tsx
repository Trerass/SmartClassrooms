import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { AulaCard } from "./AulaCard";
import { EnVivo, Estado, Migas } from "./Migas";
import { api, useApi, type Salon } from "../services/api";
import { useBloqueEnVivo } from "../services/realtime";

export function Piso() {
  const { bloqueId = "", piso = "" } = useParams();
  const { data, loading, error, reload } = useApi(() => api.salones(bloqueId, Number(piso)), `${bloqueId}/${piso}`);
  // Lo que llega en vivo reemplaza la tarjeta del salón, sin volver a pedir el piso.
  const [vivos, setVivos] = useState<Record<string, Salon>>({});
  useEffect(() => {
    setVivos({});
  }, [bloqueId, piso]);
  const conectado = useBloqueEnVivo(bloqueId, (s) => {
    if (String(s.floor) === piso) setVivos((v) => ({ ...v, [s.classroomId]: s }));
  });

  return (
    <div className="space-y-6">
      <Migas
        items={[
          { label: "Campus", to: "/" },
          { label: `Bloque ${bloqueId}`, to: `/bloque/${encodeURIComponent(bloqueId)}` },
          { label: `Piso ${piso}` }
        ]}
      />
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-gray-900">Bloque {bloqueId} · Piso {piso}</h2>
        <EnVivo conectado={conectado} />
      </div>
      <Estado loading={loading} error={error} onRetry={reload} />
      {data && data.length === 0 && <p className="text-gray-500">No hay salones en este piso.</p>}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {data?.map((s) => <AulaCard key={s.classroomId} salon={vivos[s.classroomId] ?? s} />)}
      </div>
    </div>
  );
}
