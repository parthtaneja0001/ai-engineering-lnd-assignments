import { loadConfig } from "./config.js";
import { createGeminiClient, createReplyGenerator } from "./gemini.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[config] ${err.message}`);
  process.exit(1);
}

// One reusable client for the whole process.
const client = createGeminiClient(config.geminiApiKey);
const generateReply = createReplyGenerator({ client, model: config.geminiModel });

const app = createApp({ generateReply });

app.listen(config.port, () => {
  console.log(`[support] Gemini API key loaded: yes (value hidden). Model: ${config.geminiModel}`);
  console.log(`[support] Listening on http://localhost:${config.port}`);
  console.log("[support] POST /support/reply");
});
