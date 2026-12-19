// HTTP tests for preview / confirm / legacy generate against a throwaway local
// MongoDB database. Gemini is replaced by a stub; no network calls are made.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

process.env.JWT_SECRET = randomUUID() + randomUUID();
process.env.GEMINI_API_KEY = "test-key-never-used";
process.env.CLIENT_ORIGIN = "http://localhost:5211";

const { default: mongoose } = await import("mongoose");
const { createApp } = await import("../app.js");
const { default: StudyPlan } = await import("../models/StudyPlan.js");
const { default: StudyGoal } = await import("../models/StudyGoal.js");
const { User, Session } = await import("../models/User.js");

const uri = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017";
const dbName = "w2_studypilot_test_" + randomUUID().replaceAll("-", "");

// A well-formed stub plan: one "Day N" section per day, minutes = daily budget (+ extra).
function planFor(messages, extraMinutes = 0) {
  const user = messages[1].content;
  const days = Number(user.match(/Available days \(inclusive\): (\d+)/)[1]);
  const minutes = Number(user.match(/Hours per day: ([\d.]+)/)[1]) * 60 + extraMinutes;
  return Array.from({ length: days }, (_, i) => `Day ${i + 1}\n- ${minutes} min: practice and revision`).join("\n");
}

const ymd = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

test("preview / confirm HTTP contract", async (t) => {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 3000 });
  await Promise.all([User.init(), Session.init(), StudyPlan.init()]);

  // Stub LLM: records every call; behaviour switched per scenario.
  const calls = [];
  let mode = "ok";
  const llm = {
    invoke: async (messages) => {
      calls.push(messages);
      if (mode === "throw") throw new Error("provider down");
      if (mode === "empty") return { text: "  ", content: "  " };
      if (mode === "blocks") return { content: [{ type: "text", text: "Day 1: blocks plan" }] };
      if (mode === "overOnce") { mode = "ok"; return { text: planFor(messages, 30) }; }
      if (mode === "over") return { text: planFor(messages, 30) };
      return { text: planFor(messages) + `\n(stub #${calls.length})` };
    },
  };
  const server = createApp({ llm }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  const base = `http://127.0.0.1:${server.address().port}/api`;
  const jar = {};
  async function call(who, path, body, method = body === undefined ? "GET" : "POST") {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", "X-StudyPilot": "1", Cookie: jar[who] ?? "" },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    if (res.headers.has("set-cookie")) jar[who] = res.headers.get("set-cookie").split(";")[0];
    const data = res.status === 204 ? null : await res.json();
    return { status: res.status, data, headers: res.headers };
  }
  const plans = () => StudyPlan.countDocuments();

  assert.equal((await call("alice", "/auth/signup", { email: "alice@example.test", password: "synthetic-pass" })).status, 201);
  assert.equal((await call("bob", "/auth/signup", { email: "bob@example.test", password: "synthetic-pass" })).status, 201);
  async function goal(fields, who = "alice") {
    const res = await call(who, "/goals", {
      subject: "React", topics: ["Hooks", "Routing", "Redux"], proficiency: "Beginner",
      hoursPerDay: 1.5, deadline: ymd(4), ...fields,
    });
    assert.equal(res.status, 201);
    return res.data;
  }
  const react = await goal({});
  const today = await goal({ subject: "TypeScript", topics: ["Types"], deadline: ymd(0), hoursPerDay: 2 });
  const past = await goal({ subject: "Node", deadline: ymd(-1) });
  const long = await goal({ subject: "Algorithms", deadline: ymd(30) });
  const max = await goal({ subject: "SQL", deadline: ymd(29), hoursPerDay: 1 });

  await t.test("preview returns 5 days / 7.5 h and writes nothing", async () => {
    const res = await call("alice", "/plans/preview", { goalId: react._id });
    assert.equal(res.status, 200);
    assert.equal(res.data.goalId, react._id);
    assert.equal(res.data.days, 5);
    assert.equal(res.data.availableHours, 7.5);
    assert.equal(res.data.goalVersion, react.updatedAt);
    assert.match(res.data.previewId, /^[\da-f-]{36}$/);
    assert.match(res.data.generatedPlan, /^Day 1/);
    assert.deepEqual(res.data.budgetCheck, { ok: true, dayMinutes: [90, 90, 90, 90, 90], problems: [] });
    assert.equal(calls.length, 1);
    const [system, user] = calls[0];
    assert.equal(system.role, "system");
    for (const s of ["Hooks", "Routing", "Redux", "Beginner", ymd(4), "Available days (inclusive): 5", "Hours per day: 1.5", "7.5 hours"]) {
      assert.ok(user.content.includes(s), s);
    }
    assert.equal(await plans(), 0);
  });

  await t.test("over-budget output gets one corrective retry; remaining problems are reported", async () => {
    const before = calls.length;
    mode = "overOnce";
    const fixed = await call("alice", "/plans/preview", { goalId: react._id });
    assert.equal(fixed.status, 200);
    assert.equal(calls.length, before + 2);
    assert.equal(calls.at(-1).length, 4); // system, user, assistant (bad draft), corrective user
    assert.match(calls.at(-1)[3].content, /Day 1 allocates 120 min; the daily budget is 90 min/);
    assert.deepEqual(fixed.data.budgetCheck, { ok: true, dayMinutes: [90, 90, 90, 90, 90], problems: [] });
    mode = "over";
    const still = await call("alice", "/plans/preview", { goalId: react._id });
    assert.equal(still.status, 200);
    assert.equal(still.data.budgetCheck.ok, false);
    assert.equal(still.data.budgetCheck.problems.length, 5);
    mode = "ok";
    assert.equal(await plans(), 0);
  });

  await t.test("regenerate gives a new draft and still writes nothing", async () => {
    const before = calls.length;
    const res = await call("alice", "/plans/preview", { goalId: react._id });
    assert.equal(res.status, 200);
    assert.equal(calls.length, before + 1);
    assert.equal(await plans(), 0);
  });

  await t.test("deadline today -> 1 day; 30 days is the maximum", async () => {
    const res = await call("alice", "/plans/preview", { goalId: today._id });
    assert.equal(res.status, 200);
    assert.deepEqual([res.data.days, res.data.availableHours], [1, 2]);
    const m = await call("alice", "/plans/preview", { goalId: max._id });
    assert.deepEqual([m.status, m.data.days, m.data.availableHours], [200, 30, 30]);
  });

  await t.test("past / >30 days / malformed / unknown / other owner -> 400/404 without model call", async () => {
    const before = calls.length;
    for (const [body, status, who] of [
      [{ goalId: past._id }, 400],
      [{ goalId: long._id }, 400],
      [{ goalId: "abc" }, 400],
      [{ goalId: 123 }, 400],
      [{}, 400],
      [[], 400],
      ["{not json", 400],
      [{ goalId: "64b000000000000000000000" }, 404],
      [{ goalId: react._id }, 404, "bob"],
    ]) {
      const res = await call(who ?? "alice", "/plans/preview", body);
      assert.equal(res.status, status, JSON.stringify(body));
      assert.ok(res.data.error);
    }
    assert.equal(calls.length, before);
    assert.equal(await plans(), 0);
  });

  await t.test("empty or failed model output -> 502, no plan saved", async () => {
    for (const m of ["empty", "throw"]) {
      mode = m;
      const res = await call("alice", "/plans/preview", { goalId: react._id });
      assert.equal(res.status, 502);
      assert.doesNotMatch(JSON.stringify(res.data), /provider down/);
      const legacy = await call("alice", "/plans/generate", { goalId: react._id });
      assert.equal(legacy.status, 502);
    }
    mode = "blocks";
    assert.equal((await call("alice", "/plans/preview", { goalId: react._id })).data.generatedPlan, "Day 1: blocks plan");
    mode = "ok";
    assert.equal(await plans(), 0);
  });

  let preview;
  let saved;
  await t.test("confirm saves exactly one ai plan without calling the model", async () => {
    preview = (await call("alice", "/plans/preview", { goalId: react._id })).data;
    const before = calls.length;
    const draft = preview.generatedPlan + "\n(edited by student)";
    const res = await call("alice", "/plans/confirm", {
      goalId: preview.goalId, goalVersion: preview.goalVersion, generatedPlan: draft,
      previewId: preview.previewId, days: preview.days,
    });
    assert.equal(res.status, 201);
    saved = res.data;
    assert.equal(saved.goalId, react._id);
    assert.equal(saved.source, "ai");
    assert.equal(saved.generatedPlan, draft);
    assert.equal(calls.length, before);
    assert.equal(await plans(), 1);
    const listed = (await call("alice", "/plans")).data;
    assert.equal(listed.length, 1);
    assert.equal(listed[0].goalId.subject, "React");
  });

  await t.test("bonus: repeated confirm with the same previewId is idempotent", async () => {
    const body = {
      goalId: preview.goalId, goalVersion: preview.goalVersion, generatedPlan: saved.generatedPlan,
      previewId: preview.previewId,
    };
    const again = await call("alice", "/plans/confirm", body);
    assert.equal(again.status, 200);
    assert.equal(again.headers.get("idempotent-replay"), "true");
    assert.equal(again.data._id, saved._id);
    const different = await call("alice", "/plans/confirm", { ...body, generatedPlan: "Other text" });
    assert.equal(different.status, 409);
    assert.equal(await plans(), 1);

    // Double click: two concurrent confirms for a fresh preview -> one plan.
    const p2 = (await call("alice", "/plans/preview", { goalId: today._id })).data;
    const body2 = { goalId: p2.goalId, goalVersion: p2.goalVersion, generatedPlan: p2.generatedPlan, previewId: p2.previewId };
    const results = await Promise.all([call("alice", "/plans/confirm", body2), call("alice", "/plans/confirm", body2)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);
    assert.equal(results[0].data._id, results[1].data._id);
    assert.equal(await plans(), 2);
    // previewId is scoped per owner: Bob cannot read Alice's plan via replay.
    const bobGoal = await goal({ subject: "Bob goal" }, "bob");
    const bobRes = await call("bob", "/plans/confirm", { ...body2, goalId: bobGoal._id, goalVersion: bobGoal.updatedAt });
    assert.equal(bobRes.status, 201);
    assert.notEqual(bobRes.data._id, results[0].data._id);
    await StudyPlan.deleteOne({ _id: bobRes.data._id });
  });

  await t.test("confirm input validation -> 400; unknown goal -> 404", async () => {
    const ok = { goalId: react._id, goalVersion: react.updatedAt, generatedPlan: "Day 1" };
    for (const bad of [
      { generatedPlan: "   " },
      { generatedPlan: "" },
      { generatedPlan: "x".repeat(50001) },
      { goalVersion: "not-a-date" },
      { goalVersion: undefined },
      { goalId: "abc" },
      { previewId: "123" },
    ]) {
      assert.equal((await call("alice", "/plans/confirm", { ...ok, ...bad })).status, 400, JSON.stringify(bad).slice(0, 60));
    }
    assert.equal((await call("alice", "/plans/confirm", { ...ok, goalId: "64b000000000000000000000" })).status, 404);
    assert.equal((await call("bob", "/plans/confirm", ok)).status, 404);
    assert.equal(await plans(), 2);
  });

  await t.test("goal edited after preview -> 409, nothing saved; date revalidated on confirm", async () => {
    const p = (await call("alice", "/plans/preview", { goalId: react._id })).data;
    await new Promise((r) => setTimeout(r, 5));
    const edit = await call("alice", "/goals/" + react._id, { hoursPerDay: 2 }, "PATCH");
    assert.equal(edit.status, 200);
    const before = calls.length;
    const stale = await call("alice", "/plans/confirm", {
      goalId: p.goalId, goalVersion: p.goalVersion, generatedPlan: p.generatedPlan, previewId: p.previewId,
    });
    assert.equal(stale.status, 409);
    assert.match(stale.data.error, /new preview/);
    assert.equal(calls.length, before);
    assert.equal(await plans(), 2);
    // Fresh preview reflects the edit.
    const fresh = (await call("alice", "/plans/preview", { goalId: react._id })).data;
    assert.equal(fresh.availableHours, 10);
    // Day count changed since preview -> 409.
    const wrongDays = await call("alice", "/plans/confirm", {
      goalId: fresh.goalId, goalVersion: fresh.goalVersion, generatedPlan: fresh.generatedPlan, days: 4,
    });
    assert.equal(wrongDays.status, 409);
    // Past-deadline goal with a matching version is still rejected on confirm.
    const pastRes = await call("alice", "/plans/confirm", { goalId: past._id, goalVersion: past.updatedAt, generatedPlan: "Day 1" });
    assert.equal(pastRes.status, 400);
    assert.equal(await plans(), 2);
  });

  await t.test("database errors -> 500 without calling the model", async (st) => {
    const before = calls.length;
    st.mock.method(StudyGoal, "findOne", () => { throw Object.assign(new Error("db down"), { name: "MongoNetworkError" }); });
    const res = await call("alice", "/plans/preview", { goalId: react._id });
    assert.equal(res.status, 500);
    assert.doesNotMatch(JSON.stringify(res.data), /db down/);
    st.mock.restoreAll();
    st.mock.method(StudyPlan, "create", async () => { throw Object.assign(new Error("write failed"), { name: "MongoServerError" }); });
    const current = (await StudyGoal.findById(react._id)).updatedAt.toISOString();
    const res2 = await call("alice", "/plans/confirm", { goalId: react._id, goalVersion: current, generatedPlan: "Day 1" });
    assert.equal(res2.status, 500);
    st.mock.restoreAll();
    assert.equal(calls.length, before);
  });

  await t.test("legacy /plans/generate still generates + saves in one step", async () => {
    const res = await call("alice", "/plans/generate", { goalId: today._id });
    assert.equal(res.status, 201);
    assert.equal(res.data.source, "ai");
    assert.equal(await plans(), 3);
    assert.equal((await call("alice", "/plans/generate", { goalId: past._id })).status, 400);
  });
});
