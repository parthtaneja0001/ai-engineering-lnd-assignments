import React, { useEffect, useRef, useState } from "react";
import { sendTutorMessage, deleteServerConversation } from "./api.js";
import {
  makeChat, chatTitle, chatList, addChat, removeChat,
  addPendingUserMessage, completeTurn, failTurn, setChatError,
} from "./chatState.js";

const MAX_PROMPT = 4000;

export default function App() {
  // Lazy initializers: crypto.randomUUID() runs once for the first chat, not on every render or request.
  const [chats, setChats] = useState(() => {
    const first = makeChat();
    return { [first.id]: first };
  });
  const [activeId, setActiveId] = useState(() => Object.keys(chats)[0]);
  const [prompt, setPrompt] = useState("");
  const [pendingId, setPendingId] = useState(null); // ID of the chat waiting for a reply
  const [deleting, setDeleting] = useState(false);
  const transcriptRef = useRef(null);

  const active = chats[activeId];
  const busy = pendingId !== null || deleting;

  useEffect(() => {
    const box = transcriptRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [active?.messages.length, busy]);

  function newChat() {
    if (busy) return;
    const chat = makeChat(); // new UUID only here (New Chat handler)
    setChats((prev) => addChat(prev, chat));
    setActiveId(chat.id);
    setPrompt("");
  }

  function selectChat(id) {
    if (busy || id === activeId) return; // switching is blocked while a reply is pending
    setActiveId(id);
    setPrompt("");
  }

  async function send(event) {
    event.preventDefault();
    if (busy) return;
    const originId = activeId; // captured BEFORE awaiting: the reply always goes to this chat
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
      setPrompt((current) => current || text); // give the unsent question back for a retry
    } finally {
      setPendingId(null);
    }
  }

  async function deleteChat() {
    if (busy || !active) return;
    if (!window.confirm("Delete this chat here AND clear its history on the server?")) return;
    const id = active.id;
    setDeleting(true);
    try {
      await deleteServerConversation(id); // 1. server RAM history for this ID (204)
      // 2. local UI record. Nothing else can change `chats` meanwhile because the UI is busy.
      let next = removeChat(chats, id);
      if (!Object.keys(next).length) {
        const fresh = makeChat();
        next = { [fresh.id]: fresh };
      }
      setChats(next);
      setActiveId(chatList(next)[0].id);
      setPrompt("");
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
              <small>{chat.messages.filter((m) => !m.pending).length} messages · {chat.id.slice(0, 8)}</small>
            </button>
          ))}
        </nav>
        <footer>Chats live only in this browser tab. Refreshing the page clears this list.</footer>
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
          {active.messages.length === 0 && (
            <p className="empty">New conversation. Ask a coding question to start - earlier chats are not shared with this one.</p>
          )}
          {active.messages.map((message, index) => (
            <div key={index} className={`bubble ${message.role}${message.pending ? " pending" : ""}`}>
              <strong>{message.role === "user" ? "You" : "Tutor"}</strong>
              <p>{message.content}</p>
              {message.role === "assistant" && Number.isInteger(message.historyCount) && (
                <small className="meta">server sent {message.historyCount} earlier messages to the model</small>
              )}
            </div>
          ))}
          {pendingId === activeId && <p className="status" role="status">Tutor is thinking…</p>}
        </div>

        {active.error && <div className="error" role="alert">{active.error}</div>}

        <form onSubmit={send} className="composer">
          <textarea
            aria-label="Message"
            placeholder="Ask a coding question…"
            maxLength={MAX_PROMPT}
            value={prompt}
            disabled={busy}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) send(e);
            }}
          />
          <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send"}</button>
        </form>
      </main>
    </div>
  );
}
