/**
 * Pure, immutable helpers for the chat collection.
 * State shape: { [id]: { id, createdAt, messages: [{ role, content, pending?, historyCount? }], error } }
 * The title is derived from the first user message, so it never needs its own state.
 */
export const TITLE_CHARS = 40;

export function makeChat(id = crypto.randomUUID(), createdAt = Date.now()) {
  return { id, createdAt, messages: [], error: "" };
}

export function chatTitle(chat) {
  const first = chat.messages.find((m) => m.role === "user");
  if (!first) return "New chat";
  const text = first.content.replace(/\s+/g, " ").trim();
  return text.length > TITLE_CHARS ? `${text.slice(0, TITLE_CHARS - 1)}…` : text;
}

/** Chats newest first for the sidebar. */
export function chatList(chats) {
  return Object.values(chats).sort((a, b) => b.createdAt - a.createdAt);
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

/** Shows the user's message immediately, marked pending until the server answers. */
export function addPendingUserMessage(chats, id, content) {
  return update(chats, id, (chat) => ({
    error: "",
    messages: [...chat.messages, { role: "user", content, pending: true }],
  }));
}

/** Server succeeded: confirm the user message and append the reply to the ORIGINATING chat. */
export function completeTurn(chats, id, response, historyCount = null) {
  return update(chats, id, (chat) => ({
    error: "",
    messages: [
      ...chat.messages.map((m) => (m.pending ? { role: m.role, content: m.content } : m)),
      { role: "assistant", content: response, historyCount },
    ],
  }));
}

/** Server failed: remove the pending user message (it was not stored) and show the error. No assistant text is invented. */
export function failTurn(chats, id, error) {
  return update(chats, id, (chat) => ({
    error,
    messages: chat.messages.filter((m) => !m.pending),
  }));
}

export function setChatError(chats, id, error) {
  return update(chats, id, () => ({ error }));
}

export function clearMessages(chats, id) {
  return update(chats, id, () => ({ messages: [], error: "" }));
}
