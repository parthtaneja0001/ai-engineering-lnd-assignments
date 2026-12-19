import mongoose from "mongoose";
import { createApp } from "../app.js";
import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";

export const TEST_DB = `w3_tutor_memory_test_${process.pid}_${Date.now()}`;

export async function connectTestDb() {
  const base = (process.env.TEST_MONGO_URI ?? "mongodb://127.0.0.1:27017").replace(/\/+$/, "");
  await mongoose.connect(`${base}/${TEST_DB}`, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([Conversation.init(), Message.init()]);
}

export async function dropTestDb() {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

export async function resetDb() {
  await Promise.all([Conversation.deleteMany({}), Message.deleteMany({})]);
}

/** Stub model: records every message list it receives and replies from a queue (or a default). */
export function stubLlm(replies = []) {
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

export async function start(options = {}) {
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
    get: (path) => send("GET", path),
    del: (id) => send("DELETE", `/api/tutor/conversations/${encodeURIComponent(id)}`),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

export const counts = async (conversationId) => ({
  conversations: await Conversation.countDocuments(conversationId ? { _id: conversationId } : {}),
  messages: await Message.countDocuments(conversationId ? { conversationId } : {}),
});
