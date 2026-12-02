import "./support.css";

export default function Support() {
  return (
    <section className="staff-support">
      <header className="portal-page-heading">
        <span className="portal-eyebrow">WE&apos;RE HERE TO HELP</span>
        <h1>Help &amp; support</h1>
        <p>Find help with the portal or contact your organization&apos;s Super Admin.</p>
      </header>

      <div className="support-grid">
        <div className="support-options">
          <article className="support-panel-card support-contact-card">
            <i aria-hidden="true">&#9993;</i>
            <h2>Contact your Super Admin</h2>
            <p>For account access or workplace policy questions, contact your organization&apos;s Super Admin.</p>
          </article>

          <article className="support-panel-card support-faq-card">
            <i aria-hidden="true">&#63;</i>
            <h2>Common questions</h2>
            <details>
              <summary>Why is my attendance marked delayed?</summary>
              <p>Attendance status is determined by your organization&apos;s configured attendance policy.</p>
            </details>
            <details>
              <summary>Who can approve my leave?</summary>
              <p>Leave requests are reviewed by an authorized administrator. Contact your manager if you need an update.</p>
            </details>
            <details>
              <summary>Who can view my information?</summary>
              <p>Your account information is available to you and authorized administrators in your organization.</p>
            </details>
          </article>
        </div>
      </div>
    </section>
  );
}
