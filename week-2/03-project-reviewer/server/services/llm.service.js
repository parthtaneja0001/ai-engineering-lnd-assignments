import { ChatGoogle } from "@langchain/google";
import { ProviderError } from "../utils/errors.js";

/** Creates the reusable LangChain Gemini chat model once at startup. */
export function createLlm({ apiKey, model }) {
  return new ChatGoogle({ apiKey, model, temperature: 0.2, maxOutputTokens: 4096 });
}

/** Extracts plain text from an AIMessage (message.text, string content or content blocks). */
export function extractText(message) {
  if (!message) return "";
  if (typeof message.text === "string" && message.text.trim()) return message.text.trim();
  const { content } = message;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((block) => (typeof block === "string" ? block : block?.type === "text" ? block.text ?? "" : ""))
      .join("")
      .trim();
  }
  return "";
}

/**
 * Invokes the model and returns non-empty text. Any provider failure or empty
 * output becomes a ProviderError (-> HTTP 502); provider details are logged by
 * error name only and never sent to the client.
 */
export async function generateText(llm, messages) {
  let aiMessage;
  try {
    aiMessage = await llm.invoke(messages);
  } catch (err) {
    throw new ProviderError("Model call failed", { cause: err });
  }
  const text = extractText(aiMessage);
  if (!text) throw new ProviderError("Model returned empty output");
  return text;
}
