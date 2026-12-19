import React from "react";
import { profileLabel } from "../services/api.js";

export default function ProfileSelect({ profiles, value, onChange }) {
  return (
    <label>
      Interview profile
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select a profile…</option>
        {profiles.map((p) => (
          <option key={p._id} value={p._id}>
            {profileLabel(p)} — {p.topics.join(", ")}
          </option>
        ))}
      </select>
    </label>
  );
}
