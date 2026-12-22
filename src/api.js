const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");
let csrfToken = "";

async function readResponse(response, includeMeta = false) {
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new CustomEvent("staff-session-expired"));
    const error = new Error(body?.error?.message || `Request failed (${response.status}).`);
    error.code = body?.error?.code;
    error.status = response.status;
    throw error;
  }
  return includeMeta ? body : body?.data ?? null;
}
async function ensureCsrf() {
  if (csrfToken) return csrfToken;
  const data = await readResponse(await fetch(`${API_BASE_URL}/auth/csrf`, { credentials: "include", headers: { "X-Portal": "staff" } }));
  csrfToken = data?.csrfToken || "";
  if (!csrfToken) throw new Error("The server did not provide a CSRF token.");
  return csrfToken;
}
async function request(path, { method = "GET", body, headers = {}, retryCsrf = true, includeMeta = false, cache } = {}) {
  const options = { method, credentials: "include", headers: { "X-Portal": "staff", ...headers }, ...(cache ? { cache } : {}) };
  if (body instanceof FormData) options.body = body;
  else if (body !== undefined) { options.headers["Content-Type"] = "application/json"; options.body = JSON.stringify(body); }
  const isMutation = !new Set(["GET", "HEAD", "OPTIONS"]).has(method);
  if (isMutation) {
    try {
      options.headers["X-CSRF-Token"] = await ensureCsrf();
    } catch (error) {
      error.requestSent = false;
      throw error;
    }
  }
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch (error) {
    error.requestSent = true;
    throw error;
  }
  if (response.status === 403 && retryCsrf && !new Set(["GET", "HEAD", "OPTIONS"]).has(method)) {
    const body = await response.clone().json().catch(() => null);
    if (body?.error?.code !== "CSRF_INVALID") return readResponse(response, includeMeta);
    csrfToken = "";
    await ensureCsrf();
    return request(path, { method, body, headers, retryCsrf: false, includeMeta, cache });
  }
  return readResponse(response, includeMeta);
}
export async function loginStaff(loginId, password) {
  await ensureCsrf();
  const data = await request("/auth/login", { method: "POST", body: { loginId, password, portal: "staff" } });
  csrfToken = data.csrfToken || csrfToken;
  return data;
}
export async function getCurrentStaff() { return request("/auth/me"); }
export async function getStaffProfilePhoto() {
  const response = await fetch(`${API_BASE_URL}/users/me/photo`, { credentials: "include", headers: { "X-Portal": "staff" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Your profile photo could not be loaded.");
  return URL.createObjectURL(await response.blob());
}
export async function saveStaffProfilePhoto(file) { const body = new FormData(); body.append("photo", file, file.name || "profile-photo.jpg"); return request("/users/me/photo", { method: "PUT", body }); }
export async function removeStaffProfilePhoto() { return request("/users/me/photo", { method: "DELETE" }); }
export async function getSupportContact() { return request("/support/contact"); }
export async function getStaffAttendancePhoto(attendanceId) {
  const response = await fetch(`${API_BASE_URL}/attendance/${encodeURIComponent(attendanceId)}/photo`, { credentials: "include", headers: { "X-Portal": "staff" } });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message || "Attendance photo could not be loaded.");
  }
  return URL.createObjectURL(await response.blob());
}
export async function getMySupportTickets() { return request("/support/mine"); }
export async function createSupportTicket(values, screenshot) { const body = new FormData(); Object.entries(values).forEach(([key, value]) => body.append(key, value)); if (screenshot) body.append("screenshot", screenshot, screenshot.name); return request("/support", { method: "POST", body }); }
export async function getSupportAttachment(path) { const response = await fetch(`${API_BASE_URL}${path}`, { credentials: "include", headers: { "X-Portal": "staff" } }); if (!response.ok) throw new Error("The screenshot could not be loaded."); return URL.createObjectURL(await response.blob()); }
export async function logoutStaff() { try { await request("/auth/logout", { method: "POST" }); } finally { csrfToken = ""; } }
export async function getAll(path, limit = 100) {
  let page = 1, pages = 1, items = [];
  do {
    const result = await request(`${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=${limit}`, { includeMeta: true });
    items = items.concat(Array.isArray(result?.data) ? result.data : []);
    pages = result?.pagination?.pages || 1;
    page += 1;
  } while (page <= pages);
  return items;
}
export const staffApi = { request, getAll };
