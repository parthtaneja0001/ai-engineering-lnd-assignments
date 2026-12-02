import { ChatGoogle } from "@langchain/google";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { EVALUATOR_INSTRUCTIONS, buildEvaluationInput } from "./prompt.js";

export class InvalidModelOutputError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvalidModelOutputError";
  }
}

/** Creates the reusable LangChain chat model once at startup. */
export function createChatModel({ apiKey, model }) {
  return new ChatGoogle({ apiKey, model, temperature: 0.2 });
}

/** Extracts plain text from an AIMessage (content may be a string or content blocks). */
export function extractText(message) {
  if (!message) return "";
  if (typeof message.text === "string" && message.text.trim()) return message.text.trim();
  const { content } = message;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((block) => block?.type === "text" && typeof block.text === "string")
      .map((block) => block.text)
      .join("")
      .trim();
  }
  return "";
}

const REQUIRED_LABELS = [
  "Score",
  "Verdict",
  "Strengths",
  "Missing concepts",
  "Misconceptions",
  "Improved answer",
  "Follow-up",
];

/** Allowed score range for each verdict (keeps score and verdict consistent). */
const VERDICT_BANDS = {
  correct: [9, 10],
  "mostly correct": [6, 8],
  "partially correct": [3, 5],
  incorrect: [0, 2],
  irrelevant: [0, 1],
};

/** Removes stray markdown emphasis such as **Score:** so labels are consistent. */
function cleanFormatting(text) {
  return text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").trim();
}

/**
 * Checks the model followed the required format and the score is 0-10.
 * Returns the cleaned text or throws InvalidModelOutputError.
 */
export function validateEvaluationText(text) {
  const cleaned = cleanFormatting(text);
  const scoreMatch = cleaned.match(/^Score:\s*(\d{1,2})\s*\/\s*10\b/im);
  if (!scoreMatch) throw new InvalidModelOutputError("Missing 'Score: N/10' line.");
  const score = Number(scoreMatch[1]);
  if (!Number.isInteger(score) || score < 0 || score > 10) {
    throw new InvalidModelOutputError(`Score ${score} is outside 0-10.`);
  }
  const verdictMatch = cleaned.match(/^Verdict:\s*(.+)$/im);
  const verdict = verdictMatch?.[1].trim().replace(/\.$/, "").toLowerCase();
  const band = VERDICT_BANDS[verdict];
  if (!band) throw new InvalidModelOutputError(`Unknown verdict "${verdictMatch?.[1] ?? ""}".`);
  if (score < band[0] || score > band[1]) {
    throw new InvalidModelOutputError(`Score ${score} does not match verdict "${verdictMatch[1].trim()}".`);
  }
  const missing = REQUIRED_LABELS.filter(
    (label) => !new RegExp(`^${label}:`, "im").test(cleaned)
  );
  if (missing.length > 0) {
    throw new InvalidModelOutputError(`Missing section(s): ${missing.join(", ")}.`);
  }
  return cleaned;
}

/**
 * Returns an async evaluate(input) function bound to one reusable model.
 * Uses llm.invoke() directly; no agent is needed for pure evaluation.
 * If the format is broken, it retries once with a reminder before failing.
 */
export function createEvaluator(llm) {
  return async function evaluate(input) {
    const messages = [
      new SystemMessage(EVALUATOR_INSTRUCTIONS),
      new HumanMessage(buildEvaluationInput(input)),
    ];

    let lastError;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const aiMessage = await llm.invoke(messages);
      const text = extractText(aiMessage);
      if (!text) {
        lastError = new InvalidModelOutputError("Model returned empty text.");
      } else {
        try {
          return validateEvaluationText(text);
        } catch (err) {
          lastError = err;
        }
      }
      console.warn(`[evaluate] Attempt ${attempt} rejected: ${lastError.message}`);
      messages.push(
        new HumanMessage(
          "Your previous reply did not follow the required format. Reply again using exactly the seven labelled lines (Score, Verdict, Strengths, Missing concepts, Misconceptions, Improved answer, Follow-up) with an integer score from 0 to 10."
        )
      );
    }
    throw lastError;
  };
}
