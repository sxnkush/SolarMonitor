#pragma once
// Copy this file to config.local.h, then edit config.local.h.
// config.local.h is excluded from version control.
const char* WIFI_SSID = "YOUR_2_4_GHZ_WIFI";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* SERVER_URL = "http://192.168.1.10:5000/api/readings";
const char* DEVICE_API_KEY = "replace-this-with-a-long-random-secret";
const char* DEVICE_ID = "SOLAR_01";
// For HTTPS deployment, paste the trusted CA certificate (PEM) for your
// hosting service here. Do not paste the private key. Never disable TLS verification.
const char* ROOT_CA = R"PEM()PEM";
