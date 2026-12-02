/**
 * Helpers for working with the message history returned by agent.invoke():
 * extracting the final answer, logging real tool executions, and checking
 * that any URLs in the answer were actually retrieved by a search tool.
 */

export class EmptyAgentAnswerError extends Error {
  constructor(message = "The agent returned no final text.") {
    super(message);
    this.name = "EmptyAgentAnswerError";
  }
}

const isAi = (m) => m?.type === "ai" || m?._getType?.() === "ai";
const isTool = (m) => m?.type === "tool" || m?._getType?.() === "tool";

/** Plain text of a message whose content may be a string or a list of content blocks. */
export function messageText(message) {
  if (!message) return "";
  if (typeof message.text === "string" && message.text.trim()) return message.text.trim();
  const { content } = message;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((b) => b?.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("")
      .trim();
  }
  return "";
}

/**
 * Returns the text of the final AI message (the last AI message that is not
 * requesting tool calls). Tool calls and tool results are never returned.
 */
export function extractFinalText(messages) {
  const last = messages?.at?.(-1);
  if (!isAi(last) || (last.tool_calls?.length ?? 0) > 0) {
    throw new EmptyAgentAnswerError("The agent did not finish with a final answer.");
  }
  const text = messageText(last);
  if (!text) throw new EmptyAgentAnswerError();
  return text;
}

/** Index of the first message produced by this run (everything after the user's input). */
function runMessages(messages, inputCount) {
  return messages.slice(inputCount);
}

/** Lists tool calls and their results from a run, in order. */
export function collectToolActivity(messages, inputCount = 0) {
  const calls = [];
  const results = [];
  for (const m of runMessages(messages, inputCount)) {
    if (isAi(m)) for (const call of m.tool_calls ?? []) calls.push({ name: call.name, args: call.args });
    if (isTool(m)) {
      const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
      results.push({ name: m.name, content, status: m.status });
    }
  }
  return { calls, results };
}

const shorten = (text, max = 300) => (text.length > max ? `${text.slice(0, max)}… (${text.length} chars)` : text);

/** Prints the agent trace (tool requests and tool results) to the terminal for verification. */
export function logAgentTrace(label, messages, inputCount = 0) {
  const steps = runMessages(messages, inputCount);
  console.log(`[${label}] ---- agent trace (${steps.length} new messages) ----`);
  for (const m of steps) {
    if (isAi(m) && m.tool_calls?.length) {
      for (const call of m.tool_calls) {
        console.log(`[${label}] model requested tool → ${call.name}(${JSON.stringify(call.args)})`);
      }
    } else if (isTool(m)) {
      const content = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
      console.log(`[${label}] tool result ← ${m.name}: ${shorten(content.replace(/\s+/g, " "))}`);
    } else if (isAi(m)) {
      console.log(`[${label}] final answer (${messageText(m).length} chars)`);
    }
  }
  console.log(`[${label}] ---- end trace ----`);
}

/* ---------------------------------------------------------------------- */
/* Search-result URL handling                                             */
/* ---------------------------------------------------------------------- */

const URL_PATTERN = /https?:\/\/[^\s<>"'`)\]]+/g;

/** Normalizes a URL for comparison (drops trailing punctuation, slash and fragment). */
export function normalizeUrl(url) {
  return url
    .trim()
    .replace(/[.,;:!?]+$/, "")
    .replace(/#.*$/, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

/**
 * Extracts result URLs (and titles) from search tool messages.
 * Tavily returns JSON like { results: [{ title, url, content }] } or { error }.
 */
export function collectSearchEvidence(messages, inputCount, searchToolName) {
  const sources = [];
  let attempts = 0;
  let failures = 0;
  for (const m of runMessages(messages, inputCount)) {
    if (!isTool(m) || m.name !== searchToolName) continue;
    attempts += 1;
    const raw = typeof m.content === "string" ? m.content : JSON.stringify(m.content);
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    const results = Array.isArray(parsed?.results) ? parsed.results : [];
    if (m.status === "error" || parsed?.error || results.length === 0) failures += 1;
    for (const r of results) {
      if (typeof r?.url === "string" && /^https?:\/\//.test(r.url)) {
        sources.push({ url: r.url, title: typeof r.title === "string" ? r.title : r.url });
      }
    }
  }
  const unique = [];
  const seen = new Set();
  for (const s of sources) {
    const key = normalizeUrl(s.url);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(s);
    }
  }
  return { attempts, failures, sources: unique, succeeded: unique.length > 0 };
}

/**
 * Removes any URL in the answer that was not actually returned by search,
 * so the client never receives a fabricated link. Returns { text, removed }.
 */
export function removeUnretrievedUrls(text, sources) {
  const allowed = new Set(sources.map((s) => normalizeUrl(s.url)));
  const removed = [];
  const REMOVED = "\u0000"; // temporary marker, cleaned up below
  const marked = text.replace(URL_PATTERN, (match) => {
    if (allowed.has(normalizeUrl(match))) return match;
    // Keep punctuation that follows the URL (e.g. "url," or "url.") in the sentence.
    const url = match.replace(/[.,;:!?]+$/, "");
    removed.push(url);
    return REMOVED + match.slice(url.length);
  });
  if (removed.length === 0) return { text, removed };

  const cleaned = marked
    .replace(/\[([^\]\n]*)\]\(\u0000\)/g, "$1") // markdown link to a removed URL → keep its text only
    .split("\n")
    // Drop list items / lines that contained nothing but a removed link.
    .filter((line) => !(line.includes(REMOVED) && line.replace(/[\u0000\s*\-•:,;()[\]]/g, "") === ""))
    .join("\n")
    .replace(/\s*,\s*\u0000|\u0000\s*,\s*/g, "") // "(a, X)" or "(X, a)" → "(a)"
    .replace(/\s*\(\s*\u0000\s*\)/g, "") // "(X)" → ""
    .replace(/\s*\[\s*\u0000\s*\]/g, "") // "[X]" → ""
    .replace(/\u0000/g, "")
    .replace(/(\S)[ \t]{2,}/g, "$1 ")
    .replace(/[ \t]+([.,;])/g, "$1");
  return { text: cleaned, removed };
}

/** True if the text contains at least one of the retrieved source URLs. */
export function citesAnySource(text, sources) {
  const found = (text.match(URL_PATTERN) ?? []).map(normalizeUrl);
  const allowed = new Set(sources.map((s) => normalizeUrl(s.url)));
  return found.some((u) => allowed.has(u));
}
