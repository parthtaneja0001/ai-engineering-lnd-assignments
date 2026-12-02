import { loadConfig } from "./config.js";
import { createChatModel, createEvaluator } from "./evaluator.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[config] ${err.message}`);
  process.exit(1);
}

// One reusable LangChain chat model for the whole process.
const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const evaluate = createEvaluator(llm);

createApp({ evaluate }).listen(config.port, () => {
  console.log(`[interview] Gemini API key loaded: yes (value hidden). Model: ${config.geminiModel}`);
  console.log(`[interview] Listening on http://localhost:${config.port}`);
  console.log("[interview] POST /interview/evaluate");
});
