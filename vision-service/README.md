# Vision Service

Servicio Python encargado de ejecutar YOLO/OpenCV para detectar personas en frames de camara y publicar el conteo por MQTT.

El ESP32-CAM no ejecuta YOLO. Su trabajo es capturar imagenes; este servicio hace la inferencia en un computador o servidor con mas capacidad.

## Requisitos

- Python 3.10 o superior.
- Mosquitto corriendo en `localhost:1883`, o un broker MQTT accesible.
- Camara local o URL de camara/IP stream.

## Instalacion

Desde esta carpeta:

```bash
python -m venv .venv
```

Activa el entorno:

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

## Configuracion

Copia el archivo de entorno:

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

Variables:

```env
MQTT_HOST=localhost
MQTT_PORT=1883
MQTT_TOPIC=campus/eafit/aulas/38-101/detections
CLASSROOM_ID=38-101
MODEL_PATH=yolov8n.pt
CONFIDENCE_THRESHOLD=0.45
```

Opcionalmente puedes agregar:

```env
CAMERA_URL=0
```

`CAMERA_URL=0` usa la camara local por defecto. Tambien puede ser una URL RTSP/HTTP si se conecta una camara IP.

## Ejecutar

```bash
python detect_and_publish.py
```

El script:

1. Carga el modelo YOLO.
2. Lee frames desde `CAMERA_URL`.
3. Cuenta objetos de clase `person`.
4. Publica el resultado en MQTT.

## Payload publicado

```json
{
  "aulaId": "38-101",
  "peopleCount": 24,
  "confidence": 0.87,
  "occupied": true,
  "source": "yolo",
  "timestamp": "2026-05-23T22:30:00.000Z"
}
```

## Prueba rapida sin ESP32-CAM

Puedes validar el flujo completo usando una webcam del computador:

1. Levanta Docker desde la raiz: `docker compose up -d`.
2. Levanta backend: `pnpm --filter backend dev`.
3. Ejecuta este servicio: `python detect_and_publish.py`.
4. Abre el dashboard: `pnpm --filter frontend dev`.

Con esto se prueba YOLO -> MQTT -> backend -> Socket.IO -> dashboard.
