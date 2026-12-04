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

Carga el campus: 40 bloques × 3 pisos × 5 salones = 600 salones (`38-101` = bloque 38, piso 1, salón 01), con capacidad y horario. Se puede repetir: no borra conteos ni alertas, solo reemplaza el horario.

```bash
pnpm --filter backend prisma:seed
```

### Horario

Mientras no haya horario real, el seed carga uno **de ejemplo** (clases de 1,5 h y de 3 h que empiezan en las franjas). Para cargar el **real**, prepare un CSV como `prisma/horario.ejemplo.csv`:

```text
salon,curso,profesor,dia,inicio,fin,estudiantes
38-101,Cálculo diferencial,Prof. Restrepo,lunes,07:30,09:00,35
```

- `dia`: `1`-`5` o `lunes`..`viernes`. Horas `HH:MM`. Acepta `,` o `;` (Excel en español) y comillas.
- Se valida todo antes de guardar: salón inexistente, día u hora inválidos, clase que termina antes de empezar y cruces en el mismo salón. Con un solo error no se carga nada.

Dos formas de cargarlo:

```bash
# 1. Reemplaza el horario solo de los salones que aparecen en el archivo
pnpm --filter backend horario:importar ruta/al/horario.csv
# 2. Guardarlo como prisma/horario.csv: desde ahí el seed lo usa en vez del de ejemplo
```

`prisma/horario.csv` está en `.gitignore` (trae nombres de profesores).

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
POST  /api/capturas            (multipart: foto JPEG ≤ 15 MB, aulaId, slot) → 202
GET   /api/alerts
PATCH /api/alerts/:id/resolve
POST  /api/preguntar
```

Formas de respuesta, errores y Socket.IO: `docs/api.md`.

## Pruebas

```bash
pnpm --filter backend test
```

- `test/scheduler.test.ts`: tercio + desfase, órdenes por minuto, vencimiento a los 15 min, alertas, horario y validación del CSV. No usa base de datos.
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

## Captura de fotos (una por salón y franja)

```text
Programador (cada minuto) ──MQTT campus/eafit/aulas/{id}/capturar {"slot"}──► cámara
cámara ──POST /api/capturas──► cola Redis "fotos" (202 inmediato) ──► workers de visión
worker ──UPSERT (salón, franja)──► PostgreSQL ;  worker ──MQTT .../{id}/conteo──► backend ──Socket.IO──► bloque
```

- **Franjas:** 10 al día, de lunes a viernes, cada 90 min desde las 6:00 (hora de Colombia). Foto en el minuto 30 de la franja más un **desfase fijo por salón de ±5 min** (`services/scheduler.ts`), para repartir las 600 fotos en 10 minutos.
- **`POST /api/capturas`:** valida aulaId, franja (`AAAA-MM-DDTHH:MM`), JPEG y 15 MB; un salón no registrado da 404 y su foto no entra a la cola. Si Redis no responde, 503 (la cámara reintenta). La foto nunca se escribe en disco.
- **Sin foto:** a los 15 min de la orden, alerta de mantenimiento (`jobs/alerts.ts`); se cierra sola cuando llega la foto de una franja siguiente. Si la cola pasa de 300 fotos, el registro avisa que faltan workers.
- Variables: `REDIS_URL`, `MQTT_TOPIC_COUNTS` y `CAPTURE_SCHEDULER` (`false` lo apaga, por ejemplo con dos backends).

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
- `src/jobs/alerts.ts`: cada minuto, alerta de salón sin foto a los 15 min de su orden.
- `src/jobs/scheduler.ts`: cada minuto, envía la orden `capturar` a los salones a los que les toca.
- `src/services/scheduler.ts` y `src/services/alerts.ts`: reglas de la franja, el desfase y las alertas.
- `src/routes/captures.ts` y `src/queue/fotos.ts`: recepción de fotos y cola Redis.
- `prisma/schema.prisma`: modelo de datos.
- `prisma/seed.ts`: 600 salones y horario; `prisma/horario.ts` e `importar-horario.ts`: horario de ejemplo y real.
