const base = import.meta.env.VITE_API_URL || "/api";

/** Small fetch wrapper: JSON in/out, throws Error(message) with .status on non-2xx. */
export async function api(path, method = "GET", body) {
  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new Error("Cannot reach the server. Is it running on port 4202?"), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  return data;
}

export const profileLabel = (p) => `${p.role} · ${p.experienceLevel}`;
