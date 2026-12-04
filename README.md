# EAFIT SmartClassrooms

Plataforma de aulas inteligentes para monitorear ocupacion, generar alertas, consultar historicos y visualizar el estado del campus en tiempo real.

Se esta escalando de un bloque de prueba (bloque 38) a **40 bloques x 15 salones = 600 salones**. El plan y la arquitectura estan en `docs/arquitectura-escalable.md`; el trabajo va en la rama `campus/t04-entorno`.

El proyecto esta organizado como una arquitectura completa IoT + IA:

```text
Backend (programador, cada minuto) -> MQTT "capturar" -> ESP32-CAM de cada salon (1 foto por franja de 90 min)
ESP32-CAM -> POST /api/capturas -> cola Redis -> workers de vision (YOLOv8m + clasificador de roles)
Worker -> PostgreSQL (conteo por rol; la foto se borra) -> MQTT "conteo" -> Backend -> Socket.IO -> Dashboard React
```

## Requisitos

- Node.js 20 o superior.
- pnpm 9 o superior.
- Docker Desktop, para PostgreSQL, Mosquitto y Redis.
- Python 3.12, para el servicio de vision (TensorFlow aun no tiene version para 3.13+ en Windows).
- Arduino IDE o arduino-cli, para cargar el firmware en ESP32-CAM.

En Windows, si PowerShell bloquea `pnpm`, usa `pnpm.cmd`:

```powershell
pnpm.cmd install
```

## Estructura

- `frontend`: dashboard React + Vite + TypeScript basado en el borrador.
- `backend`: API REST, Socket.IO, cliente MQTT, Prisma y tareas programadas.
- `vision-service`: workers que cuentan personas por rol (`worker.py`, `roles_salon.py`, modelo en `data_roles/modelo/`) y el agente de preguntas (`agente.py`, `agente_api.py`).
- `tools/simulador_camaras.py`: imita a 1 o a 600 camaras, para la prueba extremo a extremo y la de carga.
- `esp32-firmware`: firmware de la ESP32-CAM (toma la foto solo cuando el backend lo ordena).
- `docs`: arquitectura, roadmap y decisiones tecnicas.
- `_borrador_dashboard`: maqueta original recibida como referencia visual.
- `infra`: configuracion local de Mosquitto.

## Instalacion inicial

Desde la raiz del proyecto:

```bash
pnpm install
```

Copia los archivos de entorno:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

En PowerShell:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

## Ejecucion completa con Docker Desktop

Esta es la forma mas simple de usar el proyecto completo desde Docker Desktop. Levanta:

- Frontend en Nginx.
- Backend Node.js.
- PostgreSQL.
- Mosquitto MQTT.
- Redis (cola de fotos pendientes).

Primera vez, desde la raiz:

```powershell
docker compose up -d --build
```

Ese comando construye las imagenes y deja el proyecto registrado en Docker Desktop. Despues de eso puedes abrir Docker Desktop y usar el boton Start/Stop del proyecto `smartclassrooms`.

URLs:

- Dashboard: `http://localhost:5173`
- Backend health check: `http://localhost:4000/health`
- API aulas: `http://localhost:4000/api/classrooms`
- API alertas: `http://localhost:4000/api/alerts`
- MQTT: `localhost:1883`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`

Para detener todo:

```powershell
docker compose down
```

Para reiniciar desde Docker Desktop:

1. Abre Docker Desktop.
2. Ve a `Containers`.
3. Busca el proyecto `smartclassrooms`.
4. Presiona Start.

Si cambias codigo de `frontend` o `backend`, reconstruye:

```powershell
docker compose up -d --build
```

**Importante:** en `docker-compose.yml` el backend tiene `SKIP_PRISMA: "true"`, asi que el contenedor **no** crea las tablas ni carga las aulas. La primera vez, aplicalas desde tu equipo (ver "Base de datos"), con `DATABASE_URL` apuntando a `localhost:5432`.

## Infraestructura local para desarrollo manual

Levanta solo la infraestructura (PostgreSQL, Mosquitto y Redis); backend y frontend se corren con `pnpm dev`:

```bash
docker compose up -d postgres mosquitto redis
```

Verifica que los servicios esten activos:

```bash
docker compose ps
```

Puertos usados:

- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
- Mosquitto MQTT: `localhost:1883`
- Mosquitto WebSockets: `localhost:9001`

## Base de datos

Genera Prisma Client:

```bash
pnpm prisma:generate
```

Aplica las migraciones (crea las tablas o las actualiza; no pregunta nada):

```bash
pnpm --filter backend exec prisma migrate deploy
```

Si cambias `backend/prisma/schema.prisma`, crea una migracion nueva con `pnpm prisma:migrate` (pide un nombre).

Carga aulas iniciales:

```bash
pnpm --filter backend prisma:seed
```

## Ejecutar el proyecto

Para correr frontend y backend al mismo tiempo:

```bash
pnpm dev
```

Tambien puedes correr cada parte por separado:

```bash
pnpm --filter backend dev
pnpm --filter frontend dev
```

URLs principales:

- Dashboard: `http://localhost:5173`
- Backend health check: `http://localhost:4000/health`
- API bloques: `http://localhost:4000/api/buildings`
- API aulas: `http://localhost:4000/api/classrooms`
- API alertas: `http://localhost:4000/api/alerts`

El dashboard navega Campus -> Bloque -> Piso -> Salon, se actualiza en vivo por bloque y tiene el boton **Asistente** abajo a la derecha. Todas las rutas, sus respuestas y el aviso de Socket.IO estan en `docs/api.md`.

## Agente de preguntas

El panel **Asistente** del dashboard llama a `POST /api/preguntar`, que reenvia al agente en `http://localhost:8001`. Para levantarlo (con el backend corriendo):

```powershell
cd vision-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install fastapi==0.162.3 uvicorn==0.54.0 openai==3.50.0 python-dotenv==1.0.1
.\.venv\Scripts\python.exe -m uvicorn agente_api:app --port 8001
```

Necesita `NVIDIA_API_KEY` en `vision-service/.env` (copia `vision-service/.env.example`; la clave nunca se sube al repo). Sin el agente, el resto del dashboard funciona y el panel muestra que el asistente no esta disponible.

## Servicio de vision

Con `docker compose up -d --build` ya arrancan 3 workers de vision. Para correr uno fuera de Docker, entrenar o reentrenar el modelo, ver `vision-service/README.md`:

```powershell
cd vision-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe worker.py
```

## Firmware ESP32-CAM

El firmware esta en `esp32-firmware/esp32_cam_sender`.

Pasos generales:

1. Copia `secrets.example.h` como `secrets.h`.
2. Ajusta WiFi, IP del broker MQTT y del backend, y el salon.
3. Abre `esp32_cam_sender.ino` en Arduino IDE (o usa arduino-cli) con la libreria PubSubClient.
4. Selecciona la placa ESP32-CAM correspondiente.
5. Compila y carga el firmware.

Mas detalle en `esp32-firmware/README.md`.

## Pruebas

```bash
pnpm --filter backend test
```

Las pruebas de rutas y repositorios usan la base local: necesitan PostgreSQL arriba, las migraciones y el seed. Las del agente no necesitan clave ni red:

```bash
cd vision-service
python test_agente.py
python test_worker.py
python test_roles_salon.py
```

Pruebas de integracion y de carga con 600 salones simulados: `docs/pruebas.md`.

## Validacion

Compila frontend y backend:

```bash
pnpm build
```

El build genera:

- `frontend/dist`
- `backend/dist`

## Flujo recomendado de desarrollo

1. Levanta Docker con PostgreSQL, Mosquitto y Redis.
2. Ejecuta migraciones y seed.
3. Corre backend.
4. Corre frontend.
5. Corre el agente (`agente_api.py`) si vas a usar el Asistente.
6. Corre `vision-service` para publicar detecciones.
7. Conecta ESP32-CAM cuando el servicio de vision este listo.

## Documentacion adicional

- `docs/arquitectura-escalable.md`: arquitectura para 600 salones, cuando se toma la foto y division del trabajo.
- `docs/api.md`: contrato de las rutas, del aviso de Socket.IO y de las herramientas del agente.
- `docs/architecture.md`: arquitectura original, topicos MQTT y flujo de datos.
- `docs/roadmap.md`: fases sugeridas por sprint.
- `frontend/README.md`: ejecucion y estructura del dashboard.
- `backend/README.md`: API, base de datos, MQTT y scripts.
- `vision-service/README.md`: workers de vision, modelo de roles y como reentrenarlo.
- `docs/pruebas.md`: prueba extremo a extremo, de carga, de reintentos y caidas.
