# Firmware ESP32-CAM

Firmware base para capturar imagenes con ESP32-CAM y enviarlas al servicio de vision. La deteccion de personas no se ejecuta en el ESP32 porque YOLO requiere mas memoria y computo; el microcontrolador solo captura y transmite frames.

## Carpeta principal

```text
esp32-firmware/
  esp32_cam_sender/
    esp32_cam_sender.ino
    camera_pins.h
    secrets.example.h
```

## Configuracion

Copia el archivo de ejemplo:

```bash
cp esp32_cam_sender/secrets.example.h esp32_cam_sender/secrets.h
```

En PowerShell:

```powershell
Copy-Item esp32_cam_sender\secrets.example.h esp32_cam_sender\secrets.h
```

Edita `secrets.h`:

```cpp
#define WIFI_SSID "EAFIT_WIFI"
#define WIFI_PASSWORD "password"
#define VISION_ENDPOINT "http://192.168.1.10:5000/frame"
#define CLASSROOM_ID "38-101"
```

`VISION_ENDPOINT` debe apuntar al equipo donde corre el servicio de vision. Usa la IP local del computador, no `localhost`, porque el ESP32 esta en otro dispositivo.

## Ejecucion con Arduino IDE

1. Instala soporte para placas ESP32 en Arduino IDE.
2. Abre `esp32_cam_sender/esp32_cam_sender.ino`.
3. Selecciona una placa compatible con ESP32-CAM, por ejemplo `AI Thinker ESP32-CAM`.
4. Selecciona el puerto serial.
5. Compila y carga.
6. Abre el monitor serial a `115200` baudios para revisar conexion WiFi y errores.

## Ejecucion con PlatformIO

Si se decide migrar a PlatformIO, crea un `platformio.ini` para la placa ESP32-CAM y conserva los mismos archivos fuente. El flujo seria:

```bash
pio run
pio run --target upload
pio device monitor
```

## Flujo esperado

```text
ESP32-CAM
  -> POST image/jpeg a VISION_ENDPOINT
  -> Servicio Python detecta personas con YOLO
  -> Servicio Python publica MQTT
  -> Backend guarda en PostgreSQL y emite Socket.IO
  -> Dashboard actualiza ocupacion
```

## Notas

- El firmware envia una imagen cada 15 segundos.
- Ajusta `delay(15000)` en el `.ino` si necesitas mayor o menor frecuencia.
- Para multiples aulas, cambia `CLASSROOM_ID` por el identificador real de cada aula.
- No subas `secrets.h` al repositorio; contiene credenciales.
