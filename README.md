# EAFIT SmartClassrooms

Plataforma de aulas inteligentes para monitorear ocupacion, generar alertas, consultar historicos y visualizar el estado del campus en tiempo real.

El proyecto esta organizado como una arquitectura completa IoT + IA:

```text
ESP32-CAM
   -> Servicio Python de vision (YOLO/OpenCV)
   -> MQTT Mosquitto
   -> Backend Node.js + Express
   -> PostgreSQL + Prisma
   -> Socket.IO
   -> Dashboard React
```

## Requisitos

- Node.js 20 o superior.
- pnpm 9 o superior.
- Docker Desktop, para PostgreSQL, Mosquitto y Redis.
- Python 3.10 o superior, para el servicio de vision.
- Arduino IDE o PlatformIO, para cargar el firmware en ESP32-CAM.

En Windows, si PowerShell bloquea `pnpm`, usa `pnpm.cmd`:

```powershell
pnpm.cmd install
```

## Estructura

- `frontend`: dashboard React + Vite + TypeScript basado en el borrador.
- `backend`: API REST, Socket.IO, cliente MQTT, Prisma y tareas programadas.
- `vision-service`: deteccion de personas con YOLO/OpenCV y publicacion MQTT.
- `esp32-firmware`: firmware base para ESP32-CAM.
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

Ese comando construye las imagenes y deja el proyecto registrado en Docker Desktop. Despues de eso puedes abrir Docker Desktop y usar el boton Start/Stop del proyecto `sinfo-proyecto`.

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
3. Busca el proyecto `sinfo-proyecto`.
4. Presiona Start.

Si cambias codigo de `frontend` o `backend`, reconstruye:

```powershell
docker compose up -d --build
```

El contenedor del backend ejecuta automaticamente `prisma db push` y carga las aulas iniciales al arrancar.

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

Ejecuta migraciones:

```bash
pnpm prisma:migrate
```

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
- API aulas: `http://localhost:4000/api/classrooms`
- API alertas: `http://localhost:4000/api/alerts`

## Servicio de vision

Entra a `vision-service` y crea un entorno virtual:

```bash
cd vision-service
python -m venv .venv
```

Activalo:

```bash
source .venv/bin/activate
```

En Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Instala dependencias:

```bash
pip install -r requirements.txt
```

Copia variables:

```bash
cp .env.example .env
```

Ejecuta deteccion:

```bash
python detect_and_publish.py
```

El servicio procesa frames con YOLO y publica detecciones en MQTT usando el topico configurado en `.env`.

## Firmware ESP32-CAM

El firmware esta en `esp32-firmware/esp32_cam_sender`.

Pasos generales:

1. Copia `secrets.example.h` como `secrets.h`.
2. Ajusta WiFi, endpoint del servicio de vision y aula.
3. Abre `esp32_cam_sender.ino` en Arduino IDE o PlatformIO.
4. Selecciona la placa ESP32-CAM correspondiente.
5. Compila y carga el firmware.

Mas detalle en `esp32-firmware/README.md`.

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
5. Corre `vision-service` para publicar detecciones.
6. Conecta ESP32-CAM cuando el servicio de vision este listo.

## Documentacion adicional

- `docs/architecture.md`: arquitectura, topicos MQTT y flujo de datos.
- `docs/roadmap.md`: fases sugeridas por sprint.
- `frontend/README.md`: ejecucion y estructura del dashboard.
- `backend/README.md`: API, base de datos, MQTT y scripts.
- `vision-service/README.md`: instalacion y ejecucion del servicio YOLO.
