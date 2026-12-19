import React, { useCallback, useEffect, useState } from "react";
import { api } from "./services/api.js";
import Profiles from "./pages/Profiles.jsx";
import Practice from "./pages/Practice.jsx";
import History from "./pages/History.jsx";

const PAGES = { profiles: "Profiles", practice: "Practice", history: "Feedback history" };

/** Page + selected profile live in the URL hash (#/history/<id>) so a refresh reopens the same view. */
function readHash() {
  const [, page = "profiles", profileId = ""] = window.location.hash.split("/");
  return { page: PAGES[page] ? page : "profiles", profileId };
}

export default function App() {
  const [{ page, profileId }, setRoute] = useState(readHash);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setProfiles(await api("/profiles"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles();
    const onHash = () => setRoute(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [loadProfiles]);

  const navigate = (nextPage, nextProfileId = profileId) => {
    window.location.hash = `/${nextPage}${nextProfileId ? `/${nextProfileId}` : ""}`;
  };
  const selectProfile = (id) => navigate(page, id);
  const selectedId = profiles.some((p) => p._id === profileId) ? profileId : "";

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          InterviewPrep <span>AI</span>
        </div>
        <small>PRACTICE WORKSPACE</small>
        <nav>
          {Object.entries(PAGES).map(([key, label]) => (
            <button key={key} className={page === key ? "active" : ""} onClick={() => navigate(key)}>
              {label}
            </button>
          ))}
        </nav>
        <footer>Stateless model calls · feedback saved in MongoDB</footer>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            Could not load profiles: {error}{" "}
            <button className="secondary" onClick={loadProfiles}>Retry</button>
          </div>
        )}
        {loading && <p role="status">Loading profiles…</p>}
        {page === "profiles" && (
          <Profiles profiles={profiles} onCreated={loadProfiles} onPractice={(id) => navigate("practice", id)} />
        )}
        {page === "practice" && <Practice profiles={profiles} profileId={selectedId} onSelect={selectProfile} onHistory={() => navigate("history")} />}
        {page === "history" && <History profiles={profiles} profileId={selectedId} onSelect={selectProfile} />}
      </main>
    </div>
  );
}
