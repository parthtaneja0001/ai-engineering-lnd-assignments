import { test } from "node:test";
import assert from "node:assert/strict";
import { createMapMemory } from "../services/memory.service.js";
import { buildModelMessages } from "../services/tutor.service.js";

test("map memory isolates conversations (UUID keys) and keeps chronological order", () => {
  const memory = createMapMemory();
  const a = "6f1c2b9e-0d4f-4a51-9b8e-2f3c4d5e6a7b";
  const b = "0a9b8c7d-6e5f-4a3b-8c1d-0e9f8a7b6c5d";
  memory.appendTurn(a, "a1", "A1");
  memory.appendTurn(b, "b1", "B1");
  memory.appendTurn(a, "a2", "A2");
  assert.deepEqual(memory.getHistory(a).map((m) => `${m.role}:${m.content}`), ["user:a1", "assistant:A1", "user:a2", "assistant:A2"]);
  assert.deepEqual(memory.getHistory(b).map((m) => m.content), ["b1", "B1"]);
});

test("unseen IDs are empty, reads do not create entries, clear is per ID", () => {
  const memory = createMapMemory();
  assert.deepEqual(memory.getHistory("new-chat"), []);
  assert.deepEqual(memory.stats(), { conversations: 0, messages: 0 });
  memory.appendTurn("x", "q", "a");
  memory.appendTurn("y", "q", "a");
  assert.equal(memory.clear("x"), true);
  assert.deepEqual(memory.getHistory("x"), []);
  assert.equal(memory.getHistory("y").length, 2);
});

test("getHistory returns copies", () => {
  const memory = createMapMemory();
  memory.appendTurn("x", "q", "a");
  memory.getHistory("x")[0].content = "changed";
  assert.equal(memory.getHistory("x")[0].content, "q");
});

test("buildModelMessages puts the current prompt last, exactly once", () => {
  const messages = buildModelMessages("SYS", [{ role: "user", content: "q1" }, { role: "assistant", content: "a1" }], "q2");
  assert.deepEqual(messages.map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(messages.filter((m) => m.content === "q2").length, 1);
});
