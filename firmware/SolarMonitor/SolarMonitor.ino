#include <WiFi.h>
#include <WiFiClient.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <Preferences.h>
#include <time.h>
#include <math.h>
#if __has_include("config.local.h")
#include "config.local.h"
#else
#include "config.h"
#endif

// Hardware: classic ESP32 DevKit V1 / WROOM-32.
#define DHT_PIN 4
#define DHT_TYPE DHT11   // change to DHT22 only if using that model
#define CURRENT_PIN 34   // ADC1
#define VOLTAGE_PIN 35   // ADC1
DHT dht(DHT_PIN, DHT_TYPE);
Preferences prefs;

const float PANEL_R1 = 100000.0;
const float PANEL_R2 = 10000.0;
const float ACS_R1 = 10000.0;
const float ACS_R2 = 10000.0;
const float ACS_SENSITIVITY = 0.185; // V/A at 5V; ACS712 5A ONLY
const float VOLTAGE_GAIN = 1.0;       // adjust using a trusted multimeter
const float CURRENT_GAIN = 1.0;       // adjust against known load current
const unsigned long SAMPLE_MS = 5000;
float zeroCurrentADC = 1.25;
unsigned long lastSample = 0;
unsigned long lastReconnect = 0;
bool httpsEnabled = false;

float averageADCVolts(int pin, int samples = 64) {
  uint32_t sum = 0;
  for (int i = 0; i < samples; i++) {
    sum += analogReadMilliVolts(pin);
    delay(2);
  }
  return sum / (1000.0f * samples);
}

float readPanelVoltage() {
  float raw = averageADCVolts(VOLTAGE_PIN);
  float volts = raw * (PANEL_R1 + PANEL_R2) / PANEL_R2 * VOLTAGE_GAIN;
  // Reject out-of-config range; does NOT protect hardware against overvoltage.
  return (raw > 2.5f || volts > 27.0f) ? NAN : volts;
}
float readPanelCurrent() {
  float raw = averageADCVolts(CURRENT_PIN);
  if(raw < 0.4f || raw > 2.5f) return NAN; // probable wiring/range fault
  float divider = ACS_R2 / (ACS_R1 + ACS_R2);
  float amps = (raw - zeroCurrentADC) / (ACS_SENSITIVITY * divider) * CURRENT_GAIN;
  return fabsf(amps) > 5.5f ? NAN : amps;
}
String num(float value) {
  return isfinite(value) ? String(value, 3) : String("null");
}
void calibrateZero() {
  // Disconnect the load / guarantee ZERO current before typing z.
  float offset = averageADCVolts(CURRENT_PIN, 256);
  if (offset < 1.0f || offset > 1.5f) {
    Serial.println("Calibration rejected: check ACS712 output and wiring.");
    return;
  }
  zeroCurrentADC = offset;
  prefs.putFloat("zero", offset);
  Serial.printf("Saved zero-current ADC offset: %.4f V\n", zeroCurrentADC);
}
void checkWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  if (millis() - lastReconnect >= 15000) {
    lastReconnect = millis();
    Serial.println("Reconnecting Wi-Fi...");
    WiFi.reconnect();
  }
}
bool sendReading(float temperature, float humidity, float current, float voltage) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Wi-Fi unavailable: sample not uploaded");
    return false;
  }
  String payload = "{\"deviceId\":\"" + String(DEVICE_ID) +
    "\",\"temperature\":" + num(temperature) +
    ",\"humidity\":" + num(humidity) +
    ",\"current\":" + num(current) +
    ",\"voltage\":" + num(voltage) +
    ",\"rssi\":" + String(WiFi.RSSI()) + "}";
  Serial.println(payload);

  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  HTTPClient http;
  bool ready;
  if (httpsEnabled) {
    if (strlen(ROOT_CA) < 50 || time(nullptr) < 1700000000) {
      Serial.println("HTTPS needs trusted CA PEM and synchronized clock.");
      return false;
    }
    secureClient.setCACert(ROOT_CA);
    ready = http.begin(secureClient, SERVER_URL);
  } else {
    ready = http.begin(plainClient, SERVER_URL);
  }
  if (!ready) {
    Serial.println("HTTP initialization failed");
    return false;
  }
  http.setConnectTimeout(4000);
  http.setTimeout(4000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);
  int code = http.POST(payload);
  Serial.printf("HTTP status: %d\n", code);
  if (code != 201) Serial.println("Upload failed. Check network, API key and server.");
  http.end();
  return code == 201;
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  analogReadResolution(12);
  analogSetPinAttenuation(CURRENT_PIN, ADC_11db);
  analogSetPinAttenuation(VOLTAGE_PIN, ADC_11db);

  prefs.begin("solar", false);
  zeroCurrentADC = prefs.getFloat("zero", 1.25f);
  Serial.printf("Stored current zero: %.4f V\n", zeroCurrentADC);
  Serial.println("With NO current flowing, send z to calibrate ACS712.");

  httpsEnabled = String(SERVER_URL).startsWith("https://");
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  if (httpsEnabled) configTime(0, 0, "pool.ntp.org", "time.google.com");
  Serial.println("Connecting to Wi-Fi...");
}
void loop() {
  if(Serial.available() && Serial.read() == 'z') calibrateZero();
  checkWiFi();
  if (millis() - lastSample < SAMPLE_MS) { delay(10); return; }
  lastSample = millis();

  float humidity = dht.readHumidity();
  float temperature = dht.readTemperature();
  float current = readPanelCurrent();
  float voltage = readPanelVoltage();
  Serial.printf("T: %.2f C | RH: %.2f %% | I: %.3f A | V: %.3f V | P: %.3f W\n",
                temperature, humidity, current, voltage, current * voltage);
  if(WiFi.status() == WL_CONNECTED) {
    Serial.print("IP: "); Serial.println(WiFi.localIP());
    Serial.printf("RSSI: %d dBm\n", WiFi.RSSI());
  }
  sendReading(temperature, humidity, current, voltage);
}
