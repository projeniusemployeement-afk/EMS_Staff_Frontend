export function parseClockSeconds(value) {
  if (typeof value !== "string") return null;
  const time12 = value.trim().match(/^(1[0-2]|0?[1-9]):([0-5]\d)(?::([0-5]\d))?\s*(AM|PM)$/i);
  if (time12) {
    const hour = Number(time12[1]) % 12 + (time12[4].toUpperCase() === "PM" ? 12 : 0);
    return hour * 3600 + Number(time12[2]) * 60 + Number(time12[3] || 0);
  }
  const time24 = value.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
  if (!time24) return null;
  return Number(time24[1]) * 3600 + Number(time24[2]) * 60 + Number(time24[3] || 0);
}
export function attendanceStatusFromTime(value) {
  const seconds = parseClockSeconds(value);
  if (seconds === null) return null;
  if (seconds < 10 * 3600 + 30 * 60) return "Present";
  if (seconds <= 10 * 3600 + 35 * 60) return "Grace Time";
  return "Delayed";
}
export function monthlyPenalty(delayedArrivals) {
  return Math.floor(Math.max(0, Number(delayedArrivals) || 0) / 2) * 0.5;
}
export function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= monthDays[month - 1];
}
function normalizeLocation(location) {
  if (!location || typeof location !== "object" || Array.isArray(location)) return null;
  const {
    latitude,
    longitude,
    accuracyMeters,
    capturedAt
  } = location;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return null;
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;
  if (!Number.isFinite(accuracyMeters) || accuracyMeters < 0) return null;
  if (typeof capturedAt !== "string" || !Number.isFinite(Date.parse(capturedAt))) return null;
  return {
    ...location,
    latitude,
    longitude,
    accuracyMeters,
    capturedAt
  };
}
function normalizeAttendanceRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  if (!isDateKey(record.date) || parseClockSeconds(record.checkin) === null) return null;
  const normalized = {
    ...record,
    status: attendanceStatusFromTime(record.checkin)
  };
  if (record.checkout === "" || record.checkout == null || parseClockSeconds(record.checkout) === null) normalized.checkout = "";
  if (record.location !== undefined) {
    const location = normalizeLocation(record.location);
    if (location) normalized.location = location;else delete normalized.location;
  }
  return normalized;
}
function mergeAttendanceRecords(recordsForDate) {
  const sorted = [...recordsForDate].sort((a, b) => parseClockSeconds(a.checkin) - parseClockSeconds(b.checkin));
  const canonical = {
    ...sorted[0]
  };
  for (const record of sorted.slice(1)) {
    for (const [key, value] of Object.entries(record)) {
      if (["date", "checkin", "status", "checkout", "location"].includes(key)) continue;
      if (canonical[key] == null || canonical[key] === "") canonical[key] = value;
    }
    if (!canonical.location && record.location) canonical.location = record.location;
    if (!canonical.photo && record.photo) canonical.photo = record.photo;
    const existingCheckout = parseClockSeconds(canonical.checkout);
    const candidateCheckout = parseClockSeconds(record.checkout);
    if (candidateCheckout !== null && (existingCheckout === null || candidateCheckout > existingCheckout)) canonical.checkout = record.checkout;
  }
  canonical.status = attendanceStatusFromTime(canonical.checkin);
  return canonical;
}
export function normalizeAttendanceRecords(value) {
  if (!Array.isArray(value)) return [];
  const byDate = new Map();
  for (const candidate of value) {
    const record = normalizeAttendanceRecord(candidate);
    if (!record) continue;
    const group = byDate.get(record.date) || [];
    group.push(record);
    byDate.set(record.date, group);
  }
  return [...byDate.values()].map(mergeAttendanceRecords).sort((a, b) => b.date.localeCompare(a.date));
}
export function addAttendanceRecord(records, candidate) {
  const current = normalizeAttendanceRecords(records);
  const incoming = normalizeAttendanceRecords([candidate])[0];
  if (!incoming || current.some(record => record.date === incoming.date)) {
    return {
      records: current,
      changed: false
    };
  }
  return {
    records: normalizeAttendanceRecords([...current, incoming]),
    changed: true
  };
}
export function recordCheckout(records, date, time) {
  const current = normalizeAttendanceRecords(records);
  if (!isDateKey(date) || parseClockSeconds(time) === null) return {
    records: current,
    changed: false
  };
  const existing = current.find(record => record.date === date);
  if (!existing || existing.checkout) return {
    records: current,
    changed: false
  };
  return {
    records: current.map(record => record.date === date ? {
      ...record,
      checkout: time
    } : record),
    changed: true
  };
}
export function normalizeEmployee(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (typeof value.name !== "string" || !value.name.trim()) return null;
  if (typeof value.id !== "string" || !value.id.trim()) return null;
  return {
    ...value,
    name: value.name.trim(),
    id: value.id.trim()
  };
}
export function normalizeLeaveRequests(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(request => request && typeof request === "object" && !Array.isArray(request) && typeof request.type === "string" && request.type.trim() && isDateKey(request.start) && isDateKey(request.end) && request.end >= request.start && typeof request.reason === "string" && request.reason.trim() && typeof request.status === "string" && request.status.trim());
}
export function normalizeNotifications(value, fallback = []) {
  if (!Array.isArray(value)) return fallback;
  return value.filter(item => item && typeof item === "object" && !Array.isArray(item) && (typeof item.id === "string" || typeof item.id === "number") && typeof item.title === "string" && typeof item.body === "string" && typeof item.time === "string" && typeof item.kind === "string" && typeof item.read === "boolean");
}
