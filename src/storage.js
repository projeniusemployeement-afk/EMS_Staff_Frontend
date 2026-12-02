export function readStoredValue(key, fallback) {
  try {
    const value = window.localStorage.getItem(`staff-portal-${key}`);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}
export function saveStoredValue(key, value) {
  try {
    window.localStorage.setItem(`staff-portal-${key}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
