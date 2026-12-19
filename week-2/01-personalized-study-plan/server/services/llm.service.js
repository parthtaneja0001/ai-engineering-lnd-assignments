import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { GEMINI_MODEL } from "../config/env.js";

if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY in .env");
}

// Model name comes from GEMINI_MODEL (default gemini-3.5-flash-lite).
export const model = GEMINI_MODEL;

// One shared LangChain chat model, reused by the planner and the chat assistant.
// The Express app factory accepts a replacement ({ llm }) so tests can stub it.
export const llm = new ChatGoogle({
  model,
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.2,
  maxOutputTokens: 5000,
});
