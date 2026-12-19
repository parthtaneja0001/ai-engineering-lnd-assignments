import { loadConfig } from "./config/env.js";
import { createChatModel } from "./services/llm.service.js";
import { createApp } from "./app.js";

const config = loadConfig();
const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const app = createApp({
  llm,
  memoryMode: config.memoryMode,
  tracePreview: config.tracePreview,
  faultInjection: config.faultInjection,
});

app.listen(config.port, () => {
  console.log(`Coding tutor listening on http://localhost:${config.port}`);
  console.log(`Memory mode: ${config.memoryMode} | model: ${config.geminiModel} | trace previews: ${config.tracePreview} | fault injection: ${config.faultInjection}`);
});
