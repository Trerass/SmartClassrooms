# Vision Service

Cuenta las personas por rol en la foto de cada salón (estudiantes, aseo, vigilancia y sin determinar) y responde preguntas con el agente.

| Archivo | Qué hace | Responsable |
|---|---|---|
| `worker.py` | Saca fotos de la cola Redis, las analiza, guarda el conteo y borra la foto | Cristian |
| `roles_salon.py` | YOLOv8m (personas) + clasificador de roles (Keras); también arma el dataset y entrena | Cristian |
| `db.py` | UPSERT del conteo en PostgreSQL por (salón, franja) | Cristian |
| `data_roles/modelo/` | Clasificador entrenado (`clasificador_roles.keras`, `class_names.json`) y sus curvas | Cristian |
| `agente.py`, `agente_api.py` | Agente de preguntas sobre la ocupación | Jerónimo |
| `detect_and_publish.py` | Prototipo anterior: webcam + YOLO + MQTT cada 15 s (sin roles) | — |

## Worker de visión

```text
cola "fotos" (Redis) ─► YOLOv8m + clasificador ─► UPSERT (salón, franja) en PostgreSQL ─► XDEL de la foto ─► MQTT campus/eafit/aulas/{id}/conteo
```

- **La foto nunca se guarda:** vive en memoria y en la cola hasta que el conteo queda en la base; entonces se borra.
- **Varios workers a la vez:** la cola es un *stream* de Redis con grupo de consumidores `workers`; cada foto la toma uno solo.
- **Si un worker se cae a mitad,** la foto queda pendiente y otro la reclama al minuto (`RECLAMAR_TRAS_MS`, por defecto 60000).
- **Si la base de datos falla,** la foto no se borra: se reintenta. Una foto que el modelo no puede abrir se descarta y la franja queda "sin datos" (alerta a los 15 min).
- **Un reintento de la cámara no cuenta doble:** la fila es única por (salón, franja).

### Con Docker (lo normal)

Desde la raíz del repositorio:

```bash
docker compose up -d --build                  # levanta 3 workers junto al resto
docker compose up -d --scale worker=5         # cambiar el número de workers
docker compose logs -f worker                 # "38-101 2026-12-01T07:30: 16 personas (2.3 s)"
```

### Sin Docker (para desarrollar)

Requiere **Python 3.12** (TensorFlow aún no publica ruedas para 3.13+ en Windows):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env      # REDIS_URL, DATABASE_URL, MQTT_HOST
.\.venv\Scripts\python.exe worker.py
```

Variables: `REDIS_URL`, `DATABASE_URL` (la misma del backend; se quita `?schema=public`), `MQTT_HOST`, `MQTT_PORT`, `WORKER_ID` (por defecto el nombre del equipo), `YOLO_PESOS` (por defecto `yolov8m.pt`, se descarga la primera vez), `MOSAICO` (por defecto `1`).

**Mosaicos.** En un salón lleno visto desde atrás, los estudiantes del fondo miden pocos píxeles y YOLO los pierde en la foto entera: en una foto con 42-44 personas reconocibles contaba 29. Con `MOSAICO=1` el worker mira también la foto cortada en mosaicos de 480 px que se solapan, descarta las personas partidas por el corte y une las repetidas (NMS). En esa foto cuenta 43, y en `fotos_prueba/` no inventa a nadie. Cuesta unas 3 veces más tiempo por foto (6,7 s contra 2 s en CPU), así que hay que dimensionar los workers con este valor (T39).

### Cuántos workers

Cada franja trae 600 fotos repartidas en 10 minutos (~1 por segundo en el peor momento). Con ~2,3 s por foto en CPU, hacen falta al menos 3 workers. El número definitivo sale de la prueba de carga (`docs/pruebas.md`, T38-T39): si el retraso máximo de la cola se acerca a 10 minutos, agregue workers o use GPU.

## Analizar una foto suelta

```powershell
.\.venv\Scripts\python.exe -c "import worker; _, d, c = worker.cargar_analizador()(r'fotos_prueba\eafit_evento.jpg'); print(len(d), dict(c))"
```

## Reentrenar con fotos reales (T18-T19)

Hoy el clasificador se evaluó con fotos de internet (accuracy 0,910 en test). Falta validarlo con fotos reales de salones de EAFIT:

1. Tomar ~50 fotos de salones con la cámara del proyecto, **con consentimiento**, y guardarlas en `data_roles/reales/` (no se sube al repo).
2. Contar a mano las personas y el rol de cada una, y anotarlo en una hoja (foto, estudiantes, aseo, vigilancia).
3. Medir el error de conteo y de rol con el modelo actual (`roles_salon.py analizar` sobre cada foto) y anotarlo como "antes".
4. Si el rol falla más que en el test actual, recortar las personas de esas fotos (`roles_salon.py recortar`), revisarlas a mano, agregar sus fotos a `data_roles/solo_train.txt` (para que vayan siempre a entrenamiento) y reentrenar con `roles_salon.py entrenar`.
5. Volver a medir ("después") y documentar ambos números aquí.

El dataset de entrenamiento (`data_roles/dataset`, `escenas`, `recortes`) y un respaldo del modelo anterior (`data_roles/respaldo_modelos`) están en el equipo de Cristian; no se suben al repositorio (ver `.gitignore`).

## Pruebas

```powershell
.\.venv\Scripts\python.exe test_worker.py         # worker: orden guardar→borrar, reintentos, cola (sin modelos ni Redis)
.\.venv\Scripts\python.exe test_roles_salon.py    # armado del dataset y métricas
.\.venv\Scripts\python.exe test_agente.py         # agente
```

## Agente de ocupación

`agente.py` responde preguntas sobre la ocupación con herramientas que leen el backend
(`GET /api/classrooms...`): `listar_salones(bloque, piso)`, `contar_personas(salon)`,
`calcular_ocupacion(salon)` y `salones_mas_llenos(bloque, n)`. Es una copia adaptada del agente de
SmartClassrooms-Roles. Necesita `NVIDIA_API_KEY` en `vision-service/.env` y el backend corriendo.

```powershell
.\.venv\Scripts\python.exe -m uvicorn agente_api:app --port 8001
```

El dashboard pregunta por `POST /api/preguntar` del backend, que reenvía a `AGENTE_URL` (por defecto `http://localhost:8001`).
Pruebas sin clave ni red: `python test_agente.py`.

---

## Prototipo anterior: detect_and_publish.py

### Requisitos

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
