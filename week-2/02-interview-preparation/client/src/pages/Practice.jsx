import React, { useEffect, useState } from "react";
import { api } from "../services/api.js";
import ProfileSelect from "./ProfileSelect.jsx";

const RUBRICS = {
  conceptual: "Conceptual — correctness, missing concepts, reasoning, practical understanding",
  coding: "Coding — correctness, edge cases & complexity, code quality, reasoning",
};

const toQuestions = (text = "") =>
  text.split("\n").map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);

export default function Practice({ profiles, profileId, onSelect, onHistory }) {
  const [count, setCount] = useState(5);
  const [sets, setSets] = useState([]);
  const [setsLoading, setSetsLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [review, setReview] = useState(null);

  // Load this profile's saved practice sets (so generated questions also survive a refresh).
  useEffect(() => {
    setSets([]);
    setReview(null);
    setGenError("");
    setReviewError("");
    if (!profileId) return;
    let active = true;
    setSetsLoading(true);
    api(`/profiles/${profileId}/practice-sets`)
      .then((data) => active && setSets(data))
      .catch((e) => active && setGenError(e.message))
      .finally(() => active && setSetsLoading(false));
    return () => { active = false; };
  }, [profileId]);

  async function generate(e) {
    e.preventDefault();
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 10) return setGenError("Question count must be a whole number from 1 to 10.");
    setGenerating(true);
    setGenError("");
    try {
      const created = await api("/practice/generate", "POST", { profileId, questionCount: n });
      setSets((s) => [created, ...s]);
    } catch (err) {
      setGenError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    setReviewing(true);
    setReviewError("");
    setReview(null);
    try {
      setReview(await api("/practice/review", "POST", { profileId, question, answer, rubric }));
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setReviewing(false);
    }
  }

  const latest = sets[0];

  return (
    <>
      <h1>Practice</h1>
      <section className="panel">
        <h2>1. Generate questions</h2>
        <form onSubmit={generate}>
          <div className="formgrid">
            <ProfileSelect profiles={profiles} value={profileId} onChange={onSelect} />
            <label>
              Number of questions (1–10)
              <input type="number" min="1" max="10" step="1" required value={count} onChange={(e) => setCount(e.target.value)} />
            </label>
          </div>
          <button disabled={!profileId || generating}>{generating ? "Generating…" : "Generate questions"}</button>
        </form>
        {genError && <div role="alert" className="error">{genError}</div>}
        {setsLoading && <p role="status">Loading saved question sets…</p>}
        {latest && (
          <div className="questions">
            <p className="meta">Saved set · {new Date(latest.createdAt).toLocaleString()} · click a question to answer it</p>
            <ol>
              {toQuestions(latest.questionsText).map((q, i) => (
                <li key={i}>
                  <button type="button" className={`question ${q === question ? "selected" : ""}`} onClick={() => setQuestion(q)}>
                    {q}
                  </button>
                </li>
              ))}
            </ol>
            {sets.length > 1 && <p className="meta">{sets.length - 1} older saved set(s) for this profile.</p>}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>2. Answer and get feedback</h2>
        <form onSubmit={submitReview}>
          <label>
            Question
            <textarea required maxLength={1000} placeholder="Pick a question above or type one, e.g. Explain closures" value={question} onChange={(e) => setQuestion(e.target.value)} />
          </label>
          <label>
            Your answer
            <textarea required maxLength={5000} className="tall" value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </label>
          <label>
            Rubric
            <select value={rubric} onChange={(e) => setRubric(e.target.value)}>
              {Object.entries(RUBRICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <button disabled={!profileId || reviewing}>{reviewing ? "Evaluating…" : "Get feedback"}</button>
          {!profileId && <p className="meta">Select a profile first.</p>}
        </form>
        {reviewError && <div role="alert" className="error">{reviewError}</div>}
        {review && (
          <div className="feedback">
            <span className="tag">{review.verdict}</span> <span className="tag muted">{review.rubric}</span>
            <pre>{review.feedback}</pre>
            <p className="meta">Saved to feedback history. <button type="button" className="link" onClick={onHistory}>Open history</button></p>
          </div>
        )}
      </section>
    </>
  );
}
