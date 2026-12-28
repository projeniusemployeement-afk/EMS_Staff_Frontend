import Navbar from "../navbar/navbar.jsx";
import Sidebar from "../sidebar/sidebar.jsx";
import Footer from "../footer/footer.jsx";
import "./layout.css";
export default function Layout({
  children,
  path,
  employee,
  onLogout,
  theme = "light",
  onToggleTheme
  ,unreadNotificationCount = 0
}) {
  return (
    <div className="portal-layout" data-theme={theme}>
      <Navbar employee={employee} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme} unreadNotificationCount={unreadNotificationCount} />
      <div className="portal-shell-body">
        <Sidebar path={path} />
        <main className="portal-layout__main">
          <div className="portal-layout__content">{children}</div>
        <Footer />
        </main>
      </div>
    </div>
  );
}
