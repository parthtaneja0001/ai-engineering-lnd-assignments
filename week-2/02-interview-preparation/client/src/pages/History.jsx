import React, { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";
import ProfileSelect from "./ProfileSelect.jsx";

const verdictClass = (v = "") => (v === "Correct" ? "ok" : v === "Partially correct" ? "warn" : "bad");

export default function History({ profiles, profileId, onSelect }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Always loaded from GET /api/profiles/:id/reviews, so feedback survives a page refresh.
  const load = useCallback(async () => {
    if (!profileId) return setReviews([]);
    setLoading(true);
    setError("");
    try {
      setReviews(await api(`/profiles/${profileId}/reviews`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1>Feedback history</h1>
      <section className="panel">
        <div className="formgrid">
          <ProfileSelect profiles={profiles} value={profileId} onChange={onSelect} />
        </div>
        <button className="secondary" disabled={!profileId || loading} onClick={load}>{loading ? "Loading…" : "Reload"}</button>
      </section>
      {error && <div role="alert" className="error">{error} <button className="secondary" onClick={load}>Retry</button></div>}
      {profileId && !loading && !error && !reviews.length && <p>No saved feedback for this profile yet.</p>}
      {reviews.map((r) => (
        <article key={r._id} className="review">
          <div className="review-head">
            <span className={`tag ${verdictClass(r.verdict)}`}>{r.verdict}</span>
            <span className="tag muted">{r.rubric}</span>
            <span className="meta">{new Date(r.createdAt).toLocaleString()}</span>
          </div>
          <h2>{r.question}</h2>
          <details>
            <summary>Your answer</summary>
            <p className="notes">{r.answer}</p>
          </details>
          <pre>{r.feedback}</pre>
        </article>
      ))}
    </>
  );
}
