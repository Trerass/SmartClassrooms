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

Variables principales:

```env
PORT=4000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/smart_campus?schema=public"
MQTT_URL="mqtt://localhost:1883"
MQTT_TOPIC_DETECTIONS="campus/eafit/aulas/+/detections"
MQTT_TOPIC_HEALTH="campus/eafit/aulas/+/health"
FRONTEND_ORIGIN="http://localhost:5173"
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

Ejecuta migraciones:

```bash
pnpm --filter backend prisma:migrate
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
GET /health
GET /api/classrooms
GET /api/classrooms/:id/readings
GET /api/alerts
PATCH /api/alerts/:id/resolve
```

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

1. Guarda la lectura en PostgreSQL.
2. Emite `occupancy:updated` por Socket.IO.

## Archivos importantes

- `src/server.ts`: arranque de Express, Socket.IO, MQTT y cron jobs.
- `src/mqtt/client.ts`: suscripcion MQTT y persistencia de detecciones.
- `src/routes/classrooms.ts`: endpoints de aulas y lecturas.
- `src/routes/alerts.ts`: endpoints de alertas.
- `src/jobs/alerts.ts`: tarea programada para detectar dispositivos sin lecturas.
- `prisma/schema.prisma`: modelo de datos.
- `prisma/seed.ts`: datos iniciales.
