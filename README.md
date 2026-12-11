# Wireless solar panel monitoring — ESP32 + MERN

Complete single-node prototype: four measured parameters (ambient temperature,
humidity, panel DC current and voltage), calculated DC power, Wi-Fi RSSI,
MongoDB storage and React dashboard. No LoRa, extra ESP32 or external antenna needed.
A 2.4 GHz Wi-Fi network must reach the outdoor node. No internet needed if the
server is reachable over the local network; internet needed for remote cloud access.

## Hardware assumptions and safety

ESP32 DevKit V1 (classic ESP32-WROOM-32), DHT11 3.3V-compatible, ACS712 5A 5V module,
a low-voltage DC solar panel with maximum cold-weather open-circuit voltage <=25V
and prospective current safely within the 5A sensor/module/load/wiring ratings.
Do not use on mains, high-voltage arrays, or battery circuits with uncontrolled
fault current. Check datasheets and actual panel ratings first. Use appropriately
rated DC load and wiring, a suitable fuse, and isolate/cover panel during wiring.
A 12V panel's open-circuit voltage can be considerably higher than 12V.
Do not put the panel voltage directly into any ESP32 pin. Power the ESP32 via USB
power bank for a first demonstration, not directly from the solar panel.
Verify that the ESP32 board's VIN/5V pin provides USB 5V before powering ACS712
from it; alternatively use a regulated 5V supply with a common signal ground.
Do not connect two independent 5V supplies together.
Mount board in weather-resistant non-metallic enclosure, keep antenna away from
metal, and put DHT sensor in a ventilated radiation shield out of direct sunlight.

## Pin-by-pin wiring

| Component terminal | Connection |
|---|---|
| DHT VCC | ESP32 3V3 |
| DHT GND | ESP32 GND |
| DHT OUT | GPIO4 (10k pull-up to 3V3 if bare sensor) |
| ACS712 VCC | Regulated 5V |
| ACS712 GND | ESP32 GND |
| ACS712 OUT | 10k resistor to GPIO34; another 10k from GPIO34 to GND |
| ACS712 IP+ | Solar panel positive |
| ACS712 IP- | Rated DC load positive |
| DC load negative | Solar negative |
| Solar positive | 100k resistor to GPIO35 |
| GPIO35 | 10k resistor to solar negative, plus 100nF capacitor to solar negative |
| Solar negative | ESP32 GND for voltage measurement |
| ESP32 USB | 5V USB power bank |

Use 1% resistors. Add optional 100nF from GPIO34 to GND for ADC noise filtering.
Verify analog voltages with a multimeter before connecting the ADC wires.
The ACS712 current conductor terminals IP+/IP- are distinct from its supply/output
pins. The current sensor must be in SERIES with the load, voltage divider ACROSS
the panel. Never short the panel to measure its operating current.

Wiring sketch:
- Panel+ -> appropriate fuse -> ACS712 IP+ -> IP- -> load+; load- -> panel-
- Panel+ -> 100k -> GPIO35 -> 10k -> panel-/GND. Capacitor across bottom resistor.
- ACS712 OUT -> 10k -> GPIO34 -> 10k -> GND.
- DHT OUT -> GPIO4, DHT VCC -> 3V3, DHT GND -> GND.
- Common signal GND includes solar negative. Do not ground an unknown floating
  high-voltage or mains-connected source with this design.

Voltage: Vpanel = 11 * Vadc. At 25V, ADC input is 2.273V nominal.
Current: I = (Vadc - measured zero) / 0.0925 for a 5A ACS712 and equal dividers.
For 20A or 30A versions, hardware range and validation need revisiting;
typical pre-divider sensitivities are 0.100 and 0.066 V/A respectively.
DHT11 measures ambient temperature, not panel surface temperature.

## 1. Local software

Install Arduino IDE 2, Node.js 22.12+ (LTS recommended), and either local
MongoDB Community Server (running as a service) or MongoDB Atlas.
In Arduino IDE, install the Espressif ESP32 board package; select "ESP32 Dev Module".
Install Adafruit "DHT sensor library" and "Adafruit Unified Sensor".
The other firmware libraries are included in the ESP32 board package.

Extract this ZIP. Open a terminal in SolarMonitor:
```powershell
npm install
Copy-Item .env.example .env
```
Linux/macOS: cp .env.example .env

Edit .env. Use your actual MongoDB connection string and a unique secret of at
least 16 characters. For a local database:
MONGODB_URI=mongodb://127.0.0.1:27017/solar_monitor
PORT=5000
DEVICE_API_KEY=your-unique-secret

Atlas: create a database user limited to the intended database, allow your
server's egress IP in Network Access, and replace URI with your Atlas driver
connection string. Never expose MongoDB directly to the internet.

Start backend:
```powershell
npm run dev:api
```
In a second terminal:
```powershell
npm run dev:ui
```
Open http://localhost:5173. Check http://localhost:5000/api/health.

To test the dashboard before wiring, in a third terminal:
```powershell
npm run simulate
```
Choose SIMULATED_01 in dashboard. These samples are stored separately from
SOLAR_01. Stop simulator with Ctrl+C.

## 2. Firmware

Run ipconfig on Windows, and copy the IPv4 address of your Wi-Fi adapter
(e.g. 192.168.1.10). Start the API and ensure ESP32 and laptop are on a reachable
same LAN/subnet. Guest/hostel networks may block device-to-device traffic;
test using a 2.4GHz phone hotspot with both devices connected, if available.
Use a trusted private LAN for the HTTP prototype; allow TCP port 5000 in your
laptop firewall on that trusted network only. No router port forwarding is needed.
The laptop must stay on and awake for a local backend.

Copy firmware/SolarMonitor/config.h to config.local.h in the same folder.
Edit WIFI_SSID, WIFI_PASSWORD, SERVER_URL and DEVICE_API_KEY; use the exact secret
from .env. For local access: http://YOUR_LAPTOP_IPV4:5000/api/readings.
Do not use localhost for ESP32. Open SolarMonitor.ino, choose correct board, COM
port, upload. Open Serial Monitor at 115200 baud.

Calibration: power the sensor electronics with the panel/load current confirmed
zero, then type z in Serial Monitor and send. The zero offset is saved in ESP32
nonvolatile memory. Connect the rated load, compare voltage/current to a trusted
meter at several operating points and adjust VOLTAGE_GAIN / CURRENT_GAIN in code.
Repeat zero calibration if supply or sensor changes. Small near-zero currents
may be noisy; near-zero panel voltage may be inaccurate because of ESP32's ADC
lower measurement range. The ACS712 is ratiometric and supply variation matters.
Do not expect laboratory accuracy without calibration and error testing.

Check serial output: 201 means inserted into MongoDB. 401 means wrong key,
400 means malformed/out-of-range reading, negative response means connectivity
or TLS error. Disconnect USB from laptop and power board by USB power bank.
At panel location test RSSI and successful HTTP uploads. Aim for -70 dBm or
better, but verify actual packet reception (walls/floors limit Wi-Fi).

## 3. Cloud deployment (optional)

Deploy this Node repository as one web service (e.g. Render or another Node host)
with MongoDB Atlas, so laptop and ESP32 need not be on the same Wi-Fi.
Build command: npm install && npm run build
Start command: npm start
Set MONGODB_URI and DEVICE_API_KEY via the host environment settings; use provider
PORT if provided. The server serves the built React dashboard at '/'.
Open your deployed HTTPS URL in any browser.

ESP32: use https://YOUR_HOST/api/readings and place the appropriate trusted root
CA PEM for that host's TLS certificate chain in ROOT_CA in config.local.h.
Confirm the certificate chain from a trustworthy CA/provider source. Firmware
synchronizes time with NTP; it refuses HTTPS if CA/time are missing.
Do not disable certificate verification. Host must allow requests from the
ESP32 Wi-Fi internet connection. Note that server idle/sleep behavior may
introduce upload failures. Use an always-on host for reliable logging.

Write requests require x-device-key; GET/dashboard data is intentionally
read-only but public on a publicly deployed service. If readings must be
private, add user login/access control or deploy within an authenticated network
before exposing it. Do not use the device key in React.

## 4. API and data

POST /api/readings, Content-Type application/json, x-device-key header
```json
{"deviceId":"SOLAR_01","temperature":28,"humidity":52,"current":1.5,"voltage":18,"rssi":-65}
```
Server computes signed DC power = voltage * current and stores MongoDB
timestamps. Sensor failures are null, not fake zeros.
GET /api/readings?deviceId=SOLAR_01&limit=120 (oldest to newest)
GET /api/readings/latest?deviceId=SOLAR_01
GET /api/health

Dashboard shows latest values, 120 readings (about 10 minutes at 5s interval),
individual trend charts, stale status and CSV export. MongoDB retains all
records until explicitly deleted; 17,280/day at 5 seconds. Plan retention
and aggregation for prolonged monitoring. This version logs server receipt
times and does not backfill samples lost during Wi-Fi outages. If offline
buffering or accurate sample timestamps are required, extend firmware with
a timestamped local queue and deduplication.
Do not claim communication range or sensor accuracy until measured.

## 5. Verification

npm test runs dependency-free API validation tests. The simulator verifies the
HTTP/database/dashboard chain once MongoDB and Node dependencies are operational.
Physical firmware, actual radio coverage and electrical measurements require
your real hardware. References:
- https://docs.espressif.com/projects/arduino-esp32/en/latest/api/adc.html
- https://www.allegromicro.com/-/media/files/datasheets/acs712-datasheet.pdf
