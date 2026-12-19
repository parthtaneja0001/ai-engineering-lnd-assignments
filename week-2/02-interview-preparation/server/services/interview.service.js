import { invokeText } from "./llm.service.js";
import { INTERVIEWER_SYSTEM_PROMPT, buildInterviewerMessage } from "../prompts/interviewerPrompt.js";
import {
  RUBRIC_DEFINITIONS,
  buildEvaluatorSystemPrompt,
  buildEvaluatorMessage,
} from "../prompts/evaluatorPrompt.js";

const NUMBERED_LINE = /^\s*(\d{1,2})[.)]\s+(\S.*)$/;

/** Keeps only the numbered question lines and checks there are exactly `count` of them. */
export function normalizeQuestions(text, count) {
  const questions = text
    .split(/\r?\n/)
    .map((line) => line.match(NUMBERED_LINE))
    .filter(Boolean)
    .map((m) => m[2].trim());
  if (questions.length !== count) {
    throw new Error(`expected ${count} numbered questions, got ${questions.length}`);
  }
  return questions.map((q, i) => `${i + 1}. ${q}`).join("\n");
}

export const VERDICTS = ["Correct", "Partially correct", "Incorrect", "Not answered"];

/** Checks the evaluator used every labelled line of the rubric and a known verdict. */
export function parseFeedback(text, rubric) {
  const { labels } = RUBRIC_DEFINITIONS[rubric];
  const missing = labels.filter((label) => !new RegExp(`^${label}:\\s*\\S`, "im").test(text));
  if (missing.length) throw new Error(`missing section(s): ${missing.join(", ")}`);
  const raw = text.match(/^Verdict:\s*(.+)$/im)[1].trim().replace(/[.\s]+$/, "");
  const verdict = VERDICTS.find((v) => v.toLowerCase() === raw.toLowerCase());
  if (!verdict) throw new Error(`unknown verdict "${raw}"`);
  // Drop anything before the first label (e.g. a stray preamble).
  const start = text.search(/^Verdict:/im);
  return { verdict, feedback: text.slice(start).trim() };
}

/** INTERVIEWER service: generates `count` questions for a saved profile. */
export function generateQuestions(llm, profile, count) {
  return invokeText(llm, {
    label: "interviewer",
    system: INTERVIEWER_SYSTEM_PROMPT,
    user: buildInterviewerMessage(profile, count),
    validate: (text) => normalizeQuestions(text, count),
    retryHint: `Your previous reply did not follow the format. Reply with exactly ${count} numbered questions, one per line ("1. ..."), and nothing else.`,
  });
}

/** EVALUATOR service: reviews one answer against the selected rubric. */
export function reviewAnswer(llm, profile, { question, answer, rubric }) {
  return invokeText(llm, {
    label: `evaluator:${rubric}`,
    system: buildEvaluatorSystemPrompt(rubric),
    user: buildEvaluatorMessage(profile, { question, answer }),
    validate: (text) => parseFeedback(text, rubric),
    retryHint: `Your previous reply did not follow the required format. Reply again with exactly these labelled lines: ${RUBRIC_DEFINITIONS[rubric].labels.join(", ")}. Verdict must be one of: ${VERDICTS.join(", ")}.`,
  });
}
