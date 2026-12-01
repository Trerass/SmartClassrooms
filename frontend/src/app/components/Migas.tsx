import { Fragment } from "react";
import { Link } from "react-router";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator
} from "./ui/breadcrumb";

/** Campus → Bloque → Piso: el último elemento es la vista actual. */
export function Migas({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {items.map((it, i) => (
          <Fragment key={it.label}>
            {i > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {it.to ? (
                <BreadcrumbLink asChild>
                  <Link to={it.to}>{it.label}</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{it.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export function EnVivo({ conectado }: { conectado: boolean }) {
  return (
    <span className="flex items-center gap-2 text-sm text-gray-600" role="status">
      <span className={conectado ? "h-2 w-2 rounded-full bg-green-500 animate-pulse" : "h-2 w-2 rounded-full bg-gray-400"} />
      {conectado ? "En vivo" : "Sin conexión en vivo"}
    </span>
  );
}

export function Estado({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) return <p className="text-gray-500">Cargando…</p>;
  if (error) return <p className="text-red-600" role="alert">No se pudo cargar: {error}</p>;
  return null;
}
