import { loadConfig } from "./config.js";
import { createCareerAgent, createCareerAnalyzer, createChatModel, createSearchTool } from "./agent.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[config] ${err.message}`);
  process.exit(1);
}

// Model, search tool and agent are created once and reused for every request.
const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const searchTool = createSearchTool({ apiKey: config.tavilyApiKey });
const agent = createCareerAgent({ llm, searchTool });
const analyze = createCareerAnalyzer({ agent, searchToolName: searchTool.name });

createApp({ analyze }).listen(config.port, () => {
  console.log(`[career] Gemini and Tavily keys loaded: yes (values hidden). Model: ${config.geminiModel}`);
  console.log(`[career] Search tool registered: ${searchTool.name}`);
  console.log(`[career] Listening on http://localhost:${config.port}`);
  console.log("[career] POST /career/analyze");
});
