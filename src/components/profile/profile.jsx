import { useEffect, useRef, useState } from "react";
import { downloadEmployeeCard } from "./employeeIdCard.js";
import "./profile.css";

export default function Profile({ employee, onSaveProfilePhoto, onRemoveProfilePhoto }) {
  const videoRef = useRef(null), streamRef = useRef(null), fileRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const name = employee?.name || "Staff member";
  const initials = name.split(" ").map(part => part[0]).slice(0, 2).join("");
  const fields = [["Employee ID", employee?.id], ["Name", employee?.name], ["Department", employee?.department], ["Designation", employee?.designation], ["Date of Joining", employee?.joinedDate || "Not Provided"], ["Work email", employee?.email]];

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => setMessage("Camera preview could not start. Check camera permission and retry."));
    }
  }, [cameraOpen]);
  useEffect(() => () => streamRef.current?.getTracks().forEach(track => track.stop()), []);

  async function savePhoto(file) {
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) { setMessage("Choose a JPG, PNG, or WebP image."); return; }
    if (file.size > 8 * 1024 * 1024) { setMessage("Choose an image smaller than 8 MB."); return; }
    setBusy(true); setMessage("");
    try { await onSaveProfilePhoto?.(file); setMessage("Profile photo updated."); }
    catch (error) { setMessage(error.message || "Profile photo could not be saved."); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }
  async function openCamera() {
    setMessage("");
    if (!navigator.mediaDevices?.getUserMedia) { setMessage("Camera capture is not supported in this browser."); return; }
    try { streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }); setCameraOpen(true); }
    catch (error) { setMessage(error?.name === "NotAllowedError" ? "Camera permission was denied. Allow access in browser settings and retry." : "The camera could not be opened."); }
  }
  function closeCamera() { streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; setCameraOpen(false); }
  async function capturePhoto() {
    const video = videoRef.current;
    if (!video?.videoWidth) { setMessage("Wait for the camera preview, then capture again."); return; }
    const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .88));
    closeCamera();
    if (blob) await savePhoto(new File([blob], "profile-photo.jpg", { type: "image/jpeg" }));
  }
  async function removePhoto() {
    setBusy(true); setMessage("");
    try { await onRemoveProfilePhoto?.(); setMessage("Profile photo removed."); }
    catch (error) { setMessage(error.message || "Profile photo could not be removed."); }
    finally { setBusy(false); }
  }
  async function downloadCard() {
    setBusy(true); setMessage("");
    try { await downloadEmployeeCard({ employee, photoUrl: employee?.profilePhotoUrl }); }
    catch (error) { setMessage(error.message || "The employee ID card could not be generated. Please retry."); }
    finally { setBusy(false); }
  }

  return <section className="staff-profile">
    <header className="portal-page-heading"><span className="portal-eyebrow">YOUR DETAILS</span><h1>My profile</h1><p>Review the employee details associated with your account.</p></header>
    <article className="profile-hero">
      {employee?.profilePhotoUrl ? <img className="profile-avatar" src={employee.profilePhotoUrl} alt={`${name} profile`} /> : <div className="profile-avatar">{initials}</div>}
      <div className="profile-hero-copy"><span className="portal-eyebrow">STAFF PROFILE</span><h2>{name}</h2><p>{employee?.designation || "Role not provided"} · {employee?.department || "Department not provided"}</p></div>
      <div className="profile-actions"><button type="button" className="portal-button-secondary" disabled={busy} onClick={() => fileRef.current?.click()}>{employee?.profilePhotoUrl ? "Change Photo" : "Upload Photo"}</button><input ref={fileRef} className="profile-file-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => savePhoto(event.target.files?.[0])} /><button type="button" className="portal-button-secondary" disabled={busy} onClick={openCamera}>Capture Photo</button>{employee?.profilePhotoUrl && <button type="button" className="profile-remove-photo" disabled={busy} onClick={removePhoto}>Remove Photo</button>}</div>
    </article>
    {cameraOpen && <article className="portal-card profile-camera"><video ref={videoRef} playsInline muted aria-label="Profile photo camera preview" /><div><button className="portal-button-secondary" onClick={closeCamera}>Cancel</button><button className="portal-button-primary" onClick={capturePhoto}>Capture Photo</button></div></article>}
    {message && <p className="profile-message" role="status">{message}</p>}
    <article className="portal-card profile-details"><div><h2>Personal and work details</h2><p>Details are loaded from your Staff Portal account.</p></div><div className="profile-fields">{fields.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || "Not provided"}</strong></div>)}</div></article>
    <div className="profile-card-download"><button type="button" className="portal-button-primary" onClick={downloadCard} disabled={busy}>{busy ? "Preparing ID card…" : "Download ID Card"}</button></div>
    <p className="portal-disclaimer">Your profile photo is visible to your signed-in account and authorized administrators.</p>
  </section>;
}
