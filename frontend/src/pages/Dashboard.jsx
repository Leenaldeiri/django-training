
import { useEffect, useState } from "react";
import { apiRequest } from "../api";

function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const result = await apiRequest("dashboard/");
      setData(result);
    } catch (err) {
      setError(err.message || "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return <p className="text-center mt-5">Loading dashboard...</p>;
  }

  if (error) {
    return (
      <div className="alert alert-danger">
        <p>{error}</p>
        <button className="btn btn-danger" onClick={loadDashboard}>
          Retry
        </button>
      </div>
    );
  }

  const cards = [
    { title: "Total Groups", value: data.total_groups },
    { title: "Active Groups", value: data.active_groups },
    { title: "Total Mutamers", value: data.total_mutamers },
    { title: "Missing Passports", value: data.missing_passports },
    { title: "Expiring Passports", value: data.expiring_passports },
    { title: "Expired Passports", value: data.expired_passports },
  ];

  return (
    <div>
      <h2 className="mb-4">Dashboard</h2>

      <div className="row g-3">
        {cards.map((card) => (
          <div className="col-md-4 col-lg-4" key={card.title}>
            <div className="card shadow-sm h-100">
              <div className="card-body">
                <h6 className="text-muted">{card.title}</h6>
                <h3>{card.value ?? 0}</h3>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Dashboard;
