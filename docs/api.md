# Contrato de la API

Lo que el backend (`http://localhost:4000`) entrega al dashboard y al agente. Si cambias una forma de respuesta, cámbiala aquí y avisa a quien la usa.

## Reglas comunes

- **Salón sin foto:** `total`, los roles y `occupancyPct` llegan en `null`. Se muestra "Sin datos" y **no cuenta como vacío**.
- **Salón vacío:** `total: 0` y `occupancyPct: 0`.
- **`occupancyPct`:** porcentaje con un decimal; puede pasar de 100 (sobrecupo). Lo calcula solo `backend/src/services/occupancy.ts`.
- **Resúmenes de bloque y piso:** el porcentaje usa solo la capacidad de los salones con datos.
- **Errores:** `{ "error": "texto para mostrar" }` con 400 (entrada inválida), 404 (no existe), 500 o 502.

## Salón

La misma forma en `GET /api/classrooms`, `GET /api/classrooms/:id` y en el aviso de Socket.IO:

```json
{
  "classroomId": "38-101",
  "name": "Aula 38-101",
  "buildingId": "38",
  "floor": 1,
  "capacity": 40,
  "total": 17,
  "students": 13,
  "cleaning": 1,
  "security": 1,
  "undetermined": 2,
  "slot": "2026-12-01T07:30",
  "detectedAt": "2026-12-01T12:52:10.000Z",
  "occupancyPct": 42.5
}
```

## Rutas

| Ruta | Respuesta | Usada por |
|---|---|---|
| `GET /api/buildings` | `[{ id, name, floors, classrooms, withData, people, occupancyPct }]` | Vista Campus |
| `GET /api/buildings/:id` | El bloque con su resumen y `floorsSummary: [{ floor, classrooms, withData, people, occupancyPct, openAlerts }]`. 404 si no existe | Vista Bloque |
| `GET /api/classrooms?building=38&floor=1` | `[Salón]`. Filtros opcionales; `floor` debe ser número (400 si no) | Vista Piso, agente |
| `GET /api/classrooms/:id` | `Salón` + `schedules` (horario) + `alerts` (abiertas). 404 si no existe | Vista Salón (T27), agente |
| `GET /api/classrooms/:id/readings` | Últimas 200 lecturas del salón, de la más nueva a la más vieja | Gráfica del salón |
| `GET /api/alerts` | Últimas 100 alertas con su salón | Vista Alertas |
| `PATCH /api/alerts/:id/resolve` | La alerta marcada como resuelta | Vista Alertas |
| `GET /api/schedules?building=38&floor=1` | Clases del bloque (y piso, opcional): `[{ id, classroomId, courseName, professor, weekday, startsAt, endsAt, expectedStudents }]`. `weekday`: 1 = lunes ... 5 = viernes; horas `"HH:MM"`. 400 sin `building` | Página de Horarios |
| `POST /api/preguntar` | Body `{ "pregunta": "..." }` (1 a 500 caracteres). Responde `{ respuesta, pasos: [{ herramienta, argumentos, resultado }], limite_alcanzado }`. 502 si el agente no responde | Panel del asistente |
| `GET /health` | `{ status: "ok" }` | Monitoreo |

## Tiempo real (Socket.IO)

1. El navegador se conecta a `http://localhost:4000` y envía `bloque:mirar` con el id del bloque que está viendo (por ejemplo `"38"`). Al cambiar de bloque lo envía de nuevo; también al reconectarse.
2. Cada vez que se guarda una lectura, el backend envía `occupancy:updated` con un **Salón** solo a la sala de ese bloque.

Quien guarde lecturas debe llamar a `notifyReading(io, classroomId)` de `backend/src/realtime.ts`. Hoy lo hace la entrada MQTT; los workers de visión (T15) también tendrán que avisar.

## Agente

`POST /api/preguntar` reenvía a `AGENTE_URL` (por defecto `http://localhost:8001`), que es `vision-service/agente_api.py`. Las herramientas del agente leen las rutas de arriba:

| Herramienta | Ruta que usa |
|---|---|
| `listar_salones(bloque, piso?)` | `GET /api/classrooms?building=&floor=` |
| `contar_personas(salon)` | `GET /api/classrooms/:id` |
| `calcular_ocupacion(salon)` | `GET /api/classrooms/:id` |
| `salones_mas_llenos(bloque?, n=5)` | `GET /api/classrooms[?building=]`, ordenado por `occupancyPct` |
