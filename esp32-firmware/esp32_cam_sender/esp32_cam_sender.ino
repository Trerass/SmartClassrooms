// ESP32-CAM de un salón (T34, T35).
//
// Ya no envía una foto cada 15 s: espera la orden del backend por MQTT en
//   campus/eafit/aulas/{CLASSROOM_ID}/capturar   con   {"slot":"2026-12-01T07:30"}
// y solo entonces toma la foto y la sube a POST /api/capturas (multipart: foto, aulaId, slot).
// Si la subida falla, reintenta con espera creciente y unos segundos al azar (para que 600 cámaras
// no reintenten a la vez), siempre con la misma franja: el backend no cuenta doble un reintento.
//
// Librerías: PubSubClient (Nick O'Leary). Placa: AI Thinker ESP32-CAM.

#include "esp_camera.h"
#include <HTTPClient.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include "secrets.h"

#define CAMERA_MODEL_AI_THINKER
#include "camera_pins.h"

// Intentos de subida por orden: 1 + 3 reintentos (esperas de ~2, ~4 y ~8 s más 0-3 s al azar).
const int MAX_INTENTOS = 4;
const uint32_t ESPERA_BASE_MS = 2000;
const uint32_t AZAR_MS = 3000;

WiFiClient wifiMqtt;
PubSubClient mqtt(wifiMqtt);
String temaCapturar;

// Orden pendiente: el callback de MQTT solo la anota; la foto se toma en loop(), fuera del callback.
String slotPendiente = "";

bool iniciarCamara() {
  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  // Con PSRAM, foto más grande (los estudiantes del fondo se ven mejor); sin ella, VGA para no quedarse sin memoria.
  if (psramFound()) {
    config.frame_size = FRAMESIZE_UXGA;
    config.jpeg_quality = 12;
    config.fb_count = 1;
    config.fb_location = CAMERA_FB_IN_PSRAM;
  } else {
    config.frame_size = FRAMESIZE_VGA;
    config.jpeg_quality = 12;
    config.fb_count = 1;
    config.fb_location = CAMERA_FB_IN_DRAM;
  }
  config.grab_mode = CAMERA_GRAB_LATEST;  // la foto de ahora, no una vieja del búfer
  esp_err_t err = esp_camera_init(&config);
  if (err != ESP_OK) {
    Serial.printf("Error al iniciar la cámara: 0x%x\n", err);
    return false;
  }
  return true;
}

void conectarWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Conectando a WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.printf("\nWiFi conectado: %s\n", WiFi.localIP().toString().c_str());
}

// Saca "slot" de {"slot":"2026-12-01T07:30"} sin librería JSON (el mensaje es siempre así de corto).
String leerSlot(const String &json) {
  int k = json.indexOf("\"slot\"");
  if (k < 0) return "";
  int a = json.indexOf('"', json.indexOf(':', k) + 1);
  int b = json.indexOf('"', a + 1);
  if (a < 0 || b < 0) return "";
  return json.substring(a + 1, b);
}

void alRecibir(char *tema, byte *payload, unsigned int largo) {
  String mensaje;
  mensaje.reserve(largo);
  for (unsigned int i = 0; i < largo; i++) mensaje += (char)payload[i];
  String slot = leerSlot(mensaje);
  if (slot.length() != 16) {  // AAAA-MM-DDTHH:MM
    Serial.printf("Orden inválida: %s\n", mensaje.c_str());
    return;
  }
  slotPendiente = slot;
  Serial.printf("Orden de captura, franja %s\n", slot.c_str());
}

void conectarMqtt() {
  while (!mqtt.connected()) {
    conectarWifi();
    String id = String("cam-") + CLASSROOM_ID;
    // Sesión persistente (clean session = false) y QoS 1: una orden enviada mientras la cámara se
    // reconectaba le llega igual al volver.
    if (mqtt.connect(id.c_str(), nullptr, nullptr, nullptr, 0, false, nullptr, false)) {
      mqtt.subscribe(temaCapturar.c_str(), 1);
      Serial.printf("MQTT conectado, esperando órdenes en %s\n", temaCapturar.c_str());
    } else {
      Serial.printf("MQTT falló (estado %d), reintento en 5 s\n", mqtt.state());
      delay(5000);
    }
  }
}

// Sube la foto como multipart/form-data. Devuelve el código HTTP (202 = recibida), o negativo si no hubo conexión.
int subirFoto(camera_fb_t *fb, const String &slot) {
  const String limite = "----esp32cam" + String((uint32_t)esp_random(), HEX);
  String cabeza;
  cabeza += "--" + limite + "\r\nContent-Disposition: form-data; name=\"aulaId\"\r\n\r\n" + CLASSROOM_ID + "\r\n";
  cabeza += "--" + limite + "\r\nContent-Disposition: form-data; name=\"slot\"\r\n\r\n" + slot + "\r\n";
  cabeza += "--" + limite + "\r\nContent-Disposition: form-data; name=\"foto\"; filename=\"foto.jpg\"\r\n";
  cabeza += "Content-Type: image/jpeg\r\n\r\n";
  const String cola = "\r\n--" + limite + "--\r\n";

  size_t total = cabeza.length() + fb->len + cola.length();
  uint8_t *cuerpo = (uint8_t *)(psramFound() ? ps_malloc(total) : malloc(total));
  if (!cuerpo) {
    Serial.println("Sin memoria para armar la petición");
    return -100;
  }
  memcpy(cuerpo, cabeza.c_str(), cabeza.length());
  memcpy(cuerpo + cabeza.length(), fb->buf, fb->len);
  memcpy(cuerpo + cabeza.length() + fb->len, cola.c_str(), cola.length());

  HTTPClient http;
  http.begin(BACKEND_CAPTURAS_URL);
  http.setTimeout(15000);
  http.addHeader("Content-Type", "multipart/form-data; boundary=" + limite);
  int codigo = http.POST(cuerpo, total);
  http.end();
  free(cuerpo);
  return codigo;
}

void capturarYSubir(const String &slot) {
  camera_fb_t *fb = esp_camera_fb_get();
  if (!fb) {
    Serial.println("La cámara no entregó la foto");  // el backend alertará a los 15 min sin foto
    return;
  }
  Serial.printf("Foto de %u bytes\n", fb->len);

  for (int intento = 0; intento < MAX_INTENTOS; intento++) {
    conectarWifi();
    int codigo = subirFoto(fb, slot);
    Serial.printf("Intento %d: HTTP %d\n", intento + 1, codigo);
    // 202: recibida. 4xx: la petición está mal (salón no registrado, foto inválida); reintentar no sirve.
    if (codigo == 202 || (codigo >= 400 && codigo < 500)) break;
    if (intento < MAX_INTENTOS - 1) {
      uint32_t espera = ESPERA_BASE_MS * (1UL << intento) + (esp_random() % AZAR_MS);
      uint32_t hasta = millis() + espera;
      while ((int32_t)(hasta - millis()) > 0) {
        mqtt.loop();  // sigue atento al broker mientras espera
        delay(50);
      }
    }
  }
  esp_camera_fb_return(fb);  // la foto se libera: no queda guardada en la cámara
}

void setup() {
  Serial.begin(115200);
  temaCapturar = String("campus/eafit/aulas/") + CLASSROOM_ID + "/capturar";
  conectarWifi();
  if (!iniciarCamara()) {
    delay(10000);
    ESP.restart();
  }
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(alRecibir);
  mqtt.setKeepAlive(30);
  conectarMqtt();
}

void loop() {
  if (!mqtt.connected()) conectarMqtt();
  mqtt.loop();
  if (slotPendiente.length()) {
    String slot = slotPendiente;
    slotPendiente = "";
    capturarYSubir(slot);
  }
}
