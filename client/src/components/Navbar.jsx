import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import api, { clearToken } from "../services/api";

const DashboardIcon = () => (
  <svg
    aria-hidden="true"
    className="h-4 w-4"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M4 13h6V4H4v9Z" />
    <path d="M14 20h6v-9h-6v9Z" />
    <path d="M4 20h6v-3H4v3Z" />
    <path d="M14 7h6V4h-6v3Z" />
  </svg>
);

const RecordsIcon = () => (
  <svg
    aria-hidden="true"
    className="h-4 w-4"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M7 4h10" />
    <path d="M7 8h10" />
    <path d="M7 12h6" />
    <path d="M5 20h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z" />
  </svg>
);

const BinIcon = () => (
  <svg
    aria-hidden="true"
    className="h-4 w-4"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M4 7h16" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
    <path d="M6 7l1 14h10l1-14" />
    <path d="M9 7V4h6v3" />
  </svg>
);

const FarmIcon = () => (
  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M3 20h18" />
    <path d="M5 20V9l7-5 7 5v11" />
    <path d="M9 20v-6h6v6" />
  </svg>
);

const InventoryIcon = () => (
  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M4 7l8-4 8 4-8 4-8-4Z" />
    <path d="M4 7v10l8 4 8-4V7" />
    <path d="M12 11v10" />
  </svg>
);

const ReportsIcon = () => (
  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M4 19V5" />
    <path d="M4 19h16" />
    <path d="M8 16v-5" />
    <path d="M12 16V8" />
    <path d="M16 16v-3" />
  </svg>
);

const ActivityIcon = () => (
  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M4 5h16" />
    <path d="M4 12h16" />
    <path d="M4 19h16" />
    <path d="M8 5v.01" />
    <path d="M8 12v.01" />
    <path d="M8 19v.01" />
  </svg>
);

const PeopleIcon = () => (
  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M16 11a4 4 0 1 0-8 0" />
    <path d="M4 21a8 8 0 0 1 16 0" />
    <path d="M18 8h3" />
    <path d="M19.5 6.5v3" />
  </svg>
);

const ProfileIcon = () => (
  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M20 21a8 8 0 1 0-16 0" />
    <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
  </svg>
);

const LogoutIcon = () => (
  <svg
    aria-hidden="true"
    className="h-4 w-4"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M10 17l5-5-5-5" />
    <path d="M15 12H3" />
    <path d="M21 4v16" />
  </svg>
);

const MenuIcon = () => (
  <svg
    aria-hidden="true"
    className="h-5 w-5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M4 6h16" />
    <path d="M4 12h16" />
    <path d="M4 18h16" />
  </svg>
);

const navLinkClass = ({ isActive }) =>
  [
    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition",
    isActive
      ? "bg-emerald-50 text-emerald-700 shadow-sm ring-1 ring-emerald-100"
      : "text-slate-600 hover:bg-slate-100 hover:text-emerald-700",
  ].join(" ");

const NavSection = ({ title, children }) => (
  <div className="space-y-1">
    <p className="px-3 text-[11px] font-black uppercase tracking-wide text-slate-400">
      {title}
    </p>
    <div className="space-y-1">{children}</div>
  </div>
);

const Navbar = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("User");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await api.get("/user/profile");
        setUsername(response.data.user?.username || "User");
      } catch {
        setUsername("User");
      }
    };

    fetchProfile();
  }, []);

  const handleLogout = () => {
    clearToken();
    navigate("/login");
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/85 shadow-sm shadow-slate-200/50 backdrop-blur">
        <div className="flex items-center justify-between gap-4 px-4 py-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm md:hidden"
              aria-label="Toggle navigation"
            >
              <MenuIcon />
            </button>
            <Link
              to="/dashboard"
              className="text-lg font-black text-slate-900"
            >
              <span>
                Agri<span className="text-emerald-700">Ledger</span>
              </span>
            </Link>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-lg border border-red-100 bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-red-50 hover:text-red-600"
          >
            <LogoutIcon />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {mobileMenuOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-sm md:hidden"
        />
      ) : null}

      <aside
        className={[
          "fixed bottom-0 left-0 top-[73px] z-40 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur transition-transform md:z-20 md:w-64 md:max-w-none md:translate-x-0 md:shadow-sm",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <nav className="flex flex-1 flex-col gap-5 overflow-y-auto pr-1">
          <NavSection title="Workspace">
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/dashboard" className={navLinkClass}>
              <DashboardIcon />
              <span>Dashboard</span>
            </NavLink>
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/records" className={navLinkClass}>
              <RecordsIcon />
              <span>Records</span>
            </NavLink>
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/reports" className={navLinkClass}>
              <ReportsIcon />
              <span>Reports</span>
            </NavLink>
          </NavSection>

          <NavSection title="Manage">
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/farms" className={navLinkClass}>
              <FarmIcon />
              <span>Farms</span>
            </NavLink>
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/inventory" className={navLinkClass}>
              <InventoryIcon />
              <span>Inventory</span>
            </NavLink>
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/people" className={navLinkClass}>
              <PeopleIcon />
              <span>People</span>
            </NavLink>
          </NavSection>

          <NavSection title="System">
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/activity" className={navLinkClass}>
              <ActivityIcon />
              <span>Activity</span>
            </NavLink>
            <NavLink onClick={() => setMobileMenuOpen(false)} to="/bin" className={navLinkClass}>
              <BinIcon />
              <span>Bin</span>
            </NavLink>
          </NavSection>
        </nav>

        <div className="mt-4 border-t border-slate-200 pt-4">
          <NavLink
            onClick={() => setMobileMenuOpen(false)}
            to="/profile"
            className={({ isActive }) =>
              [
                "block rounded-lg border p-3 transition",
                isActive
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-emerald-100 bg-emerald-50/70 hover:bg-emerald-50",
              ].join(" ")
            }
          >
            <p className="flex items-center gap-2 text-xs font-black uppercase text-emerald-700">
              <ProfileIcon />
              <span>Profile</span>
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-sm font-black text-white">
                {username.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-black text-slate-950">
                  {username}
                </p>
                <p className="text-xs font-medium text-slate-500">Signed in</p>
              </div>
            </div>
          </NavLink>
        </div>
      </aside>
    </>
  );
};

export default Navbar;
