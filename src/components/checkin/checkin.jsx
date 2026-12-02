import { useEffect, useRef, useState } from "react";
import "./checkin.css";
import { localDateKey } from "../../dateTime.js";
import { checkinErrorMessage, geolocationErrorMessage, normalizeBrowserLocation } from "./locationValidation.js";

export default function Checkin({ records = [], onCheckin, onLoadToday, onLoadCheckInEligibility }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const runningRef = useRef(false);
  const mountedRef = useRef(false);
  const [clock, setClock] = useState(new Date());
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [todayRecord, setTodayRecord] = useState(undefined);
  const [todayLoading, setTodayLoading] = useState(Boolean(onLoadToday));
  const [todayUnavailable, setTodayUnavailable] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [capturedLocation, setCapturedLocation] = useState(null);
  const [eligibility, setEligibility] = useState(null);
  const todayKey = localDateKey(new Date());
  const existingRecord = todayRecord === undefined ? records.find(record => record.date === todayKey) : todayRecord;

  useEffect(() => {
    mountedRef.current = true;
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
      stopStream();
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!onLoadToday) return undefined;
    setTodayLoading(true);
    onLoadToday().then(record => { if (active) { setTodayRecord(record || null); setTodayUnavailable(false); } })
      .catch(() => { if (active) { setTodayUnavailable(true); setError("Today’s attendance status could not be confirmed. Refresh it before checking in."); } })
      .finally(() => { if (active) setTodayLoading(false); });
    return () => { active = false; };
  }, [onLoadToday, todayKey]);
  useEffect(() => {
    let active = true;
    if (!onLoadCheckInEligibility) return undefined;
    const refreshEligibility = () => onLoadCheckInEligibility()
      .then(value => {
        if (!active) return;
        setEligibility(value);
        if (value?.date !== todayKey) return;
        const checkedInStatuses = ["Present", "Grace Time", "Delayed"];
        setTodayRecord(current => {
          if (value.checkInOpen) return current && checkedInStatuses.includes(current.status) ? current : null;
          if (value.status === "Leave" || value.status === "Absent" || ["Holiday", "Non-working day", "Not Configured", "Deadline Not Configured"].includes(value.status)) {
            if (checkedInStatuses.includes(current?.status) && value.status !== "Leave") return current;
            return { date: value.date, status: value.status, checkin: value.checkin || "", checkout: value.checkout || "" };
          }
          if (checkedInStatuses.includes(value.status) && !checkedInStatuses.includes(current?.status)) return { date: value.date, status: value.status, checkin: value.checkin || "", checkout: value.checkout || "" };
          return current;
        });
      })
      .catch(() => { if (active) setEligibility(null); });
    refreshEligibility();
    const timer = window.setInterval(refreshEligibility, 30000);
    window.addEventListener("focus", refreshEligibility);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refreshEligibility); };
  }, [onLoadCheckInEligibility, todayKey]);

  function stopStream() {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }
  function requestLocation() {
    if (!navigator.geolocation) return Promise.reject(new Error("Location is not supported by this browser."));
    return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
      position => {
        try { resolve(normalizeBrowserLocation(position.coords, position.timestamp)); }
        catch (reason) { reject(reason); }
      },
      reason => reject(Object.assign(new Error(geolocationErrorMessage(reason)), { code: "GEOLOCATION_FAILED" })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    ));
  }
  async function waitForVideo(video) {
    await video.play();
    const started = Date.now();
    while (mountedRef.current && (!video.videoWidth || !video.videoHeight) && Date.now() - started < 5000) {
      await new Promise(resolve => window.setTimeout(resolve, 100));
    }
    if (!video.videoWidth || !video.videoHeight) throw new Error("The camera preview did not become ready. Please retry.");
  }
  async function startCheckin() {
    if (busy || runningRef.current || existingRecord || todayLoading || unknown) return;
    runningRef.current = true;
    setBusy(true);
    setError("");
    setStatus("Requesting camera and location access…");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera capture is not supported in this browser or page context.");
      const [cameraResult, locationResult] = await Promise.allSettled([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }),
        requestLocation()
      ]);
      if (cameraResult.status === "fulfilled") streamRef.current = cameraResult.value;
      if (cameraResult.status === "rejected") throw cameraResult.reason;
      if (locationResult.status === "rejected") throw locationResult.reason;
      const stream = cameraResult.value;
      const location = locationResult.value;
      if (!mountedRef.current) { stream.getTracks().forEach(track => track.stop()); return; }
      streamRef.current = stream;
      setStatus("Camera and location are ready. Position yourself and capture a photo.");
      const video = videoRef.current;
      if (!video) throw new Error("Camera preview is unavailable. Please retry.");
      video.srcObject = stream;
      await waitForVideo(video);
      setCapturedLocation(location);
      setStatus("Camera preview is ready.");
      return;
    } catch (reason) {
      stopStream();
      setStatus("");
      if (reason?.name === "NotAllowedError" || reason?.name === "SecurityError") setError("Camera permission was denied. Allow camera access in browser settings, then retry.");
      else if (reason?.name === "NotFoundError") setError("No camera is available on this device.");
      else if (reason?.code === "GEOLOCATION_FAILED") setError(reason.message);
      else setError(reason?.message || "Check-in could not be completed. Please retry.");
    } finally {
      runningRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }
  async function capturePhoto() {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setError("Photo capture is unavailable in this browser."); return; }
    context.drawImage(video, 0, 0);
    try { const photo = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The photo could not be captured.")), "image/jpeg", 0.82)); setCapturedPhoto(URL.createObjectURL(photo)); setCapturedBlob(photo); stopStream(); setStatus("Review your photo, then confirm it."); }
    catch (reason) { setError(reason.message); }
  }
  const [capturedBlob, setCapturedBlob] = useState(null);
  async function confirmPhoto() {
    if (!capturedBlob || !capturedLocation || busy) return;
    setBusy(true); setError(""); setStatus("Submitting attendance securely…");
    try {
      const outcome = await onCheckin?.({ photo: capturedBlob, location: capturedLocation });
      if (outcome?.existing) { setTodayRecord(outcome.existing); setStatus(""); return; }
      if (!outcome?.ok) {
        setUnknown(Boolean(outcome?.unknown));
        if (["CHECK_IN_CLOSED", "ON_APPROVED_LEAVE"].includes(outcome?.error?.code)) {
          const [confirmedRecord, policy] = await Promise.all([onLoadToday?.(), onLoadCheckInEligibility?.()]);
          if (confirmedRecord !== undefined) setTodayRecord(confirmedRecord || null);
          if (policy) setEligibility(policy);
        }
        setError(outcome?.unknown ? "The server response was lost. Refresh attendance status before trying again." : outcome?.error?.code === "CHECK_IN_CLOSED" ? "You have been marked absent. Check-in is no longer available for today." : outcome?.error?.code === "ON_APPROVED_LEAVE" ? "You are on approved leave today." : checkinErrorMessage(outcome?.error || new Error(outcome?.message)));
        setStatus("");
        return;
      }
      setTodayRecord(outcome.record || null);
      if (capturedPhoto) URL.revokeObjectURL(capturedPhoto);
      setCapturedPhoto(null); setCapturedBlob(null); setCapturedLocation(null);
      setStatus("");
    } catch (reason) {
      stopStream();
      setStatus("");
      if (reason?.name === "NotAllowedError" || reason?.name === "SecurityError") setError("Camera permission was denied. Allow camera access in browser settings, then retry.");
      else if (reason?.name === "NotFoundError") setError("No camera is available on this device.");
      else if (reason?.code === "GEOLOCATION_FAILED") setError(reason.message);
      else if (/location/i.test(reason?.message || "") || reason?.code?.startsWith("LOCATION_")) setError(reason.message);
      else setError(reason?.message || "Check-in could not be completed. Please retry.");
    } finally {
      runningRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }
  async function refreshStatus() {
    if (!onLoadToday) return;
    setTodayLoading(true);
    try { const [record, policy] = await Promise.all([onLoadToday(), onLoadCheckInEligibility?.()]); setTodayRecord(record || null); if (policy) setEligibility(policy); setUnknown(false); setTodayUnavailable(false); setError(record ? "" : "No check-in is currently recorded. You can try again."); }
    catch { setTodayUnavailable(true); setError("Attendance status could not be refreshed. Try again in a moment."); }
    finally { setTodayLoading(false); }
  }

  return <section className="staff-checkin">
    <header className="portal-page-heading"><span className="portal-eyebrow">ATTENDANCE</span><h1>Check in</h1><p>Your browser will request camera and one-time location access after you start check-in.</p></header>
    <div className={`checkin-preview-frame${streamRef.current && !capturedPhoto ? " is-live" : ""}`}><video ref={videoRef} className="checkin-capture-video" playsInline muted /><div className="checkin-camera-frame" aria-hidden="true"><span>Position your face within the frame</span></div></div>
    {existingRecord && ["Present", "Grace Time", "Delayed"].includes(existingRecord.status) ? <article className="checkin-result"><span aria-hidden="true">✓</span><h2>You’re checked in</h2><p>{existingRecord.checkin || "Recorded by server"} · {existingRecord.status}</p><p className="checkin-limit">The server saved the official time and attendance record.</p><a href="/attendance" data-app-link>View attendance</a></article> : <div className="checkin-auto-card">
      <div className="checkin-auto-time"><span className="portal-eyebrow">TODAY · DEVICE TIME</span><strong>{clock.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</strong><b>{clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</b><small>Official attendance time and status are determined by the server.</small></div>
      <div className="checkin-auto-action"><span className="portal-eyebrow">SECURE ATTENDANCE</span><h2>Ready to start your workday?</h2><p>Start check-in to allow camera and location access. Review and confirm your photo before it is submitted.</p>
        {error && <div className="checkin-error" role="alert"><p>{error}</p>{unknown && <button type="button" className="checkin-retry" onClick={refreshStatus} disabled={todayLoading}>{todayLoading ? "Refreshing…" : "Refresh attendance status"}</button>}</div>}
        {todayLoading ? <p role="status">Checking today’s attendance…</p> : todayUnavailable || !eligibility ? <button type="button" className="portal-button-secondary" onClick={refreshStatus}>Refresh attendance status</button> : existingRecord?.status === "Absent" || eligibility.status === "Absent" ? <p role="status">You have been marked absent. Check-in is no longer available for today.</p> : existingRecord?.status === "Leave" || eligibility.status === "Leave" ? <p role="status">You are on approved leave today.</p> : eligibility.status === "Holiday" ? <p role="status">Check-in is unavailable today{eligibility.holidayTitle ? `: ${eligibility.holidayTitle}` : " because of a company holiday."}</p> : eligibility.status === "Non-working day" ? <p role="status">Check-in is unavailable on this configured non-working day.</p> : eligibility.status === "Not Configured" ? <p role="status">Working days are not configured for this month. Contact your administrator.</p> : eligibility.status === "Deadline Not Configured" ? <p role="status">Your organization has not configured a check-in deadline. Contact your administrator.</p> : <>{!streamRef.current && !capturedPhoto && <button type="button" className="portal-button-primary" onClick={startCheckin} disabled={busy || unknown || !eligibility.checkInOpen}>{busy ? "Please wait..." : "Check In"}</button>}{!eligibility.checkInOpen && !streamRef.current && <p role="status">Check-in is unavailable until today’s attendance status is confirmed.</p>}{streamRef.current && <button type="button" className="portal-button-primary" onClick={capturePhoto}>Capture Photo</button>}{capturedPhoto && <><img className="checkin-photo-review" src={capturedPhoto} alt="Captured check-in"/><button type="button" className="portal-button-secondary" onClick={() => { URL.revokeObjectURL(capturedPhoto); setCapturedPhoto(null); setCapturedBlob(null); setStatus("Camera preview is ready."); stopStream(); startCheckin(); }}>Retake Photo</button><button type="button" className="portal-button-primary" onClick={confirmPhoto} disabled={busy}>Confirm Photo</button></>}</>}
        {status && <p className="checkin-location-state" role="status" aria-live="polite">{status}</p>}
      </div>
    </div>}
    <p className="portal-disclaimer">Location is captured once and does not prove workplace presence. Your photo is optimized and stored in private photo storage; only its secure reference is stored with the attendance record.</p>
  </section>;
}
