import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";
import { mongoHistoryStore, DatabaseError } from "../services/history.service.js";
import { connectTestDb, dropTestDb, resetDb, stubLlm, start, counts } from "./helpers.js";

const originalError = console.error;
const originalLog = console.log;
before(async () => {
  console.error = () => {};
  console.log = () => {};
  await connectTestDb();
});
after(async () => {
  await dropTestDb();
  console.error = originalError;
  console.log = originalLog;
});
beforeEach(resetDb);

test("fresh ID: first successful turn -> 1 conversation + 2 messages; second turn -> same metadata, 4 messages", async () => {
  const app = await start({ llm: stubLlm(["JS noted", "You prefer JavaScript"]) });
  const longPrompt = `My preferred language is JavaScript. ${"x".repeat(150)}`;
  const r1 = await app.chat({ conversationId: "chat-a", prompt: longPrompt });
  assert.equal(r1.status, 200);
  assert.deepEqual(r1.body, { conversationId: "chat-a", response: "JS noted" });
  assert.deepEqual(await counts("chat-a"), { conversations: 1, messages: 2 });
  const meta1 = await Conversation.findById("chat-a").lean();
  assert.equal(meta1.title, longPrompt.slice(0, 100));
  assert.equal(meta1.title.length, 100);

  await new Promise((r) => setTimeout(r, 15));
  const r2 = await app.chat({ conversationId: "chat-a", prompt: "Which language do I prefer?" });
  await app.close();
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get("x-history-messages"), "2");
  assert.deepEqual(await counts("chat-a"), { conversations: 1, messages: 4 });
  const meta2 = await Conversation.findById("chat-a").lean();
  assert.equal(meta2.title, meta1.title); // original title kept ($setOnInsert)
  assert.equal(meta2.createdAt.getTime(), meta1.createdAt.getTime());
  assert.ok(meta2.updatedAt > meta1.updatedAt); // latest activity
  // model input of turn 2 = [system, user1, assistant1, current]
  assert.deepEqual(app.llm.calls[1].map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(app.llm.calls[1].filter((m) => m.content === "Which language do I prefer?").length, 1);
});

test("restart: a NEW app instance reads stored history from MongoDB into the model input", async () => {
  const first = await start({ llm: stubLlm(["Noted: Python"]) });
  await first.chat({ conversationId: "chat-r", prompt: "My preferred language is Python." });
  await first.close();

  const second = await start({}); // simulates a restarted backend: no RAM state carried over
  const res = await second.chat({ conversationId: "chat-r", prompt: "Which language?" });
  await second.close();
  assert.equal(res.headers.get("x-history-messages"), "2");
  assert.deepEqual(second.llm.calls[0].slice(1).map((m) => m.content), ["My preferred language is Python.", "Noted: Python", "Which language?"]);
});

test("different ID gets none of the first conversation's messages", async () => {
  const app = await start({});
  await app.chat({ conversationId: "chat-a", prompt: "My preferred language is JavaScript." });
  await app.chat({ conversationId: "chat-b", prompt: "Which language do I prefer?" });
  await app.close();
  assert.deepEqual(app.llm.calls[1].map((m) => m.role), ["system", "user"]);
  assert.doesNotMatch(JSON.stringify(app.llm.calls[1]), /JavaScript/);
});

test("history order: createdAt, then _id as tie-breaker for equal timestamps", async () => {
  const at = new Date("2026-12-09T10:00:00Z");
  const ids = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
  await Message.collection.insertMany([
    { _id: ids[2], conversationId: "chat-o", role: "user", content: "third (same time, larger _id)", createdAt: at, updatedAt: at },
    { _id: ids[0], conversationId: "chat-o", role: "user", content: "first (same time, smallest _id)", createdAt: at, updatedAt: at },
    { _id: new mongoose.Types.ObjectId(), conversationId: "chat-o", role: "assistant", content: "fourth (later)", createdAt: new Date(at.getTime() + 1000), updatedAt: at },
    { _id: ids[1], conversationId: "chat-o", role: "assistant", content: "second", createdAt: at, updatedAt: at },
  ]);
  const history = await mongoHistoryStore.getHistory("chat-o");
  assert.deepEqual(history.map((m) => m.content.split(" ")[0]), ["first", "second", "third", "fourth"]);
  assert.deepEqual(Object.keys(history[0]), ["role", "content"]); // projected/mapped to model format
});

test("compound index { conversationId: 1, createdAt: 1, _id: 1 } exists", async () => {
  const indexes = await Message.collection.indexes();
  assert.ok(indexes.some((i) => JSON.stringify(i.key) === JSON.stringify({ conversationId: 1, createdAt: 1, _id: 1 })));
});

test("GET /api/conversations: { id, title, updatedAt } only, latest activity first, no model call", async () => {
  const app = await start({});
  await app.chat({ conversationId: "chat-a", prompt: "Title A" });
  await new Promise((r) => setTimeout(r, 10));
  await app.chat({ conversationId: "chat-b", prompt: "Title B" });
  await new Promise((r) => setTimeout(r, 10));
  await app.chat({ conversationId: "chat-a", prompt: "A again (should not change title)" });
  const calls = app.llm.calls.length;
  const res = await app.get("/api/conversations");
  await app.close();
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.map((c) => [c.id, c.title]), [["chat-a", "Title A"], ["chat-b", "Title B"]]);
  assert.deepEqual(Object.keys(res.body[0]), ["id", "title", "updatedAt"]);
  assert.ok(!Number.isNaN(Date.parse(res.body[0].updatedAt)));
  assert.equal(app.llm.calls.length, calls);
});

test("GET /api/conversations/:id/messages: ordered role/content, 404 unknown, 400 invalid, no model call", async () => {
  const app = await start({ llm: stubLlm(["r1", "r2"]) });
  await app.chat({ conversationId: "chat-a", prompt: "q1" });
  await app.chat({ conversationId: "chat-a", prompt: "q2" });
  const ok = await app.get("/api/conversations/chat-a/messages");
  const unknown = await app.get("/api/conversations/never-used/messages");
  const invalid = await app.get("/api/conversations/bad%20id!/messages");
  await app.close();
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body, {
    conversationId: "chat-a",
    messages: [
      { role: "user", content: "q1" },
      { role: "assistant", content: "r1" },
      { role: "user", content: "q2" },
      { role: "assistant", content: "r2" },
    ],
  });
  assert.equal(unknown.status, 404);
  assert.equal(invalid.status, 400);
  assert.equal(app.llm.calls.length, 2);
});

test("invalid chat requests -> 400 before any DB access or model call; nothing written", async () => {
  let dbTouched = false;
  const store = new Proxy(mongoHistoryStore, { get: (target, key) => { dbTouched = true; return target[key]; } });
  const app = await start({ store });
  const bad = [
    {}, { prompt: "hi" }, { conversationId: "", prompt: "hi" }, { conversationId: "a b", prompt: "hi" },
    { conversationId: "x".repeat(101), prompt: "hi" }, { conversationId: "chat-a" }, { conversationId: "chat-a", prompt: "  " },
    { conversationId: "chat-a", prompt: "x".repeat(4001) }, "{bad json",
  ];
  for (const body of bad) assert.equal((await app.chat(body)).status, 400);
  await app.close();
  assert.equal(app.llm.calls.length, 0);
  assert.equal(dbTouched, false);
  assert.deepEqual(await counts(), { conversations: 0, messages: 0 });
});

test("provider failure / empty reply -> 502, no new documents (first turn and later turn)", async () => {
  const app = await start({ llm: stubLlm([new Error("provider secret detail"), "ok reply", new Error("boom"), "   "]) });
  const f1 = await app.chat({ conversationId: "chat-a", prompt: "q1" });
  assert.equal(f1.status, 502);
  assert.doesNotMatch(JSON.stringify(f1.body), /secret/);
  assert.deepEqual(await counts(), { conversations: 0, messages: 0 });

  await app.chat({ conversationId: "chat-a", prompt: "q2" });
  const before = await Conversation.findById("chat-a").lean();
  const f2 = await app.chat({ conversationId: "chat-a", prompt: "q3" });
  const f3 = await app.chat({ conversationId: "chat-a", prompt: "q4" });
  await app.close();
  assert.equal(f2.status, 502);
  assert.equal(f3.status, 502);
  assert.deepEqual(await counts("chat-a"), { conversations: 1, messages: 2 });
  const afterMeta = await Conversation.findById("chat-a").lean();
  assert.equal(afterMeta.updatedAt.getTime(), before.updatedAt.getTime());
});

test("database read failure -> 500, model never called", async () => {
  const store = { ...mongoHistoryStore, getHistory: async () => { throw new DatabaseError("read history", new Error("down")); } };
  const app = await start({ store });
  const res = await app.chat({ conversationId: "chat-a", prompt: "q" });
  await app.close();
  assert.equal(res.status, 500);
  assert.match(res.body.error, /database/i);
  assert.equal(app.llm.calls.length, 0);
});

test("database write failure after generation -> 500, not a false success", async () => {
  const store = { ...mongoHistoryStore, saveTurn: async () => { throw new DatabaseError("insert messages", new Error("down")); } };
  const app = await start({ store });
  const res = await app.chat({ conversationId: "chat-a", prompt: "q" });
  await app.close();
  assert.equal(res.status, 500);
  assert.equal(res.body.response, undefined);
  assert.equal(app.llm.calls.length, 1);
});

test("DELETE removes one conversation's documents (204), others untouched", async () => {
  const app = await start({});
  await app.chat({ conversationId: "chat-a", prompt: "a" });
  await app.chat({ conversationId: "chat-b", prompt: "b" });
  const del = await app.del("chat-a");
  const again = await app.del("chat-a");
  const bad = await app.del("bad id!");
  await app.close();
  assert.equal(del.status, 204);
  assert.equal(again.status, 204);
  assert.equal(bad.status, 400);
  assert.deepEqual(await counts("chat-a"), { conversations: 0, messages: 0 });
  assert.deepEqual(await counts("chat-b"), { conversations: 1, messages: 2 });
});

test("concurrent turn on the same ID -> 409", async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const llm = { calls: [], async invoke() { this.calls.push(1); if (this.calls.length === 1) await gate; return { content: "ok" }; } };
  const app = await start({ llm });
  const first = app.chat({ conversationId: "chat-a", prompt: "slow" });
  await new Promise((r) => setTimeout(r, 50));
  const second = await app.chat({ conversationId: "chat-a", prompt: "too soon" });
  release();
  assert.equal((await first).status, 200);
  await app.close();
  assert.equal(second.status, 409);
  assert.deepEqual(await counts("chat-a"), { conversations: 1, messages: 2 });
});

// Keep this last: it really disconnects Mongoose, then reconnects for cleanup.
test("MongoDB actually unreachable -> controlled 500 on chat and history routes", async () => {
  const app = await start({});
  await mongoose.disconnect();
  const chat = await app.chat({ conversationId: "chat-a", prompt: "q" });
  const list = await app.get("/api/conversations");
  const msgs = await app.get("/api/conversations/chat-a/messages");
  const health = await app.get("/health");
  await app.close();
  await (await import("./helpers.js")).connectTestDb();
  assert.equal(chat.status, 500);
  assert.equal(list.status, 500);
  assert.equal(msgs.status, 500);
  assert.equal(health.body.database, "disconnected");
  assert.equal(app.llm.calls.length, 0);
});
