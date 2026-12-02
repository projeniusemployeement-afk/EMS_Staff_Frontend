import { useState } from "react";
import "./checkout.css";
import { isDateKey, parseClockSeconds } from "../../portalData.js";
import { localDateKey } from "../../dateTime.js";
export default function Checkout({
  records = [],
  onCheckout
}) {
  const today = localDateKey();
  const todayRecord = Array.isArray(records) ? records.find(record => record && record.date === today && isDateKey(record.date) && parseClockSeconds(record.checkin) !== null) : null;
  const [checkoutTime, setCheckoutTime] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [checkoutFeedback, setCheckoutFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  async function finishCheckout() {
    if (!todayRecord || todayRecord.checkout || saving) return;
    setSaving(true);
    const saved = await onCheckout?.();
    setSaving(false);
    if (!saved) {
      setCheckoutFeedback("Checkout is unavailable or was already completed. No saved checkout time was changed.");
      setConfirm(false);
      return;
    }
    setCheckoutFeedback("");
    setCheckoutTime("Saved");
    setConfirm(false);
  }
  if (todayRecord?.checkout || checkoutTime && todayRecord) {
    return <section className="staff-checkout"><header className="portal-page-heading"><span className="portal-eyebrow">ATTENDANCE</span><h1>Check out</h1></header><article className="checkout-result"><span aria-hidden="true">✓</span><h2>Checkout already completed</h2><p>Checked in at {todayRecord.checkin} · checked out at {todayRecord.checkout || checkoutTime}</p>{todayRecord.location && <p className="checkout-location-summary">Check-in location retained: {todayRecord.location.latitude.toFixed(6)}, {todayRecord.location.longitude.toFixed(6)} · ±{Math.round(todayRecord.location.accuracyMeters)} m</p>}</article></section>;
  }
  if (!todayRecord) {
    return <section className="staff-checkout"><header className="portal-page-heading"><span className="portal-eyebrow">ATTENDANCE</span><h1>Check out</h1><p>Wrap up your workday.</p></header><article className="checkout-empty"><span aria-hidden="true">◷</span><h2>No check-in found for today</h2><p>Complete the photo and location check-in steps before checking out.</p><a href="/checkin" data-app-link className="portal-button-primary">Go to check-in →</a></article></section>;
  }
  return <section className="staff-checkout">
      <header className="portal-page-heading"><span className="portal-eyebrow">ATTENDANCE</span><h1>Check out</h1><p>Wrap up your workday.</p></header>
      <article className="checkout-card"><span className="portal-eyebrow">TODAY’S SUMMARY</span><h2>Ready to finish for today?</h2><div className="checkout-times"><span>CHECK IN<strong>{todayRecord.checkin}</strong></span><i /><span>CHECK OUT<strong>Recorded when confirmed</strong></span></div>
        {todayRecord.location && <div className="checkout-location-summary"><b>Check-in location retained</b><span>{todayRecord.location.latitude.toFixed(6)}, {todayRecord.location.longitude.toFixed(6)} · ±{Math.round(todayRecord.location.accuracyMeters)} m</span><small>Location supplied by your device</small></div>}
        <p>This completes today&apos;s attendance record and preserves your check-in details.</p>
        {checkoutFeedback && <p role="status">{checkoutFeedback}</p>}
        {confirm ? <div className="checkout-confirm"><b>Confirm check-out?</b><button type="button" className="portal-button-secondary" onClick={() => setConfirm(false)}>Keep working</button><button type="button" className="portal-button-primary" onClick={finishCheckout}>Yes, check out</button></div> : <button type="button" className="portal-button-primary" onClick={() => setConfirm(true)}>Check out now →</button>}
      </article>
      <p className="portal-disclaimer">Check-in and check-out times are recorded with your organization&apos;s attendance record.</p>
    </section>;
}
