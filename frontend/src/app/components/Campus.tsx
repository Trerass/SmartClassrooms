import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Search } from "lucide-react";
import { Input } from "./ui/input";
import { Estado } from "./Migas";
import { api, colorOcupacion, useApi } from "../services/api";
import { cn } from "./ui/utils";

export function Campus() {
  const { data, loading, error, reload } = useApi(api.bloques, "campus");
  const [buscar, setBuscar] = useState("");
  const navigate = useNavigate();

  const irASalon = (e: FormEvent) => {
    e.preventDefault();
    if (buscar.trim()) navigate(`/aula/${encodeURIComponent(buscar.trim())}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Campus</h2>
          <p className="text-gray-500 mt-1">Ocupación actual por bloque. Elige un bloque para ver sus pisos.</p>
        </div>
        <form onSubmit={irASalon} className="flex items-center gap-2" role="search">
          <label htmlFor="buscar-salon" className="sr-only">Buscar salón por id</label>
          <Search className="w-4 h-4 text-gray-400" aria-hidden />
          <Input
            id="buscar-salon"
            placeholder="Id del salón, ej. 38-101"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            className="w-56"
          />
        </form>
      </div>

      <Estado loading={loading} error={error} onRetry={reload} />
      {data && data.length === 0 && <p className="text-gray-500">No hay bloques registrados.</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {data?.map((b) => {
          const c = colorOcupacion(b.occupancyPct);
          return (
            <Link
              key={b.id}
              to={`/bloque/${encodeURIComponent(b.id)}`}
              className={cn("rounded-lg p-3 shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-600", c.bg, c.text)}
              aria-label={`${b.name}: ${b.occupancyPct === null ? "sin datos" : `${b.occupancyPct}% de ocupación`}`}
            >
              <p className="text-lg font-bold">{b.id}</p>
              <p className="text-sm">{b.occupancyPct === null ? "Sin datos" : `${b.occupancyPct}%`}</p>
              <p className="text-xs opacity-80">{b.withData}/{b.classrooms} con datos</p>
            </Link>
          );
        })}
      </div>

      <Leyenda />
    </div>
  );
}

function Leyenda() {
  const muestras = [null, 0, 30, 70, 95].map((p) => colorOcupacion(p));
  return (
    <ul className="flex flex-wrap gap-4 text-sm text-gray-600">
      {muestras.map((m) => (
        <li key={m.label} className="flex items-center gap-2">
          <span className={cn("h-3 w-3 rounded-full", m.bg)} /> {m.label}
        </li>
      ))}
      <li className="text-gray-400">Parcial ≤ 50 %, Ocupado ≤ 90 %, Lleno &gt; 90 %</li>
    </ul>
  );
}
