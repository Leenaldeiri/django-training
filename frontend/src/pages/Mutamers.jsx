
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api";

const emptyForm = {
  full_name: "",
  passport_number: "",
  nationality: "",
  date_of_birth: "",
};

// Convert the image URL to use the Vite proxy.
function getImageUrl(url) {
  if (!url) return "";

  try {
    const parsedUrl = new URL(url, window.location.origin);
    return `${parsedUrl.pathname}${parsedUrl.search}`;
  } catch {
    return url;
  }
}

function getErrorMessage(error) {
  if (error?.message && error.message !== "Something went wrong.") {
    return error.message;
  }

  return "Please check the entered data and try again.";
}

function Mutamers() {
  const [mutamers, setMutamers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState(1);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [isAdmin, setIsAdmin] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);
  const [deletingImageId, setDeletingImageId] = useState(null);

  const loadMutamers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ page: String(page) });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      const data = await apiRequest(`mutamers/?${params.toString()}`);

      setMutamers(data.results || []);
      setNumPages(data.num_pages || 1);
    } catch (err) {
      setError(err.message || "Failed to load Mutamers.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadMutamers();
  }, [loadMutamers]);

  useEffect(() => {
    async function loadCurrentUser() {
      try {
        const user = await apiRequest("auth/me/");
        setIsAdmin(Boolean(user.is_admin));
      } catch {
        setIsAdmin(false);
      }
    }

    loadCurrentUser();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (editingId) {
        await apiRequest(`mutamers/${editingId}/`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        setMessage("Mutamer updated successfully.");
      } else {
        await apiRequest("mutamers/", {
          method: "POST",
          body: JSON.stringify(form),
        });
        setMessage("Mutamer added successfully.");
      }

      resetForm();
      setPage(1);
      if (page === 1) {
        await loadMutamers();
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(mutamer) {
    setError("");
    setMessage("");

    try {
      const data = await apiRequest(`mutamers/${mutamer.id}/`);

      setForm({
        full_name: data.full_name || "",
        passport_number: data.passport_number || "",
        nationality: data.nationality || "",
        date_of_birth: data.date_of_birth || "",
      });

      setEditingId(mutamer.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Failed to load Mutamer details.");
    }
  }

  async function handleDelete(mutamer) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${mutamer.full_name}?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      await apiRequest(`mutamers/${mutamer.id}/`, {
        method: "DELETE",
      });

      setMessage("Mutamer deleted successfully.");
      await loadMutamers();
    } catch (err) {
      setError(err.message || "Failed to delete Mutamer.");
    }
  }

  async function handlePassportUpload(mutamerId, event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const formData = new FormData();
    formData.append("passport_image", file);

    setUploadingId(mutamerId);
    setError("");
    setMessage("");

    try {
      const result = await apiRequest(
        `mutamers/${mutamerId}/upload-passport/`,
        {
          method: "POST",
          body: formData,
        }
      );

      setMessage(result.message || "Passport image uploaded successfully.");
      await loadMutamers();
    } catch (err) {
      setError(err.message || "Failed to upload passport image.");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleDeletePassport(mutamer) {
    if (!window.confirm(`Delete the passport image for ${mutamer.full_name}?`)) {
      return;
    }

    setDeletingImageId(mutamer.id);
    setError("");
    setMessage("");

    try {
      const result = await apiRequest(
        `mutamers/${mutamer.id}/passport-image/`,
        { method: "DELETE" }
      );

      setMessage(result.message || "Passport image deleted successfully.");
      await loadMutamers();
    } catch (err) {
      setError(err.message || "Failed to delete passport image.");
    } finally {
      setDeletingImageId(null);
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    if (page !== 1) {
      setPage(1);
    } else {
      loadMutamers();
    }
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-1">Mutamers</h3>
          <p className="text-muted mb-0">
            Manage Mutamer information and passport images.
          </p>
        </div>
      </div>

      {message && (
        <div className="alert alert-success" role="alert">
          {message}
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="card mb-4">
        <div className="card-header">
          <strong>{editingId ? "Edit Mutamer" : "Add New Mutamer"}</strong>
        </div>

        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Full Name</label>
                <input
                  className="form-control"
                  name="full_name"
                  value={form.full_name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Passport Number</label>
                <input
                  className="form-control"
                  name="passport_number"
                  value={form.passport_number}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Nationality</label>
                <input
                  className="form-control"
                  name="nationality"
                  value={form.nationality}
                  onChange={handleChange}
                  placeholder="Example: JOR"
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Date of Birth</label>
                <input
                  type="date"
                  className="form-control"
                  name="date_of_birth"
                  value={form.date_of_birth}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="d-flex gap-2 mt-3">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Add Mutamer"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <form onSubmit={handleSearch} className="d-flex gap-2">
            <input
              className="form-control"
              placeholder="Search by name or passport number..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <button type="submit" className="btn btn-outline-primary">
              Search
            </button>

            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => {
                setSearch("");
                setPage(1);
                if (page === 1) {
                  loadMutamers();
                }
              }}
            >
              Clear
            </button>
          </form>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Name</th>
                <th>Passport Number</th>
                <th>Nationality</th>
                <th>Date of Birth</th>
                <th>Passport Image</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-4">
                    Loading Mutamers...
                  </td>
                </tr>
              ) : mutamers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-4">
                    No Mutamers found.
                  </td>
                </tr>
              ) : (
                mutamers.map((mutamer) => {
                  const imageUrl = getImageUrl(mutamer.passport_image_url);

                  return (
                    <tr key={mutamer.id}>
                      <td>{mutamer.full_name}</td>
                      <td>{mutamer.passport_number}</td>
                      <td>
                        {mutamer.nationality_name || mutamer.nationality}
                      </td>
                      <td>{mutamer.date_of_birth || "—"}</td>

                      <td>
                        {mutamer.has_passport_image && imageUrl ? (
                          <div className="d-flex align-items-center gap-2">
                            <a
                              href={imageUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Open passport image"
                            >
                              <img
                                src={imageUrl}
                                alt={`${mutamer.full_name} passport`}
                                style={{
                                  width: "65px",
                                  height: "48px",
                                  objectFit: "cover",
                                  borderRadius: "5px",
                                  cursor: "pointer",
                                }}
                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                }}
                              />
                            </a>
                            <span className="badge bg-success">Uploaded</span>
                          </div>
                        ) : (
                          <span className="badge bg-warning text-dark">
                            Missing
                          </span>
                        )}
                      </td>

                      <td>
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleEdit(mutamer)}
                          >
                            Edit
                          </button>

                          <label
                            className={`btn btn-sm btn-outline-success mb-0 ${
                              uploadingId === mutamer.id ? "disabled" : ""
                            }`}
                          >
                            {uploadingId === mutamer.id
                              ? "Uploading..."
                              : mutamer.has_passport_image
                                ? "Replace Image"
                                : "Upload Image"}
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                              hidden
                              disabled={uploadingId === mutamer.id}
                              onChange={(event) =>
                                handlePassportUpload(mutamer.id, event)
                              }
                            />
                          </label>

                          {mutamer.has_passport_image && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-warning"
                              disabled={deletingImageId === mutamer.id}
                              onClick={() => handleDeletePassport(mutamer)}
                            >
                              {deletingImageId === mutamer.id
                                ? "Deleting..."
                                : "Delete Image"}
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(mutamer)}
                            >
                              Delete Mutamer
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer d-flex justify-content-between align-items-center">
          <span className="text-muted small">
            Page {page} of {numPages}
          </span>

          <div className="d-flex gap-2">
            <button
              className="btn btn-sm btn-outline-secondary"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>

            <button
              className="btn btn-sm btn-outline-secondary"
              disabled={page >= numPages || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Mutamers;
