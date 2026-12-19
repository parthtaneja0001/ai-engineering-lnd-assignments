import { ChatGoogle } from "@langchain/google";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ProviderError } from "./errors.js";

/** Creates the reusable LangChain Gemini chat model (one instance per server). */
export function createChatModel({ apiKey, model }) {
  return new ChatGoogle({ apiKey, model, temperature: 0.3, maxOutputTokens: 2048 });
}

/** Extracts plain text from an AIMessage whose content may be a string or content blocks. */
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

/** Removes stray markdown emphasis/headings so labelled lines are consistent. */
export function stripMarkdown(text) {
  return text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").replace(/^\s*[-*]\s+(?=[A-Z][\w ]+:)/gm, "").trim();
}

/**
 * The single reusable LangChain invocation layer used by every AI service.
 * Sends system + user messages, returns only the final trimmed text and converts
 * every provider problem (network, auth, unknown model, rate limit, empty output)
 * into a ProviderError. Raw provider metadata never leaves this function.
 *
 * `validate(text)` may return cleaned text or throw; on failure the call is retried
 * once with `retryHint` appended, then a ProviderError is raised.
 */
export async function invokeText(llm, { label, system, user, validate = (t) => t, retryHint }) {
  const messages = [new SystemMessage(system), new HumanMessage(user)];
  let lastProblem = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    console.log(`[llm] invoke ${label} (attempt ${attempt})`);
    let reply;
    try {
      reply = await llm.invoke(messages);
    } catch (err) {
      console.error(`[llm] ${label} provider call failed: ${err?.name ?? "Error"}${err?.status ? ` (status ${err.status})` : ""}`);
      throw new ProviderError("The AI provider request failed. Please try again later.", err);
    }
    const text = extractText(reply);
    if (!text) {
      lastProblem = "empty output";
    } else {
      try {
        return validate(stripMarkdown(text));
      } catch (err) {
        lastProblem = err.message;
      }
    }
    console.warn(`[llm] ${label} attempt ${attempt} rejected: ${lastProblem}`);
    if (retryHint) messages.push(new HumanMessage(retryHint));
    else break;
  }
  throw new ProviderError("The AI provider returned an empty or unusable response. Please try again.");
}
