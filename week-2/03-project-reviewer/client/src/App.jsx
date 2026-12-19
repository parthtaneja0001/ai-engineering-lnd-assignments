import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { MOCK_RUBRIC } from "./mockRubric.js";

const SELECTED_KEY = "project-reviewer:selectedSubmission";
const fmt = (d) => (d ? new Date(d).toLocaleString() : "");

function ErrorBox({ error }) {
  return error ? <div className="error" role="alert">{error}</div> : null;
}

function RubricForm({ onCreated }) {
  const [form, setForm] = useState(() => structuredClone(MOCK_RUBRIC));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const setCriterion = (i, key, value) =>
    setForm((f) => ({ ...f, criteria: f.criteria.map((c, j) => (j === i ? { ...c, [key]: value } : c)) }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const rubric = await api("/rubrics", "POST", form);
      onCreated(rubric);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Create rubric</h2>
      <p className="hint">Prefilled with the synthetic mock rubric. Edit freely; at least one criterion is required.</p>
      <ErrorBox error={error} />
      <label>Title<input value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
      <label>
        Assignment instructions
        <textarea value={form.assignmentInstructions} maxLength={4000}
          onChange={(e) => setForm({ ...form, assignmentInstructions: e.target.value })} />
      </label>
      <div className="criteria">
        {form.criteria.map((c, i) => (
          <div className="criterion" key={i}>
            <input aria-label={`Criterion ${i + 1} name`} placeholder="Name" value={c.name} maxLength={80}
              onChange={(e) => setCriterion(i, "name", e.target.value)} />
            <input aria-label={`Criterion ${i + 1} description`} placeholder="Description" value={c.description} maxLength={500}
              onChange={(e) => setCriterion(i, "description", e.target.value)} />
            <button type="button" className="secondary" disabled={form.criteria.length <= 1}
              onClick={() => setForm((f) => ({ ...f, criteria: f.criteria.filter((_, j) => j !== i) }))}>Remove</button>
          </div>
        ))}
      </div>
      <div className="actions">
        <button type="button" className="secondary" disabled={form.criteria.length >= 12}
          onClick={() => setForm((f) => ({ ...f, criteria: [...f.criteria, { name: "", description: "" }] }))}>Add criterion</button>
        <button disabled={busy}>{busy ? "Saving..." : "Save rubric"}</button>
      </div>
    </form>
  );
}

const EMPTY_SUBMISSION = { rubricId: "", projectName: "", summary: "", codeExcerpt: "" };

function SubmissionForm({ rubrics, onCreated }) {
  const [form, setForm] = useState(EMPTY_SUBMISSION);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const rubricId = form.rubricId || rubrics[0]?._id || "";

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const submission = await api("/submissions", "POST", { ...form, rubricId });
      setForm({ ...EMPTY_SUBMISSION, rubricId });
      onCreated(submission);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>New submission</h2>
      <p className="hint">Synthetic data only. The code excerpt is optional.</p>
      <ErrorBox error={error} />
      <label>
        Rubric
        <select value={rubricId} onChange={(e) => setForm({ ...form, rubricId: e.target.value })}>
          {rubrics.length === 0 && <option value="">Create a rubric first</option>}
          {rubrics.map((r) => <option key={r._id} value={r._id}>{r.title}</option>)}
        </select>
      </label>
      <label>Project name<input value={form.projectName} maxLength={120} onChange={(e) => setForm({ ...form, projectName: e.target.value })} /></label>
      <label>Summary<textarea value={form.summary} maxLength={4000} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
      <label>
        Code excerpt (optional)
        <textarea className="code" value={form.codeExcerpt} maxLength={8000}
          onChange={(e) => setForm({ ...form, codeExcerpt: e.target.value })} />
      </label>
      <div className="actions"><button disabled={busy || !rubricId}>{busy ? "Saving..." : "Save submission"}</button></div>
    </form>
  );
}

function DraftCard({ review, approvalLocked, onApproved }) {
  const [text, setText] = useState(review.draftFeedback);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const edited = text !== review.draftFeedback;

  async function approve() {
    setBusy(true);
    setError("");
    try {
      await api(`/reviews/${review._id}/approve`, "PATCH", { finalFeedback: text });
      onApproved();
    } catch (err) {
      setError(err.message);
      if (err.status === 409) onApproved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="review draft">
      <div className="review-head">
        <span className="tag draft">AI draft</span>
        <small>Generated {fmt(review.createdAt)} {review.model && `· ${review.model}`}</small>
      </div>
      <ErrorBox error={error} />
      <label>
        Edit before approving {edited && <span className="tag">edited</span>}
        <textarea className="feedback" value={text} maxLength={10000} onChange={(e) => setText(e.target.value)} disabled={approvalLocked} />
      </label>
      <div className="actions">
        <button className="approve" onClick={approve} disabled={busy || approvalLocked || !text.trim()}>
          {busy ? "Approving..." : "Approve as final feedback"}
        </button>
        {edited && !approvalLocked && <button className="secondary" onClick={() => setText(review.draftFeedback)}>Reset to AI draft</button>}
      </div>
      {approvalLocked && <p className="hint">This submission already has approved feedback. This draft is kept for comparison only.</p>}
    </article>
  );
}

function ApprovedCard({ review }) {
  return (
    <article className="review approved">
      <div className="review-head">
        <span className="tag approved">Instructor-approved</span>
        <small>Approved {fmt(review.approvedAt)}</small>
      </div>
      <h3>Final feedback (released)</h3>
      <div className="readonly">{review.finalFeedback}</div>
      <details>
        <summary>Original AI draft (not released)</summary>
        <div className="readonly muted">{review.draftFeedback}</div>
      </details>
    </article>
  );
}

function ReviewPanel({ submission, onChanged }) {
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReviews(await api(`/submissions/${submission._id}/reviews`));
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [submission._id]);

  useEffect(() => { load(); }, [load]);

  async function generate() {
    setGenerating(true);
    setError("");
    try {
      await api(`/submissions/${submission._id}/reviews`, "POST");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  const approved = reviews.filter((r) => r.status === "approved");
  const drafts = reviews.filter((r) => r.status === "draft");

  return (
    <section className="panel">
      <div className="review-head">
        <div>
          <h2>{submission.projectName}</h2>
          <small>Rubric: {submission.rubricId?.title ?? "missing rubric"} · <span className={`tag ${submission.status}`}>{submission.status}</span></small>
        </div>
        <button onClick={generate} disabled={generating}>
          {generating ? "Generating..." : reviews.length ? "Generate another draft" : "Generate draft review"}
        </button>
      </div>
      <details className="evidence">
        <summary>Submitted evidence</summary>
        <h3>Summary</h3>
        <div className="readonly">{submission.summary}</div>
        <h3>Code excerpt</h3>
        {submission.codeExcerpt ? <pre>{submission.codeExcerpt}</pre> : <p className="hint">No code excerpt provided.</p>}
      </details>
      <ErrorBox error={error} />
      {loading && reviews.length === 0 && <p className="hint">Loading reviews...</p>}
      {!loading && reviews.length === 0 && <p className="hint">No reviews yet. Generate a draft; it will not be approved automatically.</p>}
      {approved.map((r) => <ApprovedCard key={r._id} review={r} />)}
      {drafts.map((r) => (
        <DraftCard key={r._id} review={r} approvalLocked={approved.length > 0}
          onApproved={async () => { await load(); onChanged(); }} />
      ))}
    </section>
  );
}

export default function App() {
  const [rubrics, setRubrics] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(SELECTED_KEY) || "");
  const [tab, setTab] = useState("review");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([api("/rubrics"), api("/submissions")]);
      setRubrics(r);
      setSubmissions(s);
      setError("");
    } catch (err) {
      setError(`Could not load data: ${err.message}`);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const select = (id) => {
    setSelectedId(id);
    localStorage.setItem(SELECTED_KEY, id);
    setTab("review");
  };
  const selected = submissions.find((s) => s._id === selectedId);

  return (
    <div className="layout">
      <aside>
        <div className="brand">Review<span>Desk</span></div>
        <small>AI DRAFTS · HUMAN APPROVAL</small>
        <nav>
          <button className={tab === "review" ? "active" : ""} onClick={() => setTab("review")}>Submissions</button>
          <button className={tab === "submission" ? "active" : ""} onClick={() => setTab("submission")}>New submission</button>
          <button className={tab === "rubric" ? "active" : ""} onClick={() => setTab("rubric")}>New rubric</button>
        </nav>
        <footer>Synthetic data only. AI output is a draft until an instructor approves it.</footer>
      </aside>
      <main>
        <h1>Project submission reviews</h1>
        <ErrorBox error={error} />
        {tab === "rubric" && <RubricForm onCreated={async () => { await refresh(); setTab("submission"); }} />}
        {tab === "submission" && <SubmissionForm rubrics={rubrics} onCreated={async (s) => { await refresh(); select(s._id); }} />}
        {tab === "review" && (
          <div className="grid">
            <section className="panel list">
              <h2>Submissions ({submissions.length})</h2>
              {submissions.length === 0 && <p className="hint">No submissions yet. Run <code>npm run seed</code> or create one.</p>}
              {submissions.map((s) => (
                <button key={s._id} className="item" aria-pressed={s._id === selectedId} onClick={() => select(s._id)}>
                  <strong>{s.projectName}</strong>
                  <span className={`tag ${s.status}`}>{s.status}</span>
                  <small>{s.rubricId?.title ?? "missing rubric"} · {fmt(s.createdAt)}</small>
                </button>
              ))}
            </section>
            {selected ? <ReviewPanel key={selected._id} submission={selected} onChanged={refresh} />
              : <section className="panel"><p className="hint">Select a submission to view or generate reviews.</p></section>}
          </div>
        )}
      </main>
    </div>
  );
}
