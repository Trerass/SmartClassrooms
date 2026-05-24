# Arquitectura Smart Campus

```text
ESP32-CAM / sensores
        |
        v
Servicio Python de vision (YOLO + OpenCV)
        |
        v
Broker MQTT Mosquitto
        |
        v
Backend Node.js + Express
        |
        +--> PostgreSQL + Prisma
        |
        +--> Socket.IO
                |
                v
        Dashboard React
```

## Decisiones

- El ESP32-CAM solo captura y envia frames. YOLO corre en servidor por limites de CPU/RAM del microcontrolador.
- MQTT se usa para telemetria frecuente y multiples aulas.
- REST se reserva para consultas historicas, alertas, horarios y reportes.
- Socket.IO actualiza el dashboard cuando llega una nueva deteccion.
- PostgreSQL almacena lecturas, aulas, horarios, dispositivos y alertas.

## Topicos MQTT

- `campus/eafit/aulas/{aulaId}/detections`
- `campus/eafit/aulas/{aulaId}/health`

Payload de deteccion:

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
