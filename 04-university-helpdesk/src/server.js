import { loadConfig } from "./config.js";
import { createChatModel, createHelpdesk, createHelpdeskAgent } from "./agent.js";
import { universityInformationTool } from "./tools.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[config] ${err.message}`);
  process.exit(1);
}

const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const agent = createHelpdeskAgent({ llm, tools: [universityInformationTool] });
const ask = createHelpdesk({ agent });

createApp({ ask }).listen(config.port, () => {
  console.log(`[helpdesk] Gemini API key loaded: yes (value hidden). Model: ${config.geminiModel}`);
  console.log(`[helpdesk] Custom tool registered: ${universityInformationTool.name}`);
  console.log(`[helpdesk] Listening on http://localhost:${config.port}`);
  console.log("[helpdesk] POST /helpdesk/chat");
});
