import { test } from "node:test";
import assert from "node:assert/strict";
import { createMemory } from "../services/memory/index.js";
import { createStatelessMemory } from "../services/memory/stateless.memory.js";
import { createArrayMemory } from "../services/memory/array.memory.js";
import { createMapMemory } from "../services/memory/map.memory.js";
import { buildModelMessages } from "../services/tutor.service.js";

test("stateless memory never returns history", () => {
  const memory = createStatelessMemory();
  memory.appendTurn("chat-a", "My preferred language is JavaScript.", "Noted!");
  assert.deepEqual(memory.getHistory("chat-a"), []);
  assert.equal(memory.clear("chat-a"), false);
});

test("array memory shares ONE history across conversation IDs (the leak)", () => {
  const memory = createArrayMemory();
  memory.appendTurn("chat-a", "My preferred language is JavaScript.", "Great, JavaScript it is.");
  // Chat B has never sent anything, yet it sees chat A's messages.
  assert.deepEqual(memory.getHistory("chat-b"), [
    { role: "user", content: "My preferred language is JavaScript." },
    { role: "assistant", content: "Great, JavaScript it is." },
  ]);
  memory.appendTurn("chat-b", "My preferred language is Python.", "Python it is.");
  assert.equal(memory.getHistory("chat-a").length, 4);
  // Clearing "chat-b" wipes chat A too.
  memory.clear("chat-b");
  assert.deepEqual(memory.getHistory("chat-a"), []);
});

test("map memory isolates conversations and keeps chronological order", () => {
  const memory = createMapMemory();
  memory.appendTurn("chat-a", "a1", "A1");
  memory.appendTurn("chat-b", "b1", "B1");
  memory.appendTurn("chat-a", "a2", "A2");
  assert.deepEqual(
    memory.getHistory("chat-a").map((m) => `${m.role}:${m.content}`),
    ["user:a1", "assistant:A1", "user:a2", "assistant:A2"]
  );
  assert.deepEqual(
    memory.getHistory("chat-b").map((m) => m.content),
    ["b1", "B1"]
  );
});

test("map memory: unseen IDs have empty history and reading does not create entries", () => {
  const memory = createMapMemory();
  assert.deepEqual(memory.getHistory("never-seen"), []);
  assert.deepEqual(memory.stats(), { conversations: 0, messages: 0 });
});

test("map memory: clear removes only the selected conversation", () => {
  const memory = createMapMemory();
  memory.appendTurn("chat-a", "a1", "A1");
  memory.appendTurn("chat-b", "b1", "B1");
  assert.equal(memory.clear("chat-a"), true);
  assert.equal(memory.clear("chat-a"), false);
  assert.deepEqual(memory.getHistory("chat-a"), []);
  assert.equal(memory.getHistory("chat-b").length, 2);
});

test("map memory returns copies: mutating the result does not change stored history", () => {
  const memory = createMapMemory();
  memory.appendTurn("chat-a", "a1", "A1");
  const copy = memory.getHistory("chat-a");
  copy.push({ role: "user", content: "injected" });
  copy[0].content = "changed";
  assert.deepEqual(memory.getHistory("chat-a"), [
    { role: "user", content: "a1" },
    { role: "assistant", content: "A1" },
  ]);
});

test("createMemory selects the stage and rejects unknown modes", () => {
  assert.equal(createMemory("stateless").mode, "stateless");
  assert.equal(createMemory("array").mode, "array");
  assert.equal(createMemory("map").mode, "map");
  assert.equal(createMemory().mode, "map");
  assert.throws(() => createMemory("redis"), /Unknown memory mode/);
});

test("buildModelMessages: system first, history in order, current prompt last and once", () => {
  const history = [
    { role: "user", content: "q1" },
    { role: "assistant", content: "a1" },
  ];
  const messages = buildModelMessages("SYS", history, "q2");
  assert.deepEqual(messages, [
    { role: "system", content: "SYS" },
    { role: "user", content: "q1" },
    { role: "assistant", content: "a1" },
    { role: "user", content: "q2" },
  ]);
  assert.equal(messages.filter((m) => m.content === "q2").length, 1);
});
