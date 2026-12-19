import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../app.js";

/** Stub model: records every message list it receives and replies from a queue (or a default). */
function stubLlm(replies = []) {
  const calls = [];
  return {
    calls,
    async invoke(messages) {
      calls.push(messages.map((m) => ({ role: m.role, content: m.content })));
      const next = replies.length ? replies.shift() : `reply #${calls.length}`;
      if (next instanceof Error) throw next;
      return { content: next };
    },
  };
}

async function start(options) {
  const llm = options.llm ?? stubLlm();
  const server = createApp({ log: () => {}, ...options, llm }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
  };
  return {
    llm,
    chat: (body, headers) => send("POST", "/api/tutor/chat", body, headers),
    clear: (id) => send("DELETE", `/api/tutor/conversations/${encodeURIComponent(id)}`),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

const originalConsoleError = console.error;
test.before(() => { console.error = () => {}; });
test.after(() => { console.error = originalConsoleError; });

test("200 response has { conversationId, response } and model input is [system, user]", async () => {
  const app = await start({});
  const res = await app.chat({ conversationId: "chat-1", prompt: "  Explain closures.  " });
  await app.close();
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { conversationId: "chat-1", response: "reply #1" });
  assert.deepEqual(app.llm.calls[0].map((m) => m.role), ["system", "user"]);
  assert.equal(app.llm.calls[0][1].content, "Explain closures."); // trimmed
});

test("map mode: second turn sends [system, user1, assistant1, user2] with current prompt once", async () => {
  const app = await start({ llm: stubLlm(["JS noted", "You prefer JavaScript"]) });
  await app.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  const res = await app.chat({ conversationId: "chat-a", prompt: "Which language do I prefer?" });
  await app.close();
  assert.equal(res.headers.get("x-history-messages"), "2");
  const second = app.llm.calls[1];
  assert.deepEqual(second.map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.deepEqual(second.slice(1).map((m) => m.content), [
    "My preferred language is JavaScript.",
    "JS noted",
    "Which language do I prefer?",
  ]);
  assert.equal(second.filter((m) => m.content === "Which language do I prefer?").length, 1);
});

test("map mode: chat B never receives chat A history", async () => {
  const app = await start({});
  await app.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  await app.chat({ conversationId: "chat-b", prompt: "My preferred language is Python." });
  await app.chat({ conversationId: "chat-b", prompt: "Which language do I prefer?" });
  await app.close();
  const bInput = app.llm.calls[2].map((m) => m.content).join("\n");
  assert.doesNotMatch(bInput, /JavaScript/);
  assert.match(bInput, /Python/);
});

test("array mode: chat B DOES receive chat A history (shared-history leak demo)", async () => {
  const app = await start({ memoryMode: "array" });
  await app.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  const res = await app.chat({ conversationId: "chat-b", prompt: "Which language do I prefer?" });
  await app.close();
  assert.equal(res.headers.get("x-history-messages"), "2");
  assert.match(app.llm.calls[1].map((m) => m.content).join("\n"), /JavaScript/);
});

test("stateless mode: follow-up only sends [system, current]", async () => {
  const app = await start({ memoryMode: "stateless" });
  await app.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  const res = await app.chat({ conversationId: "chat-a", prompt: "Which language do I prefer?" });
  await app.close();
  assert.equal(res.headers.get("x-history-messages"), "0");
  assert.deepEqual(app.llm.calls[1].map((m) => m.role), ["system", "user"]);
});

test("DELETE clears one conversation (204) and leaves others intact", async () => {
  const app = await start({});
  await app.chat({ conversationId: "chat-a", prompt: "a1" });
  await app.chat({ conversationId: "chat-b", prompt: "b1" });
  const del = await app.clear("chat-a");
  const a = await app.chat({ conversationId: "chat-a", prompt: "a2" });
  const b = await app.chat({ conversationId: "chat-b", prompt: "b2" });
  const unknown = await app.clear("never-used");
  await app.close();
  assert.equal(del.status, 204);
  assert.equal(del.body, null);
  assert.equal(unknown.status, 204);
  assert.equal(a.headers.get("x-history-messages"), "0");
  assert.equal(b.headers.get("x-history-messages"), "2");
  assert.deepEqual(app.llm.calls[3].map((m) => m.content).slice(1), ["b1", "reply #2", "b2"]);
});

test("invalid requests return 400 and never call the model", async () => {
  const app = await start({});
  const bad = [
    {},
    { prompt: "hi" },
    { conversationId: "", prompt: "hi" },
    { conversationId: "has space", prompt: "hi" },
    { conversationId: "../etc", prompt: "hi" },
    { conversationId: "x".repeat(101), prompt: "hi" },
    { conversationId: 42, prompt: "hi" },
    { conversationId: "chat-1" },
    { conversationId: "chat-1", prompt: "" },
    { conversationId: "chat-1", prompt: "   \n " },
    { conversationId: "chat-1", prompt: 7 },
    { conversationId: "chat-1", prompt: "x".repeat(4001) },
    [],
    "{not json",
  ];
  for (const body of bad) {
    const res = await app.chat(body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 60));
    assert.ok(res.body.error);
  }
  const ok100 = await app.chat({ conversationId: "A_b-9".padEnd(100, "z"), prompt: "x".repeat(4000) });
  const badDelete = await app.clear("bad id!");
  await app.close();
  assert.equal(ok100.status, 200);
  assert.equal(badDelete.status, 400);
  assert.equal(app.llm.calls.length, 1); // only the valid request reached the model
});

test("provider error -> 502 generic message, history unchanged", async () => {
  const llm = stubLlm(["first reply", new Error("quota exceeded: secret provider detail"), "third reply"]);
  const app = await start({ llm });
  await app.chat({ conversationId: "chat-a", prompt: "q1" });
  const failed = await app.chat({ conversationId: "chat-a", prompt: "q2 (fails)" });
  const after = await app.chat({ conversationId: "chat-a", prompt: "q3" });
  await app.close();
  assert.equal(failed.status, 502);
  assert.doesNotMatch(JSON.stringify(failed.body), /quota|secret/);
  assert.equal(after.headers.get("x-history-messages"), "2");
  assert.deepEqual(llm.calls[2].map((m) => m.content).slice(1), ["q1", "first reply", "q3"]);
});

test("empty / whitespace model reply -> 502 and nothing stored", async () => {
  const app = await start({ llm: stubLlm(["  \n "]) });
  const res = await app.chat({ conversationId: "chat-a", prompt: "q1" });
  const next = await app.chat({ conversationId: "chat-a", prompt: "q2" });
  await app.close();
  assert.equal(res.status, 502);
  assert.equal(next.headers.get("x-history-messages"), "0");
});

test("text is extracted from content blocks", async () => {
  const llm = { calls: [], async invoke() { return { content: [{ type: "text", text: "Hello " }, { type: "text", text: "there" }] }; } };
  const app = await start({ llm });
  const res = await app.chat({ conversationId: "chat-a", prompt: "hi" });
  await app.close();
  assert.equal(res.body.response, "Hello there");
});

test("concurrent turn on the same conversation -> 409, other conversations unaffected", async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const llm = {
    calls: 0,
    async invoke() {
      this.calls += 1;
      if (this.calls === 1) await gate;
      return { content: "ok" };
    },
  };
  const app = await start({ llm });
  const first = app.chat({ conversationId: "chat-a", prompt: "slow" });
  await new Promise((r) => setTimeout(r, 30));
  const second = await app.chat({ conversationId: "chat-a", prompt: "too soon" });
  const other = await app.chat({ conversationId: "chat-b", prompt: "independent" });
  release();
  const firstRes = await first;
  await app.close();
  assert.equal(second.status, 409);
  assert.equal(other.status, 200);
  assert.equal(firstRes.status, 200);
});

test("fault injection header only works when enabled", async () => {
  const off = await start({});
  const r1 = await off.chat({ conversationId: "chat-a", prompt: "q" }, { "x-fault-inject": "provider-error" });
  await off.close();
  assert.equal(r1.status, 200);

  const on = await start({ faultInjection: true });
  await on.chat({ conversationId: "chat-a", prompt: "q1" });
  const r2 = await on.chat({ conversationId: "chat-a", prompt: "q2" }, { "x-fault-inject": "provider-error" });
  const r3 = await on.chat({ conversationId: "chat-a", prompt: "q3" }, { "x-fault-inject": "empty-reply" });
  const r4 = await on.chat({ conversationId: "chat-a", prompt: "q4" });
  await on.close();
  assert.equal(r2.status, 502);
  assert.equal(r3.status, 502);
  assert.equal(r4.headers.get("x-history-messages"), "2");
});
