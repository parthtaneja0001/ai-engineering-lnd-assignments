import { GoogleGenAI } from "@google/genai";
import { SYSTEM_INSTRUCTION, buildUserPrompt } from "./prompt.js";

export class EmptyModelResponseError extends Error {
  constructor(message = "The model returned an empty response.") {
    super(message);
    this.name = "EmptyModelResponseError";
  }
}

/** Creates one reusable Gemini client. Call this once at startup, not per request. */
export function createGeminiClient(apiKey) {
  return new GoogleGenAI({ apiKey });
}

/**
 * Returns an async function that drafts a support reply.
 * The client and model name are captured once and reused for every request.
 */
export function createReplyGenerator({ client, model }) {
  return async function generateReply(input) {
    const response = await client.models.generateContent({
      model,
      contents: buildUserPrompt(input),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.3,
      },
    });

    // response.text joins the text parts of the first candidate.
    const text = typeof response?.text === "string" ? response.text.trim() : "";
    if (!text) throw new EmptyModelResponseError();
    return text;
  };
}
