export const MAX_LOCATION_ACCURACY_METERS = 10000;

export function normalizeBrowserLocation(coords, timestamp, now = Date.now()) {
  const latitude = coords?.latitude;
  const longitude = coords?.longitude;
  const accuracyMeters = coords?.accuracy;
  const capturedAtMs = timestamp;
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw Object.assign(new Error("The browser returned an invalid latitude. Retry location capture."), { code: "INVALID_LOCATION_LATITUDE" });
  }
  if (typeof longitude !== "number" || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw Object.assign(new Error("The browser returned an invalid longitude. Retry location capture."), { code: "INVALID_LOCATION_LONGITUDE" });
  }
  if (typeof accuracyMeters !== "number" || !Number.isFinite(accuracyMeters) || accuracyMeters < 0 || accuracyMeters > MAX_LOCATION_ACCURACY_METERS) {
    throw Object.assign(new Error("Location accuracy is unavailable or exceeds 10,000 meters. Move to a place with a clearer GPS signal and retry."), { code: "LOCATION_ACCURACY_INVALID" });
  }
  if (typeof capturedAtMs !== "number" || !Number.isFinite(capturedAtMs) || capturedAtMs > now + 30000 || now - capturedAtMs > 10 * 60 * 1000) {
    throw Object.assign(new Error("The location reading is missing or older than 10 minutes. Refresh location and retry."), { code: "LOCATION_STALE" });
  }
  return { latitude, longitude, accuracyMeters, capturedAt: new Date(capturedAtMs).toISOString() };
}

export function checkinErrorMessage(error) {
  switch (error?.code) {
    case "LOCATION_ACCURACY_INVALID":
      return "Location accuracy is unavailable or exceeds 10,000 meters. Move to a place with a clearer GPS signal and retry.";
    case "LOCATION_STALE":
      return "The location reading is missing or older than 10 minutes. Refresh location and retry.";
    case "INVALID_LOCATION_LATITUDE":
    case "INVALID_LOCATION_LONGITUDE":
      return "The browser returned invalid coordinates. Refresh location and retry.";
    case "PHOTO_REQUIRED":
    case "INVALID_PHOTO":
      return error.message || "The check-in photo is invalid. Capture it again and retry.";
    case "EMPLOYEE_LINK_REQUIRED":
      return error.message || "Your staff account is not linked to an employee profile. Contact an administrator.";
    case "ALREADY_CHECKED_IN":
      return "Today's check-in already exists. Its saved time and status are being refreshed.";
    default:
      if (error?.status >= 400 && error.status < 500) return error.message || "The check-in details could not be validated. Review the photo and location, then try again.";
      return "The check-in request could not be completed.";
  }
}

export function geolocationErrorMessage(error) {
  if (error?.code === 1) return "Location permission was denied. Allow location access in your browser settings, then retry.";
  if (error?.code === 2) return "Your device could not determine a location. Check location services and retry.";
  if (error?.code === 3) return "The location request timed out. Try again where your device has a clearer signal.";
  return "The browser could not retrieve your location. Please retry.";
}
