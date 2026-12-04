// Copie este archivo como secrets.h (no se sube al repositorio) y ponga los datos de la cámara.
#define WIFI_SSID "EAFIT_WIFI"
#define WIFI_PASSWORD "password"

// Equipo donde corren el backend y Mosquitto: su IP en la red, no "localhost" (la cámara es otro dispositivo).
#define MQTT_HOST "192.168.1.10"
#define MQTT_PORT 1883
#define BACKEND_CAPTURAS_URL "http://192.168.1.10:4000/api/capturas"

// Salón de esta cámara: debe existir en la base (seed) o el backend rechaza la foto con 404.
#define CLASSROOM_ID "38-101"
