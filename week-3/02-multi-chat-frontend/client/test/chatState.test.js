import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeChat, chatTitle, chatList, addChat, removeChat,
  addPendingUserMessage, completeTurn, failTurn,
} from "../src/chatState.js";

test("each new chat gets its own UUID and an empty transcript", () => {
  const a = makeChat();
  const b = makeChat();
  assert.notEqual(a.id, b.id);
  assert.match(a.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(b.messages, []);
});

test("title comes from the first user message (truncated)", () => {
  let chats = addChat({}, makeChat("a", 1));
  assert.equal(chatTitle(chats.a), "New chat");
  chats = addPendingUserMessage(chats, "a", "Explain JavaScript closures with a tiny counter example please");
  assert.equal(chatTitle(chats.a).length, 40);
  assert.ok(chatTitle(chats.a).endsWith("…"));
});

test("reply is appended to the originating chat only, immutably", () => {
  const before = addChat(addChat({}, makeChat("a", 1)), makeChat("b", 2));
  const pending = addPendingUserMessage(before, "a", "q1");
  const done = completeTurn(pending, "a", "answer", 0);
  assert.equal(before.a.messages.length, 0); // original untouched
  assert.deepEqual(done.a.messages, [
    { role: "user", content: "q1" },
    { role: "assistant", content: "answer", historyCount: 0 },
  ]);
  assert.equal(done.b.messages.length, 0);
});

test("failed request removes the pending message, adds no assistant reply, shows error", () => {
  let chats = addChat({}, makeChat("a", 1));
  chats = completeTurn(addPendingUserMessage(chats, "a", "q1"), "a", "r1");
  chats = failTurn(addPendingUserMessage(chats, "a", "q2"), "a", "The AI tutor could not answer right now.");
  assert.deepEqual(chats.a.messages.map((m) => m.content), ["q1", "r1"]);
  assert.equal(chats.a.error, "The AI tutor could not answer right now.");
});

test("updates for a removed chat are ignored; list is newest first", () => {
  let chats = addChat(addChat({}, makeChat("a", 1)), makeChat("b", 2));
  assert.deepEqual(chatList(chats).map((c) => c.id), ["b", "a"]);
  chats = removeChat(chats, "a");
  assert.equal(completeTurn(chats, "a", "late reply"), chats);
});
