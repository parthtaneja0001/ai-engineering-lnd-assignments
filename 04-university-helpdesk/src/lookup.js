import { universityInformation } from "./data.js";

/**
 * Common ways people refer to each topic. Matching stays deterministic:
 * the data, not the model, decides whether a policy exists.
 */
const ALIASES = {
  attendance: ["attendance", "attendance requirement", "minimum attendance", "attendance policy"],
  examination: [
    "exam", "exams", "examination", "examinations", "end term", "end term exam", "end term exams",
    "end term examination", "end term examinations", "exam schedule", "exam date", "exam dates",
  ],
  fees: ["fee", "fees", "semester fee", "semester fees", "fee payment", "fees payment", "fee deadline", "tuition"],
  library: ["library", "library hours", "library timings", "library timing", "library time"],
  assignments: [
    "assignment", "assignments", "late submission", "late submissions", "assignment submission",
    "assignment penalty", "late penalty",
  ],
  scholarship: ["scholarship", "scholarships", "merit scholarship", "merit scholarships"],
};

/** Lowercases, replaces punctuation with spaces and collapses whitespace. */
export function normalizeTopic(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ALIAS_INDEX = new Map(
  Object.entries(ALIASES).flatMap(([topic, aliases]) => aliases.map((a) => [normalizeTopic(a), topic]))
);

export const AVAILABLE_TOPICS = Object.freeze(universityInformation.map((entry) => entry.topic));

/**
 * Looks up university information for one topic.
 * Returns { found: true, topic, information } or a not-found result.
 */
export function getUniversityInformation(topic) {
  const normalized = normalizeTopic(topic ?? "");

  let matchedTopic = ALIAS_INDEX.get(normalized);

  // Fallback: a longer phrase that contains exactly one known topic word, e.g. "library opening hours".
  if (!matchedTopic && normalized) {
    const words = new Set(normalized.split(" "));
    const candidates = new Set();
    for (const [alias, t] of ALIAS_INDEX) {
      if (!alias.includes(" ") && words.has(alias)) candidates.add(t);
    }
    if (candidates.size === 1) [matchedTopic] = candidates;
  }

  const entry = universityInformation.find((e) => e.topic === matchedTopic);
  if (entry) {
    return { found: true, topic: entry.topic, information: entry.information };
  }
  return {
    found: false,
    requestedTopic: String(topic ?? ""),
    message: "No information about this topic exists in the university database.",
    availableTopics: AVAILABLE_TOPICS,
  };
}
