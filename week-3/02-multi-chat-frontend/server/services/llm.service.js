import { ChatGoogle } from "@langchain/google";

/** Creates the reusable LangChain Gemini chat model once at startup. */
export function createChatModel({ apiKey, model }) {
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY. Copy .env.example to .env and set it.");
  return new ChatGoogle({ apiKey, model, temperature: 0.3, maxOutputTokens: 2048 });
}

/** Extracts plain text from an AIMessage (text getter, string content or content blocks). */
export function extractText(message) {
  if (!message) return "";
  if (typeof message === "string") return message.trim();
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
 * Classroom-only fault injection: a stand-in model that fails like a provider would.
 * Used only when FAULT_INJECTION=true and the request carries x-fault-inject.
 */
export function createFaultyModel(kind) {
  return {
    async invoke() {
      if (kind === "empty-reply") return { content: "   " };
      const err = new Error("Simulated provider failure (fault injection)");
      err.name = "SimulatedProviderError";
      throw err;
    },
  };
}
