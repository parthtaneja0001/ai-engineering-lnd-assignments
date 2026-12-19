import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeChat, chatTitle, chatList, addChat, removeChat, mergeServerList, setLoadedMessages,
  addPendingUserMessage, completeTurn, failTurn,
} from "../src/chatState.js";

test("each new chat gets its own UUID, empty transcript, not saved yet", () => {
  const a = makeChat();
  const b = makeChat();
  assert.notEqual(a.id, b.id);
  assert.match(a.id, /^[0-9a-f-]{36}$/);
  assert.equal(b.updatedAt, null);
  assert.equal(chatTitle(b), "New chat");
});

test("server list becomes unloaded records with server titles; local copies win", () => {
  let chats = addChat({}, makeChat("local", 5));
  chats = addPendingUserMessage(chats, "local", "local question");
  chats = mergeServerList(chats, [
    { id: "s1", title: "Explain closures in JavaScript with a small counter example", updatedAt: "2026-12-09T10:00:00Z" },
    { id: "local", title: "server title", updatedAt: "2026-12-09T09:00:00Z" },
  ]);
  assert.equal(chats.s1.loaded, false);
  assert.equal(chatTitle(chats.s1).length, 40);
  assert.equal(chats.local.messages.length, 1);
  chats = setLoadedMessages(chats, "s1", [{ role: "user", content: "q", _id: "x" }, { role: "assistant", content: "a" }]);
  assert.equal(chats.s1.loaded, true);
  assert.deepEqual(chats.s1.messages, [{ role: "user", content: "q" }, { role: "assistant", content: "a" }]);
});

test("list order = latest activity; a completed turn moves the chat to the top", () => {
  let chats = mergeServerList({}, [
    { id: "old", title: "old", updatedAt: "2026-12-01T00:00:00Z" },
    { id: "new", title: "new", updatedAt: "2026-12-02T00:00:00Z" },
  ]);
  assert.deepEqual(chatList(chats).map((c) => c.id), ["new", "old"]);
  chats = completeTurn(addPendingUserMessage(chats, "old", "q"), "old", "r", 0, Date.parse("2026-12-03T00:00:00Z"));
  assert.deepEqual(chatList(chats).map((c) => c.id), ["old", "new"]);
});

test("reply goes to the originating chat only; failure adds no assistant reply", () => {
  let chats = addChat(addChat({}, makeChat("a", 1)), makeChat("b", 2));
  chats = completeTurn(addPendingUserMessage(chats, "a", "q1"), "a", "r1", 0);
  assert.equal(chats.b.messages.length, 0);
  chats = failTurn(addPendingUserMessage(chats, "a", "q2"), "a", "The AI tutor could not answer right now.");
  assert.deepEqual(chats.a.messages.map((m) => m.content), ["q1", "r1"]);
  assert.match(chats.a.error, /could not answer/);
});

test("updates for removed chats are ignored", () => {
  const chats = removeChat(addChat({}, makeChat("a", 1)), "a");
  assert.equal(completeTurn(chats, "a", "late"), chats);
});
