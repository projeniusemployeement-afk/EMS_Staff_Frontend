import "./modal.css";
export default function Modal({
  open = false,
  title,
  children,
  onClose,
  actions
}) {
  if (!open) return null;
  return <div className="staff-modal__backdrop" onMouseDown={e => {
    if (e.target === e.currentTarget) onClose?.();
  }}><section className="staff-modal" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title"><header><h2 id="staff-modal-title">{title}</h2><button type="button" onClick={onClose} aria-label="Close dialog">×</button></header><div className="staff-modal__body">{children}</div>{actions && <footer>{actions}</footer>}</section></div>;
}
