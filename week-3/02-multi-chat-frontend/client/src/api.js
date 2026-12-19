const API = import.meta.env?.VITE_API_URL ?? "/api";

async function request(path, options) {
  let res;
  try {
    res = await fetch(API + path, { headers: { "Content-Type": "application/json" }, ...options });
  } catch {
    throw new Error("Cannot reach the tutor server. Is it running?");
  }
  if (res.status === 204) return { data: null, res };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.error || `Request failed (HTTP ${res.status}).`), { status: res.status });
  }
  return { data, res };
}

/** POST /api/tutor/chat with the selected conversation ID. */
export async function sendTutorMessage(conversationId, prompt) {
  const { data, res } = await request("/tutor/chat", {
    method: "POST",
    body: JSON.stringify({ conversationId, prompt }),
  });
  if (typeof data?.response !== "string" || !data.response.trim()) {
    throw new Error("The tutor returned an empty reply.");
  }
  const historyHeader = res.headers.get("x-history-messages");
  return {
    conversationId: data.conversationId,
    response: data.response,
    historyCount: historyHeader === null ? null : Number(historyHeader),
  };
}

/** DELETE /api/tutor/conversations/:id - clears that conversation's server (RAM) history. */
export async function deleteServerConversation(conversationId) {
  await request(`/tutor/conversations/${encodeURIComponent(conversationId)}`, { method: "DELETE" });
}
