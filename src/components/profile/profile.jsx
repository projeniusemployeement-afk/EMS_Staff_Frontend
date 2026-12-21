import { useEffect, useRef, useState } from "react";
import { downloadEmployeeCard } from "./employeeIdCard.js";
import "./profile.css";

export default function Profile({ employee, onSaveProfilePhoto, onRemoveProfilePhoto }) {
  const videoRef = useRef(null), streamRef = useRef(null), fileRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [cropUrl, setCropUrl] = useState(""), [cropImage, setCropImage] = useState(null), [zoom, setZoom] = useState(1), [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef(null);
  const name = employee?.name || "Staff member";
  const initials = name.split(" ").map(part => part[0]).slice(0, 2).join("");
  const personalFields = [["Employee ID", employee?.id], ["Name", employee?.name], ["Phone number", employee?.phone], ["Work email", employee?.email]];
  const workFields = [["Department", employee?.department], ["Designation", employee?.designation], ["Date of Joining", employee?.joinedDate], ["Employment status", employee?.status], ["Work location", employee?.workLocation]];

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => setMessage("Camera preview could not start. Check camera permission and retry."));
    }
  }, [cameraOpen]);
  useEffect(() => { if (!cropImage) return; const scale = Math.max(280 / cropImage.naturalWidth, 280 / cropImage.naturalHeight) * zoom; setOffset(current => ({ x: Math.max(-(cropImage.naturalWidth * scale - 280) / 2, Math.min((cropImage.naturalWidth * scale - 280) / 2, current.x)), y: Math.max(-(cropImage.naturalHeight * scale - 280) / 2, Math.min((cropImage.naturalHeight * scale - 280) / 2, current.y)) })); }, [cropImage, zoom]);
  useEffect(() => () => { streamRef.current?.getTracks().forEach(track => track.stop()); if (cropUrl) URL.revokeObjectURL(cropUrl); }, [cropUrl]);

  async function savePhoto(file) {
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) { setMessage("Choose a JPG, PNG, or WebP image."); return; }
    if (file.size > 8 * 1024 * 1024) { setMessage("Choose an image smaller than 8 MB."); return; }
    const nextUrl = URL.createObjectURL(file); const image = new Image(); image.onload = () => { setCropUrl(nextUrl); setCropImage(image); setZoom(1); setOffset({ x: 0, y: 0 }); }; image.onerror = () => { URL.revokeObjectURL(nextUrl); setMessage("This image could not be opened."); }; image.src = nextUrl;
  }
  function cancelCrop() { if (cropUrl) URL.revokeObjectURL(cropUrl); setCropUrl(""); setCropImage(null); if (fileRef.current) fileRef.current.value = ""; }
  function moveCrop(dx, dy) { if (!cropImage) return; const base = Math.max(280 / cropImage.naturalWidth, 280 / cropImage.naturalHeight) * zoom; const maxX = Math.max(0, (cropImage.naturalWidth * base - 280) / 2); const maxY = Math.max(0, (cropImage.naturalHeight * base - 280) / 2); setOffset(p => ({ x: Math.max(-maxX, Math.min(maxX, p.x + dx)), y: Math.max(-maxY, Math.min(maxY, p.y + dy)) })); }
  async function applyCrop() { if (!cropImage) return; const base = Math.max(280 / cropImage.naturalWidth, 280 / cropImage.naturalHeight) * zoom; const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 512; const ctx = canvas.getContext("2d"); ctx.drawImage(cropImage, (-offset.x) / base, (-offset.y) / base, 280 / base, 280 / base, 0, 0, 512, 512); const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .86)); if (!blob) { setMessage("The cropped image could not be prepared."); return; } setBusy(true); setMessage(""); try { await onSaveProfilePhoto?.(new File([blob], "profile-photo.jpg", { type: "image/jpeg" })); setMessage("Profile photo updated."); cancelCrop(); } catch (error) { setMessage(error.message || "Profile photo could not be saved."); } finally { setBusy(false); } }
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
    {cropImage && <div className="profile-crop-backdrop" role="presentation"><section className="profile-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-crop-title"><h2 id="profile-crop-title">Adjust profile photo</h2><p>Drag the image to position it, then zoom to fit.</p><div className="profile-crop-window" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY }; }} onPointerMove={event => { if (!drag.current) return; moveCrop(event.clientX - drag.current.x, event.clientY - drag.current.y); drag.current = { x: event.clientX, y: event.clientY }; }} onPointerUp={() => { drag.current = null; }} onWheel={event => setZoom(value => Math.max(1, Math.min(3, value - event.deltaY * .001)))}><img src={cropUrl} alt="Crop preview" draggable="false" style={{ width: `${Math.max(280 / cropImage.naturalWidth, 280 / cropImage.naturalHeight) * cropImage.naturalWidth * zoom}px`, height: `${Math.max(280 / cropImage.naturalWidth, 280 / cropImage.naturalHeight) * cropImage.naturalHeight * zoom}px`, transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))` }} /></div><label className="profile-crop-zoom">Zoom <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label><div className="profile-crop-actions"><button type="button" className="portal-button-secondary" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}>Reset</button><button type="button" className="portal-button-secondary" onClick={cancelCrop}>Cancel</button><button type="button" className="portal-button-primary" disabled={busy} onClick={applyCrop}>{busy ? "Saving…" : "Apply crop"}</button></div></section></div>}
    {message && <p className="profile-message" role="status">{message}</p>}
    <article className="portal-card profile-details"><div><h2>Personal details</h2><p>Details are loaded from your Staff Portal account.</p></div><div className="profile-fields">{personalFields.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || "Not provided"}</strong></div>)}</div></article>
    <article className="portal-card profile-details"><div><h2>Work details</h2><p>Employment information associated with your account.</p></div><div className="profile-fields">{workFields.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || "Not provided"}</strong></div>)}</div></article>
    <div className="profile-card-download"><button type="button" className="portal-button-primary" onClick={downloadCard} disabled={busy}>{busy ? "Preparing ID card…" : "Download ID Card"}</button></div>
    <p className="portal-disclaimer">Your profile photo is visible to your signed-in account and authorized administrators.</p>
  </section>;
}
