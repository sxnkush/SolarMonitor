export function validateReading(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Expected JSON object");
  if (typeof body.deviceId !== "string" || !/^[A-Za-z0-9_-]{1,32}$/.test(body.deviceId)) throw new Error("Invalid deviceId");
  const required = (key, min, max, nullable = false) => {
    const value = body[key];
    if (nullable && value === null) return null;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error("Invalid " + key);
    return value;
  };
  const temperature = required("temperature", -40, 85, true);
  const humidity = required("humidity", 0, 100, true);
  const current = required("current", -5.5, 5.5, true);
  const voltage = required("voltage", 0, 27, true);
  const rssi = required("rssi", -127, 0);
  const power = current === null || voltage === null ? null : Number((current * voltage).toFixed(3));
  return {deviceId:body.deviceId, temperature, humidity, current, voltage, rssi, power};
}
