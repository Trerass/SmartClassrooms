# Frontend

Dashboard web de EAFIT Smart Campus construido con React, Vite, TypeScript, Tailwind, Radix UI, Recharts, Zustand y Socket.IO client.

La interfaz esta basada en el borrador visual original del dashboard y contiene vistas para:

- Campus (`/`): los bloques coloreados por ocupacion y buscador por id de salon.
- Bloque (`/bloque/:id`): sus pisos con ocupacion y alertas abiertas, en vivo.
- Piso (`/bloque/:id/piso/:n`): una tarjeta por salon con los roles, en vivo.
- Detalle de aula (`/aula/:id`).
- Alertas, Horarios y Reportes.
- Panel **Asistente** (boton abajo a la derecha): chat con el agente.

Campus, Bloque, Piso y el Asistente usan la API real. Detalle de aula, Alertas, Horarios y Reportes todavia usan `mockData.ts`.

## Configuracion

Copia variables de entorno:

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

Variables:

```env
VITE_API_URL=http://localhost:4000
VITE_SOCKET_URL=http://localhost:4000
```

## Ejecutar

Desde la raiz del proyecto:

```bash
pnpm --filter frontend dev
```

O desde esta carpeta:

```bash
pnpm dev
```

URL local:

```text
http://localhost:5173
```

## Compilar

```bash
pnpm --filter frontend build
```

La salida queda en:

```text
frontend/dist
```

## Archivos importantes

- `src/app/routes.tsx`: rutas de la aplicacion.
- `src/app/services/api.ts`: cliente de la API (tipos, `useApi` con reintento y el color de ocupacion).
- `src/app/services/realtime.ts`: Socket.IO; `useBloqueEnVivo` se une a la sala del bloque que se esta viendo.
- `src/app/components/Campus.tsx`, `Bloque.tsx`, `Piso.tsx`: navegacion del campus.
- `src/app/components/AulaCard.tsx`: tarjeta de salon con roles y % de ocupacion.
- `src/app/components/Migas.tsx`: migas de pan, estado de carga/error con Reintentar e indicador "En vivo".
- `src/app/components/Asistente.tsx`: panel de chat con el agente.
- `src/app/components/ErrorPagina.tsx`: pagina no encontrada y error inesperado.
- `src/app/components/AulaDetalle.tsx`, `Alertas.tsx`, `Horarios.tsx`, `Reportes.tsx`: vistas que aun usan `src/app/utils/mockData.ts`.

## Integracion con backend

Las rutas que usa, sus respuestas y el aviso `occupancy:updated` de Socket.IO estan en `docs/api.md`. Un salon sin foto llega con `total` y `occupancyPct` en `null` y se muestra como "Sin datos", distinto de un salon vacio (0 %).
