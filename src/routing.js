export const routes = {
  "/": "dashboard",
  "/dashboard": "dashboard",
  "/daily-work-report": "dailyWorkReport",
  "/login": "login",
  "/attendance": "attendance",
  "/attendance-summary": "attendanceSummary",
  "/checkin": "checkin",
  "/checkout": "checkout",
  "/history": "history",
  "/leave": "leave",
  "/leave-history": "leaveHistory",
  "/profile": "profile",
  "/calendar": "calendar",
  "/notifications": "notifications",
  "/support": "support"
};
export function navigateTo(path, {
  replace = false
} = {}) {
  const method = replace ? "replaceState" : "pushState";
  window.history[method]({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
export function subscribeToNavigation(onNavigate) {
  const onPopState = () => onNavigate(window.location.pathname);
  const onClick = event => {
    const link = event.target.closest?.("a[data-app-link]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigateTo(link.href);
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };
  window.addEventListener("popstate", onPopState);
  document.addEventListener("click", onClick);
  return () => {
    window.removeEventListener("popstate", onPopState);
    document.removeEventListener("click", onClick);
  };
}
