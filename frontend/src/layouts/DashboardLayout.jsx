import { useAuth } from "../hooks/useAuth";
import Button from "../components/common/Button";
import { dashboardByRole } from "../utils/roleDashboard";
import { Link } from "react-router-dom";

export default function DashboardLayout({ children }) {
  const { user, signOut } = useAuth();

  return (
    <main className="workspace-shell">
      <aside className="sidebar"><Link to={dashboardByRole[user?.role] || "/"} className="sidebar-brand"><span className="brand-logo">V</span><span><b>VALUE</b><small>CUSTOMER</small></span></Link><p className="sidebar-label">WORKSPACE</p><a className="sidebar-item" href="#overview">◈　Overview</a><a className="sidebar-item" href={user?.role === "Customer" ? "#shop" : "#operations"}>▦　{user?.role === "Customer" ? "Shop collection" : "Inventory & operations"}</a>{user?.role === "Customer" && <a className="sidebar-item" href="#main-address">⌖　Main address</a>}<a className="sidebar-item" href={user?.role === "Customer" ? "#purchase-history" : user?.role === "Director" ? "#insights" : "#operations"}>◎　{user?.role === "Director" ? "Network insights" : user?.role === "Customer" ? "Purchase history" : "Reports & customers"}</a><div className="sidebar-footer"><span className="avatar">{user?.first_name?.[0] || user?.role?.[0]}</span><span><b>{user?.first_name || user?.role}</b><small>{user?.role} account</small></span><button aria-label="Sign out" onClick={signOut}>↗</button></div></aside>
      <section className="workspace-main">
        <div className="workspace-topbar"><span>Workspace　/　{user?.role}</span><div><span className="online-dot">●　All systems operational</span><Button type="button" variant="secondary" onClick={signOut}>Sign out</Button></div></div>
        <section className="dashboard-card">
        <header className="dashboard-header">
          <div>
            <p className="brand-name">VALUE CUSTOMER</p>
            <p className="brand-caption">Account overview</p>
          </div>
          <span className="pill">{user?.role} workspace</span>
        </header>

        <div id="overview"><p className="status-label">SIGNED IN</p>
        <h1>Welcome</h1>
        <p className="intro-copy">Your account is ready to use.</p>

        <dl className="account-list">
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Role</dt><dd>{user.role}</dd></div>
          <div><dt>Branch ID</dt><dd>{user.brance ?? "Not assigned"}</dd></div>
        </dl>
        </div>

        <div id="operations">{children}</div>
        </section>
      </section>
    </main>
  );
}
