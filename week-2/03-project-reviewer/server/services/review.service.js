import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { REVIEW_SYSTEM_PROMPT, buildReviewInput } from "../prompts/reviewPrompt.js";
import { generateText } from "./llm.service.js";
import { LIMITS } from "../utils/limits.js";
import { ProviderError } from "../utils/errors.js";

/** Removes markdown emphasis/headings the model sometimes adds despite the plain-text instruction. */
export function cleanDraft(text) {
  return text.replace(/\*\*/g, "").replace(/^#{1,6}\s*/gm, "").trim();
}

/** Builds the prompt from saved DB records and returns the AI draft text (no DB writes here). */
export async function generateDraftFeedback(llm, { rubric, submission }) {
  const messages = [new SystemMessage(REVIEW_SYSTEM_PROMPT), new HumanMessage(buildReviewInput({ rubric, submission }))];
  const draft = cleanDraft(await generateText(llm, messages));
  if (!draft) throw new ProviderError("Model returned empty output");
  if (draft.length > LIMITS.draftFeedback) throw new ProviderError("Model output exceeded the allowed length");
  return draft;
}
