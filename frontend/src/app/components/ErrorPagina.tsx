import { Link, isRouteErrorResponse, useRouteError } from "react-router";

/** Ruta que no existe: se muestra dentro del diseño, con el menú. */
export function NoEncontrada() {
  return (
    <div className="space-y-3 py-12 text-center">
      <h2 className="text-2xl font-bold text-gray-900">Página no encontrada</h2>
      <p className="text-gray-500">La dirección no corresponde a ningún bloque, piso o salón.</p>
      <Link to="/" className="inline-block font-medium text-blue-600 hover:text-blue-700">Volver al campus</Link>
    </div>
  );
}

/** Error inesperado al mostrar una vista: en lugar de la pantalla técnica de React Router. */
export function ErrorPagina() {
  const error = useRouteError();
  console.error(error);
  const detalle = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : null;
  return (
    <div className="mx-auto max-w-lg space-y-3 px-4 py-16 text-center" role="alert">
      <h1 className="text-2xl font-bold text-gray-900">Algo salió mal</h1>
      <p className="text-gray-500">La página tuvo un error inesperado. Puedes recargarla o volver al campus.</p>
      {detalle && <p className="text-sm text-gray-400">{detalle}</p>}
      <div className="flex justify-center gap-4">
        <button onClick={() => window.location.reload()} className="font-medium text-blue-600 hover:text-blue-700">Recargar</button>
        <a href="/" className="font-medium text-blue-600 hover:text-blue-700">Volver al campus</a>
      </div>
    </div>
  );
}
