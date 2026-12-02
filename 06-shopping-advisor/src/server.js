import { loadConfig } from "./config.js";
import { createChatModel, createShoppingAdvisor, createShoppingAgent } from "./agent.js";
import { createSearchTool, customTools } from "./tools.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[config] ${err.message}`);
  process.exit(1);
}

const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const searchTool = createSearchTool({ apiKey: config.tavilyApiKey });
const tools = [...customTools, searchTool];
const agent = createShoppingAgent({ llm, tools });
const chat = createShoppingAdvisor({ agent, searchToolName: searchTool.name });

createApp({ chat }).listen(config.port, () => {
  console.log(`[shopping] Gemini and Tavily keys loaded: yes (values hidden). Model: ${config.geminiModel}`);
  console.log(`[shopping] Tools registered: ${tools.map((t) => t.name).join(", ")}`);
  console.log(`[shopping] Listening on http://localhost:${config.port}`);
  console.log("[shopping] POST /shopping/chat");
});
