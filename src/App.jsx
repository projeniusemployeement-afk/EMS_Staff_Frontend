import { useCallback, useEffect, useState } from "react";
import Layout from "./components/common/layout/layout.jsx";
import LoginPage from "./page/LoginPage.jsx";
import DashboardPage from "./page/DashboardPage.jsx";
import AttendancePage from "./page/AttendancePage.jsx";
import CheckinPage from "./page/CheckinPage.jsx";
import CheckoutPage from "./page/CheckoutPage.jsx";
import HistoryPage from "./page/HistoryPage.jsx";
import LeavePage from "./page/LeavePage.jsx";
import LeaveHistoryPage from "./page/LeaveHistoryPage.jsx";
import ProfilePage from "./page/ProfilePage.jsx";
import CalendarPage from "./page/CalendarPage.jsx";
import NotificationsPage from "./page/NotificationsPage.jsx";
import SupportPage from "./page/SupportPage.jsx";
import DailyWorkReportPage from "./page/DailyWorkReportPage.jsx";
import AttendanceSummaryPage from "./page/AttendanceSummaryPage.jsx";
import { getAll, getCurrentStaff, getStaffProfilePhoto, logoutStaff, removeStaffProfilePhoto, saveStaffProfilePhoto, staffApi } from "./api.js";
import { navigateTo, routes as routeNames, subscribeToNavigation } from "./routing.js";
import { readStoredValue, saveStoredValue } from "./storage.js";
const STAFF_THEME_KEY = "theme-v2";
const validPhone = value => typeof value === "string" && /^\d{10}$/.test(value.trim());
const pageComponents = {
  dashboard: DashboardPage,
  dailyWorkReport: DailyWorkReportPage,
  login: LoginPage,
  attendance: AttendancePage,
  attendanceSummary: AttendanceSummaryPage,
  checkin: CheckinPage,
  checkout: CheckoutPage,
  history: HistoryPage,
  leave: LeavePage,
  leaveHistory: LeaveHistoryPage,
  profile: ProfilePage,
  calendar: CalendarPage,
  notifications: NotificationsPage,
  support: SupportPage
};
function displayTime(value) {
  if (typeof value !== "string") return "";
  const match = value.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
  if (!match) return value;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}
function normalizeAttendance(item) {
  return {
    ...item,
    date: item.date || item.workDate,
    checkin: displayTime(item.checkin || item.checkIn),
    checkout: displayTime(item.checkout || item.checkOut)
  };
}
function NotFound() {
  return <section className="portal-not-found">
      <span className="portal-eyebrow">STAFF PORTAL</span>
      <h1>We couldn’t find that page</h1>
      <p>The address may be out of date or typed incorrectly.</p>
      <a href="/dashboard" data-app-link>Return to dashboard →</a>
    </section>;
}
export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [employee, setEmployee] = useState(null);
  const [organizationTimeZone, setOrganizationTimeZone] = useState("Asia/Kolkata");
  const [staffDataReady, setStaffDataReady] = useState(false);
  const [records, setRecords] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const [events, setEvents] = useState([]);
  const [workReport, setWorkReport] = useState(null);
  const [workReportDate, setWorkReportDate] = useState("");
  const [theme, setTheme] = useState(() => {
    const savedTheme = readStoredValue(STAFF_THEME_KEY, "light");
    return savedTheme === "dark" ? "dark" : "light";
  });
  const [storageWarning, setStorageWarning] = useState("");
  const [apiError, setApiError] = useState("");
  const Page = pageComponents[routeNames[path]];
  async function loadStaffData(user, profile, timeZone = "Asia/Kolkata") {
    if (!user || user.role !== "staff") return;
    setOrganizationTimeZone(timeZone || "Asia/Kolkata");
    setStaffDataReady(false);
    setNotificationsLoading(true);
    setNotificationsError("");
    const profilePhotoUrl = await getStaffProfilePhoto().catch(() => null);
    setEmployee(current => {
      if (current?.profilePhotoUrl && current.profilePhotoUrl !== profilePhotoUrl) URL.revokeObjectURL(current.profilePhotoUrl);
      return { name: user.name || profile?.name, id: user.employeeId?.toUpperCase() || profile?.employeeId?.toUpperCase(), email: user.email || profile?.email, phone: validPhone(user.phone) ? user.phone : validPhone(profile?.phone) ? profile.phone : "", department: user.department || profile?.department, designation: user.designation || profile?.designation, joinedDate: user.joinedDate || profile?.joinedDate || "", status: profile?.status || (user.status === "active" ? "Active" : user.status === "inactive" ? "Inactive" : ""), workLocation: user.workLocation || profile?.workLocation || "", profilePhotoUrl };
    });
    const noticesPromise = getAll("/notifications").then(items => { setNotifications(items.map(item => ({ ...item, id: item._id || item.id }))); return items; }).catch(error => { setNotificationsError(error.message || "Notifications could not be loaded."); return []; }).finally(() => setNotificationsLoading(false));
    const [attendance, leaves, calendar] = await Promise.all([
      getAll("/attendance/mine"), getAll("/leaves"), getAll("/calendar")
    ]);
    let workReportLoadError = "";
    const todayWork = await staffApi.request("/work-reports/mine/today").catch(error => {
      workReportLoadError = error.message || "Today's updates could not be loaded.";
      return null;
    });
    setRecords((Array.isArray(attendance) ? attendance : []).map(item => ({ ...item, date: item.date || item.workDate, checkin: displayTime(item.checkin || item.checkIn), checkout: displayTime(item.checkout || item.checkOut), status: item.status })));
    setLeaveRequests((Array.isArray(leaves) ? leaves : []).map(item => ({ ...item, start: item.startDate, end: item.endDate, submitted: item.submittedAt })));
    setEvents((Array.isArray(calendar) ? calendar : []).map(item => ({ ...item, id: item._id || item.id })));
    setWorkReport(todayWork?.update || null);
    setWorkReportDate(todayWork?.workDate || "");
    setApiError(workReportLoadError);
    setStaffDataReady(true);
  }
  async function updateProfilePhoto(file) {
    await saveStaffProfilePhoto(file);
    const profilePhotoUrl = await getStaffProfilePhoto();
    setEmployee(current => {
      if (current?.profilePhotoUrl) URL.revokeObjectURL(current.profilePhotoUrl);
      return current ? { ...current, profilePhotoUrl } : current;
    });
  }
  async function deleteProfilePhoto() {
    await removeStaffProfilePhoto();
    setEmployee(current => {
      if (current?.profilePhotoUrl) URL.revokeObjectURL(current.profilePhotoUrl);
      return current ? { ...current, profilePhotoUrl: null } : current;
    });
  }
  useEffect(() => {
    return subscribeToNavigation(setPath);
  }, []);
  useEffect(() => {
    if (!staffDataReady || !employee || !["/calendar", "/dashboard", "/daily-work-report", "/notifications"].includes(path)) return undefined;
    let active = true;
    let loading = false;
    const loadSharedUpdates = async () => {
      if (loading) return;
      loading = true;
      try {
        const [calendar, notices, todayWork] = await Promise.all([
          ["/calendar", "/dashboard"].includes(path) ? getAll("/calendar") : Promise.resolve(null),
          ["/notifications", "/daily-work-report"].includes(path) ? getAll("/notifications").catch(error => { setNotificationsError(error.message || "Notifications could not be loaded."); return null; }) : Promise.resolve(null),
          ["/dashboard", "/daily-work-report"].includes(path) ? staffApi.request("/work-reports/mine/today") : Promise.resolve(null)
        ]);
        if (!active) return;
        if (Array.isArray(calendar)) setEvents(calendar.filter(item => item && typeof item === "object").map(item => ({ ...item, id: item._id || item.id, status: String(item.status || "").toLowerCase() === "published" ? "Published" : "Draft" })));
        if (Array.isArray(notices)) { setNotifications(notices.map(item => ({ ...item, id: item._id || item.id }))); setNotificationsError(""); }
        setNotificationsLoading(false);
          if (todayWork) { setWorkReport(todayWork.update || null); setWorkReportDate(todayWork.workDate || ""); }
        setApiError("");
      } catch (error) { if (active) setApiError(error.message || "Shared portal data could not be loaded."); }
      finally { loading = false; setNotificationsLoading(false); }
    };
    loadSharedUpdates();
    const timer = ["/calendar", "/notifications", "/daily-work-report", "/dashboard"].includes(path) ? window.setInterval(loadSharedUpdates, 60000) : null;
    window.addEventListener("focus", loadSharedUpdates);
    return () => { active = false; if (timer) window.clearInterval(timer); window.removeEventListener("focus", loadSharedUpdates); };
  }, [path, employee, staffDataReady]);
  useEffect(() => {
    let active = true;
    getCurrentStaff().then(async result => {
      if (active) await loadStaffData(result?.user, result?.employee, result?.timeZone);
    }).catch(error => { if (active && error.status !== 401) setApiError(error.message); }).finally(() => { if (active) setStorageWarning(""); });
    const expire = () => { setEmployee(current => { if (current?.profilePhotoUrl) URL.revokeObjectURL(current.profilePhotoUrl); return null; }); setStaffDataReady(false); setWorkReport(null); setWorkReportDate(""); setPath("/login"); setApiError("Your session expired. Sign in again."); };
    window.addEventListener("staff-session-expired", expire);
    return () => { active = false; window.removeEventListener("staff-session-expired", expire); };
  }, []);
  useEffect(() => {
    if (!employee?.id) return undefined;
    let active = true;
    let refreshing = false;
    const refreshOwnIdentity = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const result = await getCurrentStaff();
        if (!active || !result?.user || result.user.role !== "staff") return;
        const user = result.user;
        setEmployee(current => current ? { ...current, name: user.name || result.employee?.name, id: user.employeeId?.toUpperCase() || result.employee?.employeeId?.toUpperCase(), email: user.email || result.employee?.email, phone: validPhone(user.phone) ? user.phone : validPhone(result.employee?.phone) ? result.employee.phone : "", department: user.department || result.employee?.department, designation: user.designation || result.employee?.designation, joinedDate: user.joinedDate || result.employee?.joinedDate || "", status: result.employee?.status || (user.status === "active" ? "Active" : user.status === "inactive" ? "Inactive" : ""), workLocation: user.workLocation || result.employee?.workLocation || "" } : current);
      } catch { /* Keep the current profile visible during temporary network failures. */ }
      finally { refreshing = false; }
    };
    const timer = window.setInterval(refreshOwnIdentity, 60000);
    window.addEventListener("focus", refreshOwnIdentity);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refreshOwnIdentity); };
  }, [employee?.id]);
  useEffect(() => {
    saveStoredValue(STAFF_THEME_KEY, theme);
  }, [theme]);
  const loadTodayAttendance = useCallback(async () => {
    const item = await staffApi.request("/attendance/today");
    if (!item) return null;
    const normalized = normalizeAttendance(item);
    setRecords(current => [normalized, ...current.filter(record => record.date !== normalized.date)]);
    return normalized;
  }, []);
  const loadCheckInEligibility = useCallback(() => staffApi.request("/attendance/check-in-eligibility", { cache: "no-store" }), []);
  async function addCheckin({ photo, location }) {
    try {
      const blob = photo instanceof Blob ? photo : await (await fetch(photo)).blob();
      const form = new FormData();
      form.append("photo", blob, "check-in.jpg");
      form.append("location", JSON.stringify(location));
      const item = await staffApi.request("/attendance/check-in", { method: "POST", body: form });
      if (!item) throw Object.assign(new Error("The server did not return the saved attendance record."), { requestSent: true });
      const record = normalizeAttendance(item);
      setRecords(current => [record, ...current.filter(existing => existing.date !== record.date)]);
      setApiError("");
      return { ok: true, record };
    } catch (error) {
      setApiError("");
      const outcomeMayHaveCommitted = error.code === "ALREADY_CHECKED_IN" || error.requestSent === true || error.status >= 500;
      if (outcomeMayHaveCommitted) {
        try {
          const existing = await loadTodayAttendance();
          if (existing) return { ok: false, existing };
        } catch {
          // The check-in outcome remains uncertain when both the POST and status refresh fail.
        }
        if (error.code === "ALREADY_CHECKED_IN") return { ok: false, error };
        if (error.requestSent === true || error.status >= 500) return { ok: false, unknown: true };
      }
      return { ok: false, error };
    }
  }
  async function updateCheckout() {
    try { const item = await staffApi.request("/attendance/check-out", { method: "POST", body: {} }); setRecords(current => current.map(record => record.date === item.date ? { ...record, ...item, checkin: displayTime(item.checkin || item.checkIn) || record.checkin, checkout: displayTime(item.checkout || item.checkOut) } : record)); setApiError(""); return true; }
    catch (error) { setApiError(error.message); return false; }
  }
  async function workReportMutation(path, method, body) {
    try {
      const item = await staffApi.request(path, { method, body });
      setWorkReport(item);
      setWorkReportDate(item.workDate || "");
      setApiError("");
      return { ok: true, item };
    } catch (error) {
      const message = error.status ? error.message : "Could not reach the shared server. Check the connection and try again.";
      return { ok: false, message: message || "The daily update could not be saved." };
    }
  }
  const loadWorkUpdateHistory = useCallback(() => getAll("/work-reports/mine"), []);
  const markWorkSuggestionRead = useCallback(async id => {
    const result = await staffApi.request(`/work-reports/mine/suggestions/${encodeURIComponent(id)}/read`, { method: "PATCH", body: {} });
    setWorkReport(current => current ? { ...current, suggestions: (current.suggestions || []).map(item => item.id === id ? { ...item, readAt: result?.readAt || new Date().toISOString() } : item) } : current);
    return result;
  }, []);
  async function reloadNotifications() {
    setNotificationsLoading(true); setNotificationsError("");
    try { const items = await getAll("/notifications"); setNotifications(items.map(item => ({ ...item, id: item._id || item.id }))); }
    catch (error) { setNotificationsError(error.message || "Notifications could not be loaded."); }
    finally { setNotificationsLoading(false); }
  }
  const props = {
    employee,
    organizationTimeZone,
    records,
    leaveRequests,
    workReport,
    workReportDate,
    onLogin: value => loadStaffData(value.user, value.employee, value.timeZone),
    onLogout: () => {
      setEmployee(current => { if (current?.profilePhotoUrl) URL.revokeObjectURL(current.profilePhotoUrl); return null; });
      setStaffDataReady(false);
      setWorkReport(null);
      setWorkReportDate("");
      logoutStaff().catch(() => {});
      navigateTo("/login");
    },
    onCheckin: addCheckin,
    onLoadToday: loadTodayAttendance,
    onRefreshTodayAttendance: loadTodayAttendance,
    onLoadCheckInEligibility: loadCheckInEligibility,
    onSaveProfilePhoto: updateProfilePhoto,
    onRemoveProfilePhoto: deleteProfilePhoto,
    onCheckout: updateCheckout,
    onLeaveRequest: async request => { try { const item = await staffApi.request("/leaves", { method: "POST", body: { type: request.type, startDate: request.start, endDate: request.end, reason: request.reason, duration: request.duration, startTime: request.startTime, endTime: request.endTime } }); setLeaveRequests(current => [{ ...item, start: item.startDate, end: item.endDate }, ...current]); setApiError(""); return true; } catch (error) { setApiError(error.message); return false; } },
    onSubmitMorningUpdate: message => workReportMutation("/work-reports/mine/morning", "PUT", { message }),
    onSubmitEveningUpdate: message => workReportMutation("/work-reports/mine/evening", "PUT", { message }),
    onLoadWorkUpdateHistory: loadWorkUpdateHistory,
    onMarkWorkSuggestionRead: markWorkSuggestionRead,
    onCancelLeave: async (id, reason) => {
      try {
        const item = await staffApi.request(`/leaves/${encodeURIComponent(id)}/cancel`, { method: "PATCH", body: { reason } });
        setLeaveRequests(current => current.map(request => request.id === item.id ? { ...request, ...item, start: item.startDate, end: item.endDate, submitted: item.submittedAt } : request));
        return { ok: true };
      } catch (error) {
        return { ok: false, message: error.message || "This leave request could not be cancelled." };
      }
    },
    notifications, notificationsLoading, notificationsError, onReloadNotifications: reloadNotifications, events,
    markNotificationRead: async id => { try { await staffApi.request(`/notifications/${id}/read`, { method: "PATCH", body: {} }); setNotifications(current => current.map(item => item.id === id ? { ...item, read: true } : item)); } catch (error) { setApiError(error.message); } },
    markNotificationUnread: async id => { try { await staffApi.request(`/notifications/${id}/unread`, { method: "PATCH", body: {} }); setNotifications(current => current.map(item => item.id === id ? { ...item, read: false } : item)); } catch (error) { setApiError(error.message); } },
    markAllNotificationsRead: async () => { try { await staffApi.request("/notifications/read-all", { method: "PATCH", body: {} }); setNotifications(current => current.map(item => ({ ...item, read: true }))); } catch (error) { setApiError(error.message); } },
    deleteNotification: async id => { const old = notifications; setNotifications(current => current.filter(item => item.id !== id)); try { await staffApi.request(`/notifications/${encodeURIComponent(id)}`, { method: "DELETE" }); setApiError(""); } catch (error) { setNotifications(old); setApiError(error.message || "Notification could not be deleted."); } },
    deleteSelectedNotifications: async ids => { try { const result = await staffApi.request("/notifications/selected/delete", { method: "POST", body: { ids } }); setNotifications(current => current.filter(item => !ids.includes(item.id))); setApiError(""); return { ok: true, deleted: result?.deleted || 0 }; } catch (error) { setApiError(""); return { ok: false, message: error.message || "Selected notifications could not be deleted." }; } },
    deleteAllNotifications: async () => { const old = notifications; setNotifications([]); try { const result = await staffApi.request("/notifications", { method: "DELETE" }); const deleted = result?.data?.deleted ?? result?.deleted ?? old.length; setApiError(""); return { ok: true, deleted }; } catch (error) { setNotifications(old); setApiError(""); return { ok: false, message: error.message || "Notifications could not be deleted." }; } }
  };
  const themeProps = {
    theme,
    onToggleTheme: () => setTheme(current => current === "dark" ? "light" : "dark")
  };
  if (path === "/login" || !employee) {
    return <>
        <LoginPage {...props} {...themeProps} />
        {(storageWarning || apiError) && <p className="portal-storage-warning" role="alert">{apiError || storageWarning}</p>}
      </>;
  }
  return <Layout path={path} employee={employee} onLogout={props.onLogout} unreadNotificationCount={notifications.filter(item => !item.read).length} {...themeProps}>
      {(storageWarning || apiError) && <p className="portal-storage-warning" role="alert">{apiError || storageWarning}</p>}
      {Page ? <Page {...props} /> : <NotFound />}
    </Layout>;
}
