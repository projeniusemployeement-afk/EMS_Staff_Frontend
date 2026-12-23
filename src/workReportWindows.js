const INDIA_TIME_ZONE = "Asia/Kolkata";

export function getIndiaClock(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: INDIA_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now).map(part => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, seconds: Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second) };
}

function displayTime(value) {
  if (!/^\d{2}:[0-5]\d$/.test(value || "")) return "an administrator-configured time";
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

export function getWorkReportWindow(type, workDate, submittedAt, now = new Date(), configuration = null) {
  if (submittedAt) return { canSubmit: false, message: `Already submitted at ${new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: INDIA_TIME_ZONE }).format(new Date(submittedAt))} IST.` };
  const current = getIndiaClock(now);
  if (workDate !== current.date) return { canSubmit: false, message: "Updates can only be submitted for today's report." };
  if (!configuration) return { canSubmit: false, message: "Submission timings are unavailable. Refresh the page and try again." };
  const prefix = type === "morning" ? "morningUpdate" : type === "evening" ? "eveningUpdate" : null;
  if (!prefix) throw new TypeError("Work report update type must be morning or evening.");
  if (!configuration[`${prefix}Enabled`]) return { canSubmit: false, message: `${type === "morning" ? "Morning" : "Evening"} submissions are disabled by your administrator.` };
  const start = configuration[`${prefix}StartTime`], end = configuration[`${prefix}EndTime`];
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end || "") || start >= end) return { canSubmit: false, message: "Submission timing has not been configured correctly. Contact your administrator." };
  const secondsFor = time => { const [hour, minute] = time.split(":").map(Number); return hour * 3600 + minute * 60; };
  const startSeconds = secondsFor(start), endSeconds = secondsFor(end) + 59;
  const label = type === "morning" ? "Morning" : "Evening";
  if (current.seconds < startSeconds) return { canSubmit: false, message: `${label} submission opens at ${displayTime(start)} IST.` };
  if (current.seconds > endSeconds) return { canSubmit: false, message: `${label} submission window has closed (${displayTime(end)} IST).` };
  return { canSubmit: true, message: `${label} submission window is open: ${displayTime(start)}–${displayTime(end)} IST.` };
}

export function getWorkReportSubmissionStatus(type, workDate, submittedAt, now = new Date(), configuration = null) {
  if (submittedAt) return "Submitted";
  const prefix = type === "morning" ? "morningUpdate" : type === "evening" ? "eveningUpdate" : null;
  if (!prefix) throw new TypeError("Work report update type must be morning or evening.");
  if (!configuration) return "Not Submitted";
  const start = configuration[`${prefix}StartTime`];
  const end = configuration[`${prefix}EndTime`];
  if (!configuration[`${prefix}Enabled`] || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end || "") || start >= end) return "Not Submitted";
  const current = getIndiaClock(now);
  if (workDate < current.date) return "Window Closed";
  if (workDate > current.date) return "Not Submitted";
  const [hour, minute] = end.split(":").map(Number);
  const windowEnd = hour * 3600 + minute * 60 + 59;
  return current.seconds > windowEnd ? "Window Closed" : "Not Submitted";
}
