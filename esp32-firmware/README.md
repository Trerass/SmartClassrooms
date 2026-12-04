# Firmware ESP32-CAM

Cada salón tiene una ESP32-CAM (AI Thinker). **No toma fotos por su cuenta**: espera la orden del backend, toma una foto y la sube. El conteo de personas lo hacen los workers de visión, no la cámara.

```text
backend ──MQTT campus/eafit/aulas/{CLASSROOM_ID}/capturar {"slot":"2026-12-01T07:30"}──► ESP32-CAM
ESP32-CAM ──POST /api/capturas (multipart: foto, aulaId, slot)──► backend ──► cola ──► workers
```

- **Una foto por franja:** el backend la ordena en el minuto 30 de cada franja de 90 min, más un desfase fijo de ±5 min por salón. Son 10 fotos al día por salón, de lunes a viernes.
- **Reintentos:** si la subida falla (sin red, backend caído, 503), reintenta 3 veces más con esperas de ~2, ~4 y ~8 s más 0-3 s al azar, para que 600 cámaras no reintenten al mismo tiempo. Siempre con la misma franja: el backend no cuenta doble un reintento. Un 4xx (salón no registrado, foto inválida) no se reintenta.
- **Sin foto:** si la cámara no responde, a los 15 min de la orden el dashboard muestra una alerta de mantenimiento para el salón.
- **Órdenes perdidas:** se conecta a MQTT con sesión persistente y QoS 1, así que una orden enviada durante una reconexión corta le llega al volver.
- **Privacidad:** la foto se libera de la memoria apenas se sube; no se guarda en la cámara.

## Archivos

```text
esp32-firmware/
  esp32_cam_sender/
    esp32_cam_sender.ino   espera la orden, toma la foto y la sube con reintentos
    camera_pins.h          pines de la AI Thinker
    secrets.example.h      plantilla de credenciales (copiar como secrets.h)
```

## Configurar una cámara

```powershell
Copy-Item esp32_cam_sender\secrets.example.h esp32_cam_sender\secrets.h
```

Edite `secrets.h` (está en `.gitignore`):

```cpp
#define WIFI_SSID "EAFIT_WIFI"
#define WIFI_PASSWORD "password"
#define MQTT_HOST "192.168.1.10"                                  // IP del equipo con Mosquitto
#define MQTT_PORT 1883
#define BACKEND_CAPTURAS_URL "http://192.168.1.10:4000/api/capturas"
#define CLASSROOM_ID "38-101"                                     // debe existir en la base (seed)
```

Use la IP del equipo en la red, no `localhost`: la cámara es otro dispositivo.

## Compilar y cargar

### Con arduino-cli (instalado en el equipo de Cristian)

```powershell
arduino-cli core install esp32:esp32          # una vez; usa la URL de Espressif ya configurada
arduino-cli lib install PubSubClient          # una vez
arduino-cli compile --fqbn esp32:esp32:esp32cam esp32_cam_sender
arduino-cli upload  --fqbn esp32:esp32:esp32cam -p COM3 esp32_cam_sender   # el puerto puede variar
arduino-cli monitor -p COM3 -c baudrate=115200
```

### Con Arduino IDE

1. En *Preferencias › URLs adicionales de gestor de placas* agregue `https://espressif.github.io/arduino-esp32/package_esp32_index.json` e instale **esp32** por Espressif.
2. En *Gestor de librerías* instale **PubSubClient** (Nick O'Leary).
3. Abra `esp32_cam_sender/esp32_cam_sender.ino`, elija la placa **AI Thinker ESP32-CAM** y el puerto.
4. Para cargar, conecte GPIO0 a GND, pulse *Subir* y luego reset; quite el puente y vuelva a pulsar reset.
5. Monitor serie a 115200: debe decir `MQTT conectado, esperando órdenes en campus/eafit/aulas/38-101/capturar`.

## Probar sin esperar a la franja

Con Mosquitto corriendo, envíe una orden a mano y mire el monitor serie y el registro del backend:

```powershell
docker exec smart-campus-mosquitto mosquitto_pub -t campus/eafit/aulas/38-101/capturar -q 1 -m '{\"slot\":\"2026-12-01T07:30\"}'
```

Sin cámara física, `tools/simulador_camaras.py` imita a una o a 600 cámaras con el mismo contrato (ver `docs/pruebas.md`).

## Resolución

Con PSRAM (la AI Thinker la trae) toma la foto en UXGA (1600×1200) para que se distingan los estudiantes del fondo; sin PSRAM baja a VGA para no quedarse sin memoria. Si las fotos llegan cortadas, baje `FRAMESIZE_UXGA` a `FRAMESIZE_SXGA` en `iniciarCamara()`.
