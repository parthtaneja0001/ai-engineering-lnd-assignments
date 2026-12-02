import { createAgent } from "langchain";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { buildProfileMessage, buildSystemPrompt } from "./prompt.js";
import {
  collectSearchEvidence,
  citesAnySource,
  extractFinalText,
  logAgentTrace,
  removeUnretrievedUrls,
} from "./agent-utils.js";

const LOG = "career";
const AGENT_TIMEOUT_MS = 120_000;

/** Reusable chat model, created once at startup. */
export function createChatModel({ apiKey, model }) {
  return new ChatGoogle({ apiKey, model, temperature: 0.2 });
}

/** Reusable Tavily search tool, created once at startup. */
export function createSearchTool({ apiKey }) {
  return new TavilySearch({
    tavilyApiKey: apiKey,
    maxResults: 5,
    topic: "general",
    searchDepth: "basic",
  });
}

/** Creates the search-enabled agent. */
export function createCareerAgent({ llm, searchTool, now = new Date() }) {
  return createAgent({
    model: llm,
    tools: [searchTool],
    systemPrompt: buildSystemPrompt(now),
  });
}

export const SEARCH_FAILURE_NOTICE =
  "Search disclosure: the live job-market search failed or returned no usable results, so this response contains no verified current market data. Treat everything below as general guidance, not as evidence of current job requirements.";

const SEARCH_REMINDER =
  "Reminder: you have not searched yet. You must call the tavily_search tool to research current requirements before answering, then answer in the required format.";

/**
 * Returns analyze(profile) which runs the agent, verifies that research
 * actually happened, removes links that were not retrieved, and returns only
 * the final answer text.
 */
export function createCareerAnalyzer({ agent, searchToolName = "tavily_search" }) {
  async function run(content) {
    const input = [{ role: "user", content }];
    const result = await agent.invoke(
      { messages: input },
      { recursionLimit: 20, signal: AbortSignal.timeout(AGENT_TIMEOUT_MS) }
    );
    logAgentTrace(LOG, result.messages, input.length);
    return { messages: result.messages, inputCount: input.length };
  }

  return async function analyze(profile) {
    const userMessage = buildProfileMessage(profile);
    let { messages, inputCount } = await run(userMessage);
    let evidence = collectSearchEvidence(messages, inputCount, searchToolName);

    // The model may skip the tool despite instructions; insist once.
    if (evidence.attempts === 0) {
      console.warn(`[${LOG}] Agent answered without searching; retrying with a reminder.`);
      ({ messages, inputCount } = await run(`${userMessage}\n\n${SEARCH_REMINDER}`));
      evidence = collectSearchEvidence(messages, inputCount, searchToolName);
    }

    console.log(
      `[${LOG}] searches: ${evidence.attempts}, failed: ${evidence.failures}, unique sources: ${evidence.sources.length}`
    );

    let text = extractFinalText(messages);

    const { text: cleaned, removed } = removeUnretrievedUrls(text, evidence.sources);
    if (removed.length > 0) console.warn(`[${LOG}] Removed ${removed.length} URL(s) not found in search results.`);
    text = cleaned;

    if (!evidence.succeeded) {
      return `${SEARCH_FAILURE_NOTICE}\n\n${text}`;
    }
    if (!citesAnySource(text, evidence.sources)) {
      const list = evidence.sources.slice(0, 8).map((s) => `- ${s.title}: ${s.url}`).join("\n");
      text = `${text}\n\nSources retrieved through search:\n${list}`;
    }
    return text;
  };
}
