import { useState } from "react";
import { loginStaff } from "../../api.js";
import projeniusLogo from "../../assets/images/branding/projenius-logo.png";
import "./login.css";

export default function Login({ onLogin, theme = "light", onToggleTheme }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const identity = email.trim();
    if (!identity || !password) {
      setError("Enter your employee email or ID and password to continue.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const session = await loginStaff(identity, password);
      await onLogin?.(session);
      history.pushState({}, "", "/dashboard");
      window.dispatchEvent(new PopStateEvent("popstate"));
    } catch (reason) {
      setError(reason.message || "Sign in failed. Check your connection and credentials.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="staff-login" data-theme={theme}>
    <aside className="login-aside">
      <a href="/login" className="login-brand" data-app-link>
        <img src={projeniusLogo} alt="ProJenius Innovation Technology Private Limited" />
        <span>ProJenius<small>STAFF PORTAL</small></span>
      </a>
      <div className="login-aside__copy">
        <span>YOUR WORK, IN ONE PLACE</span>
        <h1>Make every workday<br />count.</h1>
        <p>A simpler way to stay connected to your work life.</p>
        <div className="login-orbit" aria-hidden="true"><i>✦</i><b>◉</b></div>
      </div>
      <small className="login-aside__foot">ProJenius Innovation Technology Private Limited</small>
    </aside>
    <section className="login-main">
      <div className="login-mobile-brand">
        <img src={projeniusLogo} alt="ProJenius Innovation Technology Private Limited" />
        <span>STAFF PORTAL</span>
      </div>
      <form className="login-form" onSubmit={submit}>
        <button type="button" className="login-theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} aria-pressed={theme === "dark"} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20.5 15.4A8.5 8.5 0 0 1 8.6 3.5 8.5 8.5 0 1 0 20.5 15.4Z" /></svg>
        </button>
        <span className="login-kicker">WELCOME BACK</span>
        <h2>Sign in to your account</h2>
        <p>Use your assigned employee ID or work email.</p>
        {error && <div className="login-error" role="alert">{error}</div>}
        <label htmlFor="staff-identity">Employee ID or work email</label>
        <input id="staff-identity" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@company.com" required />
        <label htmlFor="staff-password">Password</label>
        <div className="login-password">
          <input id="staff-password" autoComplete="current-password" type={show ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" required />
          <button type="button" onClick={() => setShow(current => !current)} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
        </div>
        <button className="login-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in →"}</button>
        <div className="login-help"><b>Need access?</b><span>Contact your Super Admin to activate or restore your employee account.</span></div>
        <div className="login-security-note">Secure staff sign-in</div>
      </form>
    </section>
  </main>;
}
