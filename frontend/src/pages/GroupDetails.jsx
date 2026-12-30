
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

      // Update the group and Mutamers list without page reload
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
              <div className="alert alert-danger">
                {importError}
              </div>
            )}

            {importMessage && (
              <div className="alert alert-success">
                {importMessage}
              </div>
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

      {/* Mutamers Table */}
      <h4 className="mb-3">Mutamers</h4>

      <div className="table-responsive">
        <table className="table table-striped table-hover">
          <thead>
            <tr>
              <th>Name</th>
              <th>Passport Number</th>
              <th>Nationality</th>
              <th>Passport Image</th>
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
                      <span className="text-success">Uploaded</span>
                    ) : (
                      <span className="text-danger">Missing</span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="4" className="text-center">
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
