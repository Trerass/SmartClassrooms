import { useParams } from "react-router";
import { AulaCard } from "./AulaCard";
import { Estado, Migas } from "./Migas";
import { api, useApi } from "../services/api";

export function Piso() {
  const { bloqueId = "", piso = "" } = useParams();
  const { data, loading, error } = useApi(() => api.salones(bloqueId, Number(piso)), `${bloqueId}/${piso}`);

  return (
    <div className="space-y-6">
      <Migas
        items={[
          { label: "Campus", to: "/" },
          { label: `Bloque ${bloqueId}`, to: `/bloque/${encodeURIComponent(bloqueId)}` },
          { label: `Piso ${piso}` }
        ]}
      />
      <h2 className="text-2xl font-bold text-gray-900">Bloque {bloqueId} · Piso {piso}</h2>
      <Estado loading={loading} error={error} />
      {data && data.length === 0 && <p className="text-gray-500">No hay salones en este piso.</p>}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {data?.map((s) => <AulaCard key={s.classroomId} salon={s} />)}
      </div>
    </div>
  );
}
