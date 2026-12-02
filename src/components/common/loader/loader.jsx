import "./loader.css";
export default function Loader({
  label = "Loading portal content"
}) {
  return <div className="staff-loader" role="status" aria-live="polite"><span className="staff-loader__spinner" /><span>{label}</span></div>;
}
