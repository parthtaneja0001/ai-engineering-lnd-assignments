import React, { useEffect, useRef, useState } from "react";
import { api } from "../services/api.js";

// Preview -> (Regenerate)* -> Confirm & save. Preview/regenerate never save;
// only Confirm writes a StudyPlan (server: POST /api/plans/confirm).
export default function AiPlanPreview({ goals, onSaved }) {
  const [goalId, setGoalId] = useState(""),
    [preview, setPreview] = useState(null),
    [draft, setDraft] = useState(""),
    [status, setStatus] = useState("idle"), // idle | generating | saving
    [error, setError] = useState(""),
    [stale, setStale] = useState(false),
    [notice, setNotice] = useState("");
  const requestRef = useRef(0); // ignore late responses for a previously selected goal

  const goal = goals.find((g) => g._id === goalId);
  // Goal edited (e.g. on the Goals page) after the preview -> preview is stale.
  const goalChanged = !!(preview && goal && goal.updatedAt !== preview.goalVersion);

  useEffect(() => {
    if (goalId && !goal) selectGoal(""); // selected goal was deleted
  }, [goals]);

  function selectGoal(id) {
    requestRef.current += 1;
    setGoalId(id);
    setPreview(null);
    setDraft("");
    setError("");
    setStale(false);
    setNotice("");
    setStatus("idle");
  }

  async function generate() {
    const ticket = ++requestRef.current;
    setStatus("generating");
    setError("");
    setNotice("");
    try {
      const data = await api("/plans/preview", "POST", { goalId });
      if (ticket !== requestRef.current) return;
      setPreview(data);
      setDraft(data.generatedPlan);
      setStale(false);
    } catch (e) {
      if (ticket !== requestRef.current) return;
      setError(e.message);
    } finally {
      if (ticket === requestRef.current) setStatus("idle");
    }
  }

  async function confirmSave() {
    if (status !== "idle") return; // ignore double clicks (server is idempotent too)
    const ticket = requestRef.current;
    setStatus("saving");
    setError("");
    try {
      const saved = await api("/plans/confirm", "POST", {
        goalId: preview.goalId,
        goalVersion: preview.goalVersion,
        generatedPlan: draft,
        previewId: preview.previewId,
        days: preview.days,
      });
      if (ticket !== requestRef.current) return;
      setPreview(null);
      setDraft("");
      setNotice(`Saved "${saved.title}".`);
      await onSaved();
    } catch (e) {
      if (ticket !== requestRef.current) return;
      if (e.status === 409) {
        setStale(true);
        setError("This goal changed after the preview. Click Preview again to generate a fresh plan before saving.");
        // Refresh goals so the next preview is compared with the goal's current updatedAt.
        await onSaved();
      } else setError(e.message);
    } finally {
      if (ticket === requestRef.current) setStatus("idle");
    }
  }

  const blank = !draft.trim();
  const tooLong = draft.length > 50000;

  return (
    <section className="panel">
      <h2>✨ AI study plan</h2>
      <p>Preview a plan built from your saved goal. Nothing is saved until you confirm.</p>
      <label>
        Study goal
        <select value={goalId} onChange={(e) => selectGoal(e.target.value)} disabled={status !== "idle"}>
          <option value="">Select a goal</option>
          {goals.map((g) => (
            <option key={g._id} value={g._id}>
              {g.subject} · due {g.deadline.slice(0, 10)} · {g.hoursPerDay} h/day
            </option>
          ))}
        </select>
      </label>
      <div className="actions">
        <button type="button" disabled={!goalId || status !== "idle"} onClick={generate}>
          {status === "generating" ? "Generating…" : preview ? "Regenerate" : "Preview plan"}
        </button>
      </div>
      {status === "generating" && <p role="status">Asking the AI planner… this can take a few seconds.</p>}
      {error && <div role="alert" className="error">{error}</div>}
      {notice && <p role="status" className="success">{notice}</p>}
      {preview && (
        <div className="preview">
          <div className="stats">
            <article><small>Study days (incl. today)</small><h2>{preview.days}</h2></article>
            <article><small>Total budget</small><h2>{preview.availableHours} h</h2></article>
            <article><small>Deadline</small><h2>{goal?.deadline.slice(0, 10)}</h2></article>
          </div>
          {(stale || goalChanged) && (
            <div role="alert" className="error">The goal has changed since this preview. Preview again to get a plan for the current goal.</div>
          )}
          {preview.budgetCheck && !preview.budgetCheck.ok && (
            <div role="alert" className="warning">
              <strong>Budget check:</strong> the AI draft does not fully fit your time budget
              ({preview.days} days × {goal?.hoursPerDay} h). Edit the draft or Regenerate before saving.
              <ul>{preview.budgetCheck.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
          <label>
            Draft plan (you may edit it before saving)
            <textarea className="plan-draft" value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <small>{draft.length.toLocaleString()} / 50,000 characters{blank ? " · draft is empty" : ""}{tooLong ? " · too long" : ""}</small>
          <div className="actions">
            <button type="button" disabled={status !== "idle" || blank || tooLong || stale || goalChanged} onClick={confirmSave}>
              {status === "saving" ? "Saving…" : "Confirm & save"}
            </button>
            <button type="button" className="secondary" disabled={status !== "idle"} onClick={() => selectGoal(goalId)}>
              Discard
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
