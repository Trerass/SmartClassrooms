# Backend

API central de EAFIT Smart Campus. Recibe telemetria por MQTT, guarda lecturas en PostgreSQL con Prisma, expone endpoints REST y emite eventos en tiempo real por Socket.IO.

## Responsabilidades

- Consumir detecciones desde MQTT.
- Persistir ocupacion, aulas, dispositivos, horarios y alertas.
- Exponer API REST para dashboard y reportes.
- Emitir eventos `Socket.IO` cuando llega una nueva lectura.
- Ejecutar tareas programadas para alertas de mantenimiento.

## Configuracion

Copia variables:

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

Variables principales (`AGENTE_URL` es la API del agente; por defecto `http://localhost:8001`):

```env
PORT=4000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smart_campus?schema=public"
MQTT_URL="mqtt://localhost:1883"
MQTT_TOPIC_DETECTIONS="campus/eafit/aulas/+/detections"
MQTT_TOPIC_HEALTH="campus/eafit/aulas/+/health"
FRONTEND_ORIGIN="http://localhost:5173"
AGENTE_URL="http://localhost:8001"
```

## Infraestructura requerida

Desde la raiz del proyecto:

```bash
docker compose up -d
```

Esto levanta:

- PostgreSQL en `localhost:5432`.
- Mosquitto en `localhost:1883`.

## Base de datos

Genera Prisma Client:

```bash
pnpm --filter backend prisma:generate
```

Aplica las migraciones:

```bash
pnpm --filter backend exec prisma migrate deploy
```

Carga aulas iniciales:

```bash
pnpm --filter backend prisma:seed
```

## Ejecutar

Desde la raiz:

```bash
pnpm --filter backend dev
```

Health check:

```text
http://localhost:4000/health
```

## Compilar

```bash
pnpm --filter backend build
```

Ejecutar version compilada:

```bash
pnpm --filter backend start
```

## Endpoints REST

```text
GET   /health
GET   /api/buildings
GET   /api/buildings/:id
GET   /api/classrooms?building=&floor=
GET   /api/classrooms/:id
GET   /api/classrooms/:id/readings
GET   /api/schedules?building=&floor=
GET   /api/alerts
PATCH /api/alerts/:id/resolve
POST  /api/preguntar
```

Formas de respuesta, errores y Socket.IO: `docs/api.md`.

## Pruebas

```bash
pnpm --filter backend test
```

- `test/occupancy.test.ts`: reglas de ocupacion y las 4 situaciones (clase/sin clase x gente/vacio). No usa base de datos.
- `test/repositories.test.ts` y `test/routes.test.ts`: contra la base local (PostgreSQL arriba, migraciones y seed del bloque 38).

## MQTT

Topico de detecciones:

```text
campus/eafit/aulas/{aulaId}/detections
```

Payload esperado:

```json
{
  "aulaId": "38-101",
  "peopleCount": 24,
  "confidence": 0.87,
  "occupied": true,
  "source": "yolo",
  "frameId": "optional-frame-id",
  "timestamp": "2026-05-23T22:30:00.000Z"
}
```

Cuando llega una deteccion valida, el backend:

1. Guarda la lectura en PostgreSQL. Este mensaje no trae roles, así que las personas quedan como `undetermined` (rol desconocido), no como 0 estudiantes.
2. Emite `occupancy:updated` por Socket.IO solo a la sala del bloque del salon.

## Archivos importantes

Capas: las rutas, MQTT y los jobs llaman a las reglas (`services/`) y a los datos (`repositories/`). Prisma solo se usa en `repositories/`.

- `src/server.ts`: arranque de Socket.IO, MQTT y cron jobs.
- `src/app.ts`: Express y rutas (separado para probarlas sin MQTT).
- `src/realtime.ts`: salas de Socket.IO por bloque y `notifyReading`.
- `src/mqtt/client.ts`: suscripcion MQTT y persistencia de detecciones.
- `src/routes/buildings.ts`: bloques y resumen por piso.
- `src/routes/classrooms.ts`: salones, detalle y lecturas.
- `src/routes/alerts.ts`: endpoints de alertas.
- `src/routes/agente.ts`: `POST /api/preguntar`, reenvia al agente.
- `src/services/occupancy.ts`: % de ocupacion, resumenes y clasificacion de la franja.
- `src/repositories/`: consultas a PostgreSQL (ultima lectura por salon, alertas, bloques).
- `src/jobs/alerts.ts`: tarea programada para detectar dispositivos sin lecturas.
- `prisma/schema.prisma`: modelo de datos.
- `prisma/seed.ts`: datos iniciales.
