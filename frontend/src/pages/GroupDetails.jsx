
import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiRequest } from "../api";

function GroupDetails() {
  const { id } = useParams();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [mrzText, setMrzText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importMessage, setImportMessage] = useState("");

  // Passport image states
  const [uploadingId, setUploadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [passportError, setPassportError] = useState("");
  const [passportMessage, setPassportMessage] = useState("");

  // Load Group Details
  const loadGroup = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");

    try {
      const data = await apiRequest(`groups/${id}/`);
      setGroup(data);
    } catch (err) {
      setError(err.message || "Failed to load group details.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  // Upload Passport Image
  async function uploadPassport(mutamerId, e) {
    const file = e.target.files?.[0];

    // Allow selecting the same file again later
    e.target.value = "";

    if (!file) return;

    setPassportError("");
    setPassportMessage("");
    
    const formData = new FormData();
    formData.append("passport_image", file);

    setUploadingId(mutamerId);

    try {
      const result = await apiRequest(
        `mutamers/${mutamerId}/upload-passport/`,
        {
          method: "POST",
          body: formData,
        }
      );

      setPassportMessage(
        result.message || "Passport image uploaded successfully."
      );

      await loadGroup(false);
    } catch (err) {
      setPassportError(
        err.message || "Failed to upload passport image."
      );
    } finally {
      setUploadingId(null);
    }
  }

  // Delete Passport Image
  async function deletePassport(mutamerId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this passport image?"
    );

    if (!confirmed) return;

    setPassportError("");
    setPassportMessage("");
    setDeletingId(mutamerId);

    try {
      const result = await apiRequest(
        `mutamers/${mutamerId}/passport-image/`,
        {
          method: "DELETE",
        }
      );

      setPassportMessage(
        result.message || "Passport image deleted successfully."
      );

      await loadGroup(false);
    } catch (err) {
      setPassportError(
        err.message || "Failed to delete passport image."
      );
    } finally {
      setDeletingId(null);
    }
  }

  // Import Mutamer using MRZ
  async function importMutamer(e) {
    e.preventDefault();

    setImportError("");
    setImportMessage("");

    if (!mrzText.trim()) {
      setImportError("Please enter the MRZ lines.");
      return;
    }

    setImporting(true);

    try {
      const result = await apiRequest(`groups/${id}/import-mrz/`, {
        method: "POST",
        body: JSON.stringify({
          mrz_text: mrzText.trim(),
        }),
      });

      setImportMessage(
        `Import completed: ${result.created ?? 0} created, ${
          result.updated ?? 0
        } updated, ${result.failed ?? 0} failed.`
      );

      setMrzText("");

      await loadGroup(false);
    } catch (err) {
      setImportError(err.message || "Failed to import Mutamer.");
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return <p className="text-center mt-5">Loading group details...</p>;
  }

  if (error) {
    return (
      <div className="alert alert-danger">
        <p>{error}</p>
        <button className="btn btn-danger" onClick={() => loadGroup()}>
          Retry
        </button>
      </div>
    );
  }

  if (!group) return null;

  const mutamers = group.mutamers || [];
  const total = mutamers.length;

  const uploaded = mutamers.filter(
    (mutamer) => mutamer.has_passport_image
  ).length;

  const percentage = total
    ? Math.round((uploaded / total) * 100)
    : 0;

  return (
    <div>
      <Link to="/groups" className="btn btn-outline-secondary mb-3">
        Back to Groups
      </Link>

      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>{group.name}</h2>
        <span className="badge bg-primary">{group.status}</span>
      </div>

      {/* Group Information */}
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <p>
            <strong>Departure Date:</strong> {group.departure_date || "-"}
          </p>
          <p>
            <strong>Return Date:</strong> {group.return_date || "-"}
          </p>
          <p>
            <strong>Total Mutamers:</strong> {total}
          </p>
        </div>
      </div>

      {/* Passport Progress */}
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex justify-content-between mb-2">
            <strong>Passport Progress</strong>
            <span>{uploaded} / {total}</span>
          </div>

          <div
            className="progress"
            role="progressbar"
            aria-valuenow={percentage}
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              className="progress-bar"
              style={{ width: `${percentage}%` }}
            >
              {percentage}%
            </div>
          </div>
        </div>
      </div>

      {/* Add Mutamer from MRZ */}
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <h4 className="mb-3">Add Mutamer from MRZ</h4>

          <p className="text-muted">
            Paste the two MRZ lines from the passport.
          </p>

          <form onSubmit={importMutamer}>
            <textarea
              className="form-control mb-3"
              rows="4"
              placeholder={"P<JOR... \n1234567890..."}
              value={mrzText}
              onChange={(e) => setMrzText(e.target.value)}
              disabled={importing || group.status === "completed"}
            />

            {importError && (
              <div className="alert alert-danger">{importError}</div>
            )}

            {importMessage && (
              <div className="alert alert-success">{importMessage}</div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                importing ||
                group.status === "completed" ||
                !mrzText.trim()
              }
            >
              {importing ? "Importing..." : "Import Mutamer"}
            </button>

            {group.status === "completed" && (
              <p className="text-muted mt-2">
                Cannot add Mutamers to a completed group.
              </p>
            )}
          </form>
        </div>
      </div>

      {/* Passport Messages */}
      {passportError && (
        <div className="alert alert-danger">{passportError}</div>
      )}

      {passportMessage && (
        <div className="alert alert-success">{passportMessage}</div>
      )}

      {/* Mutamers Table */}
      <h4 className="mb-3">Mutamers</h4>

      <div className="table-responsive">
        <table className="table table-striped table-hover align-middle">
          <thead>
            <tr>
              <th>Name</th>
              <th>Passport Number</th>
              <th>Nationality</th>
              <th>Passport Image</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {mutamers.length > 0 ? (
              mutamers.map((mutamer) => (
                <tr key={mutamer.id}>
                  <td>{mutamer.full_name}</td>

                  <td>{mutamer.passport_number}</td>

                  <td>
                    {mutamer.nationality_name || mutamer.nationality}
                  </td>

                  <td>
                    {mutamer.has_passport_image ? (
                      <div>
                        {mutamer.passport_image_url && (
                          <a
                            href={mutamer.passport_image_url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={mutamer.passport_image_url}
                              alt={`${mutamer.full_name} passport`}
                              style={{
                                width: "90px",
                                height: "65px",
                                objectFit: "cover",
                                borderRadius: "6px",
                              }}
                            />
                          </a>
                        )}

                        <div className="text-success small mt-1">
                          Uploaded
                        </div>
                      </div>
                    ) : (
                      <span className="text-danger">Missing</span>
                    )}
                  </td>

                  <td>
                    <div className="d-flex flex-wrap gap-2">
                      <label
                        className={`btn btn-sm btn-primary mb-0 ${
                          uploadingId === mutamer.id ? "disabled" : ""
                        }`}
                      >
                        {uploadingId === mutamer.id
                          ? "Uploading..."
                          : mutamer.has_passport_image
                          ? "Replace"
                          : "Choose Passport"}

                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                          hidden
                          disabled={
                            uploadingId === mutamer.id ||
                            deletingId === mutamer.id
                          }
                          onChange={(e) =>
                            uploadPassport(mutamer.id, e)
                          }
                        />
                      </label>

                      {mutamer.has_passport_image && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          disabled={
                            group.status === "active" ||
                            deletingId === mutamer.id ||
                            uploadingId === mutamer.id
                          }
                          title={
                            group.status === "active"
                              ? "Cannot delete passport images from active groups."
                              : "Delete passport image"
                          }
                          onClick={() => deletePassport(mutamer.id)}
                        >
                          {deletingId === mutamer.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className="text-center">
                  No Mutamers in this group.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default GroupDetails;
