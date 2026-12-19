import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { isValidConversationId } from "../validators/tutor.validator.js";

test("crypto.randomUUID() values (what the React client sends) pass ID validation", () => {
  for (let i = 0; i < 50; i += 1) assert.equal(isValidConversationId(randomUUID()), true);
});
