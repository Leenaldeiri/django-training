import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { logoutUser } from "../auth";

function Layout() {
  const navigate = useNavigate();

  async function handleLogout() {
    await logoutUser();
    navigate("/login");
  }

  return (
    <div className="d-flex min-vh-100">
      {/* Sidebar */}
      <aside className="bg-dark text-white p-3" style={{ width: "240px" }}>
        <h4 className="mb-4">Mini-Masar</h4>

        <nav className="nav flex-column gap-2">
          <NavLink to="/dashboard" className="nav-link text-white">
            Dashboard
          </NavLink>

          <NavLink to="/groups" className="nav-link text-white">
            Groups
          </NavLink>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-grow-1">
        <header className="navbar bg-light border-bottom px-4">
          <span className="navbar-brand">Dashboard</span>

          <button className="btn btn-outline-danger" onClick={handleLogout}>
            Logout
          </button>
        </header>

        <main className="container-fluid p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default Layout;