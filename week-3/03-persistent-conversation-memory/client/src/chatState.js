/**
 * Pure, immutable helpers for the chat collection.
 * Record: { id, createdAt, updatedAt, title, messages: [{ role, content, pending?, historyCount? }], loaded, error }
 *  - title: the server's stored title (first prompt, <=100 chars) or null for chats not saved yet
 *  - loaded: false for chats known only from GET /api/conversations until their messages are fetched
 */
export const TITLE_CHARS = 40;

export function makeChat(id = crypto.randomUUID(), createdAt = Date.now()) {
  return { id, createdAt, updatedAt: null, title: null, messages: [], loaded: true, error: "" };
}

/** Records for conversations listed by the server (messages are fetched lazily on selection). */
export function mergeServerList(chats, rows) {
  const next = { ...chats };
  for (const row of rows) {
    if (next[row.id]) continue; // keep the local copy (it may hold newer messages)
    const updatedAt = Date.parse(row.updatedAt) || 0;
    next[row.id] = { id: row.id, createdAt: updatedAt, updatedAt, title: row.title, messages: [], loaded: false, error: "" };
  }
  return next;
}

export function setLoadedMessages(chats, id, messages) {
  return update(chats, id, () => ({
    loaded: true,
    error: "",
    messages: messages.map(({ role, content }) => ({ role, content })),
  }));
}

export function chatTitle(chat) {
  const first = chat.messages.find((m) => m.role === "user");
  const text = (chat.title ?? first?.content ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "New chat";
  return text.length > TITLE_CHARS ? `${text.slice(0, TITLE_CHARS - 1)}…` : text;
}

/** Chats by latest activity (unsaved new chats use their creation time). */
export function chatList(chats) {
  return Object.values(chats).sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt));
}

function update(chats, id, change) {
  const chat = chats[id];
  if (!chat) return chats; // chat was removed meanwhile: drop the update
  return { ...chats, [id]: { ...chat, ...change(chat) } };
}

export function addChat(chats, chat) {
  return { ...chats, [chat.id]: chat };
}

export function removeChat(chats, id) {
  const { [id]: _removed, ...rest } = chats;
  return rest;
}

export function addPendingUserMessage(chats, id, content) {
  return update(chats, id, (chat) => ({
    error: "",
    messages: [...chat.messages, { role: "user", content, pending: true }],
  }));
}

/** Server succeeded (turn is now in MongoDB): confirm and append the reply to the ORIGINATING chat. */
export function completeTurn(chats, id, response, historyCount = null, now = Date.now()) {
  return update(chats, id, (chat) => ({
    error: "",
    updatedAt: now,
    messages: [
      ...chat.messages.map((m) => (m.pending ? { role: m.role, content: m.content } : m)),
      { role: "assistant", content: response, historyCount },
    ],
  }));
}

/** Server failed: drop the pending message (nothing was stored) and show the error. No assistant text is invented. */
export function failTurn(chats, id, error) {
  return update(chats, id, (chat) => ({ error, messages: chat.messages.filter((m) => !m.pending) }));
}

export function setChatError(chats, id, error) {
  return update(chats, id, () => ({ error }));
}
