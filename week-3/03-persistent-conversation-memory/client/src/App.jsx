import React, { useEffect, useRef, useState } from "react";
import { sendTutorMessage, deleteServerConversation, listConversations, fetchMessages } from "./api.js";
import {
  makeChat, chatTitle, chatList, addChat, removeChat, mergeServerList, setLoadedMessages,
  addPendingUserMessage, completeTurn, failTurn, setChatError,
} from "./chatState.js";

const MAX_PROMPT = 4000;

export default function App() {
  // Lazy initializers: one UUID for the starting chat; later UUIDs only in the New chat handler.
  const [chats, setChats] = useState(() => {
    const first = makeChat();
    return { [first.id]: first };
  });
  const [activeId, setActiveId] = useState(() => Object.keys(chats)[0]);
  const [prompt, setPrompt] = useState("");
  const [pendingId, setPendingId] = useState(null); // chat waiting for a model reply
  const [loadingId, setLoadingId] = useState(null); // chat whose transcript is being fetched
  const [deleting, setDeleting] = useState(false);
  const [listState, setListState] = useState({ loading: true, error: "" });
  const transcriptRef = useRef(null);

  const active = chats[activeId];
  const busy = pendingId !== null || loadingId !== null || deleting;

  // Bonus: reopen saved chats after a refresh - list comes from MongoDB via GET /api/conversations.
  useEffect(() => {
    let current = true;
    listConversations()
      .then((rows) => current && setChats((prev) => mergeServerList(prev, rows)))
      .then(() => current && setListState({ loading: false, error: "" }))
      .catch((err) => current && setListState({ loading: false, error: `Could not load saved chats: ${err.message}` }));
    return () => { current = false; };
  }, []);

  useEffect(() => {
    const box = transcriptRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [active?.messages.length, busy]);

  function newChat() {
    if (busy) return;
    const chat = makeChat();
    setChats((prev) => addChat(prev, chat));
    setActiveId(chat.id);
    setPrompt("");
  }

  async function selectChat(id) {
    if (busy || id === activeId) return;
    setActiveId(id);
    setPrompt("");
    if (chats[id]?.loaded) return;
    setLoadingId(id); // fetch the stored transcript once: GET /api/conversations/:id/messages
    try {
      const messages = await fetchMessages(id);
      setChats((prev) => setLoadedMessages(prev, id, messages));
    } catch (err) {
      setChats((prev) => setChatError(prev, id, `Could not load this chat: ${err.message}`));
    } finally {
      setLoadingId(null);
    }
  }

  async function retryLoad() {
    const id = activeId;
    setLoadingId(id);
    try {
      const messages = await fetchMessages(id);
      setChats((prev) => setLoadedMessages(prev, id, messages));
    } catch (err) {
      setChats((prev) => setChatError(prev, id, `Could not load this chat: ${err.message}`));
    } finally {
      setLoadingId(null);
    }
  }

  async function send(event) {
    event.preventDefault();
    if (busy || !active.loaded) return;
    const originId = activeId; // captured BEFORE awaiting
    const text = prompt.trim();
    if (!text) {
      setChats((prev) => setChatError(prev, originId, "Type a question before sending."));
      return;
    }
    setPendingId(originId);
    setChats((prev) => addPendingUserMessage(prev, originId, text));
    setPrompt("");
    try {
      const reply = await sendTutorMessage(originId, text);
      if (reply.conversationId !== originId) throw new Error("The server answered for a different conversation.");
      setChats((prev) => completeTurn(prev, originId, reply.response, reply.historyCount));
    } catch (err) {
      setChats((prev) => failTurn(prev, originId, err.message));
      setPrompt((current) => current || text);
    } finally {
      setPendingId(null);
    }
  }

  async function deleteChat() {
    if (busy || !active) return;
    if (!window.confirm("Delete this chat permanently (also from the database)?")) return;
    const id = active.id;
    setDeleting(true);
    try {
      await deleteServerConversation(id); // MongoDB documents for this ID
      let next = removeChat(chats, id);   // local record
      if (!Object.keys(next).length) {
        const fresh = makeChat();
        next = { [fresh.id]: fresh };
      }
      const nextActive = chatList(next).find((c) => c.loaded) ?? chatList(next)[0];
      setChats(next);
      setActiveId(nextActive.id);
      setPrompt("");
      if (!nextActive.loaded) {
        const messages = await fetchMessages(nextActive.id).catch(() => null);
        if (messages) setChats((prev) => setLoadedMessages(prev, nextActive.id, messages));
      }
    } catch (err) {
      setChats((prev) => setChatError(prev, id, `Could not delete: ${err.message}`));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar" aria-label="Chats">
        <div className="brand">Coding <span>Tutor</span></div>
        <button type="button" onClick={newChat} disabled={busy}>+ New chat</button>
        {listState.loading && <small className="list-status">Loading saved chats…</small>}
        {listState.error && <div className="error" role="alert">{listState.error}</div>}
        <nav className="chat-list">
          {chatList(chats).map((chat) => (
            <button
              type="button"
              key={chat.id}
              className="chat-item"
              aria-current={chat.id === activeId ? "true" : undefined}
              disabled={busy && chat.id !== activeId}
              title={chat.id}
              onClick={() => selectChat(chat.id)}
            >
              <span className="chat-title">{chatTitle(chat)}</span>
              <small>
                {chat.loaded ? `${chat.messages.filter((m) => !m.pending).length} messages` : "saved"}
                {chat.updatedAt ? ` · ${new Date(chat.updatedAt).toLocaleTimeString()}` : " · not saved yet"}
              </small>
            </button>
          ))}
        </nav>
        <footer>Chats are saved in MongoDB after each successful reply and reload after a refresh. IDs are not accounts: anyone with an ID could open that chat.</footer>
      </aside>

      <main className="chat">
        <header className="chat-header">
          <div>
            <h1>{chatTitle(active)}</h1>
            <code className="chat-id" data-testid="active-id">conversationId: {active.id}</code>
          </div>
          <button type="button" className="danger" onClick={deleteChat} disabled={busy}>Delete chat</button>
        </header>

        <div className="messages" ref={transcriptRef} role="log" aria-live="polite">
          {loadingId === activeId && <p className="status" role="status">Loading saved messages…</p>}
          {active.loaded && active.messages.length === 0 && (
            <p className="empty">New conversation. Ask a coding question to start - other chats are not shared with this one.</p>
          )}
          {active.messages.map((message, index) => (
            <div key={index} className={`bubble ${message.role}${message.pending ? " pending" : ""}`}>
              <strong>{message.role === "user" ? "You" : "Tutor"}</strong>
              <p>{message.content}</p>
              {message.role === "assistant" && Number.isInteger(message.historyCount) && (
                <small className="meta">server loaded {message.historyCount} earlier messages from MongoDB for the model</small>
              )}
            </div>
          ))}
          {pendingId === activeId && <p className="status" role="status">Tutor is thinking…</p>}
        </div>

        {active.error && (
          <div className="error" role="alert">
            {active.error}
            {!active.loaded && <button type="button" className="link" onClick={retryLoad} disabled={busy}>Retry</button>}
          </div>
        )}

        <form onSubmit={send} className="composer">
          <textarea
            aria-label="Message"
            placeholder="Ask a coding question…"
            maxLength={MAX_PROMPT}
            value={prompt}
            disabled={busy || !active.loaded}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) send(e);
            }}
          />
          <button type="submit" disabled={busy || !active.loaded}>{pendingId ? "Sending…" : "Send"}</button>
        </form>
      </main>
    </div>
  );
}
