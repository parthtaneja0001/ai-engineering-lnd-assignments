import React, { useState } from "react";
import { api } from "../services/api.js";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const empty = { role: "", experienceLevel: "Intermediate", topics: "" };

export default function Profiles({ profiles, onCreated, onPractice }) {
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(e) {
    e.preventDefault();
    const topics = form.topics.split(",").map((t) => t.trim()).filter(Boolean);
    if (!topics.length) return setError("Add at least one topic.");
    setBusy(true);
    setError("");
    try {
      await api("/profiles", "POST", { role: form.role, experienceLevel: form.experienceLevel, topics });
      setForm(empty);
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Interview profiles</h1>
      <section className="panel">
        <h2>New profile</h2>
        <form onSubmit={submit}>
          <div className="formgrid">
            <label>
              Role
              <input required maxLength={100} placeholder="Frontend Developer" value={form.role} onChange={(e) => set("role", e.target.value)} />
            </label>
            <label>
              Experience level
              <select value={form.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)}>
                {LEVELS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label>
              Topics (comma separated)
              <input required placeholder="JavaScript, React, browser APIs" value={form.topics} onChange={(e) => set("topics", e.target.value)} />
            </label>
          </div>
          {error && <div role="alert" className="error">{error}</div>}
          <button disabled={busy}>{busy ? "Saving…" : "Create profile"}</button>
        </form>
      </section>
      <div className="cards">
        {profiles.map((p) => (
          <article key={p._id}>
            <span className="tag">{p.experienceLevel}</span>
            <h2>{p.role}</h2>
            <p>{p.topics.join(", ")}</p>
            <div className="actions">
              <button className="secondary" onClick={() => onPractice(p._id)}>Practice</button>
            </div>
          </article>
        ))}
      </div>
      {!profiles.length && <p>No profiles yet. Create one above or run <code>npm run seed</code> in the server.</p>}
    </>
  );
}
