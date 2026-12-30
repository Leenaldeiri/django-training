
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";

function GroupRow({ group }) {
  return (
    <tr>
      <td>
        <Link to={`/groups/${group.id}`}>{group.name}</Link>
      </td>
      <td>{group.status}</td>
      <td>{group.departure_date}</td>
      <td>{group.mutamers_count ?? 0}</td>
    </tr>
  );
}

function Groups() {
  const [groups, setGroups] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    departure_date: "",
    return_date: "",
    status: "draft",
  });
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    const timer = setTimeout(() => {
      loadGroups();
    }, 300);

    return () => clearTimeout(timer);
  }, [search, status]);

  async function loadGroups() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (status) params.append("status", status);

      const query = params.toString();
      const data = await apiRequest(
        `groups/${query ? `?${query}` : ""}`
      );

      setGroups(data);
    } catch (err) {
      setError(err.message || "Failed to load groups.");
    } finally {
      setLoading(false);
    }
  }

  async function createGroup(e) {
    e.preventDefault();
    setFormErrors({});

    try {
      await apiRequest("groups/", {
        method: "POST",
        body: JSON.stringify(formData),
      });

      setShowModal(false);
      setFormData({
        name: "",
        departure_date: "",
        return_date: "",
        status: "draft",
      });

      loadGroups();
    } catch (err) {
      setFormErrors(err.data || { detail: err.message });
    }
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>Groups</h2>
        <button
          className="btn btn-primary"
          onClick={() => setShowModal(true)}
        >
          Create Group
        </button>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search groups..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="col-md-4">
          <select
            className="form-select"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {loading && <p>Loading groups...</p>}

      {error && (
        <div className="alert alert-danger">
          <p>{error}</p>
          <button className="btn btn-danger" onClick={loadGroups}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="table-responsive">
          <table className="table table-striped table-hover">
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Departure Date</th>
                <th>Mutamers</th>
              </tr>
            </thead>
            <tbody>
              {groups.length > 0 ? (
                groups.map((group) => (
                  <GroupRow key={group.id} group={group} />
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="text-center">
                    No groups found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog">
            <div className="modal-content">
              <form onSubmit={createGroup}>
                <div className="modal-header">
                  <h5 className="modal-title">Create Group</h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowModal(false)}
                  />
                </div>

                <div className="modal-body">
                  <label className="form-label">Group Name</label>
                  <input
                    className="form-control mb-1"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    required
                  />
                  {formErrors.name && (
                    <p className="text-danger">{formErrors.name}</p>
                  )}

                  <label className="form-label">Departure Date</label>
                  <input
                    type="date"
                    className="form-control mb-1"
                    value={formData.departure_date}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        departure_date: e.target.value,
                      })
                    }
                    required
                  />
                  {formErrors.departure_date && (
                    <p className="text-danger">
                      {formErrors.departure_date}
                    </p>
                  )}

                  <label className="form-label">Return Date</label>
                  <input
                    type="date"
                    className="form-control mb-1"
                    value={formData.return_date}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        return_date: e.target.value,
                      })
                    }
                    required
                  />
                  {formErrors.return_date && (
                    <p className="text-danger">{formErrors.return_date}</p>
                  )}

                  {formErrors.status && (
                    <p className="text-danger">{formErrors.status}</p>
                  )}
                  {formErrors.detail && (
                    <p className="text-danger">{formErrors.detail}</p>
                  )}
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save Group
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Groups;
