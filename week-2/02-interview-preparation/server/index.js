import { loadConfig } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";
import { createChatModel } from "./services/llm.service.js";

const config = loadConfig();
if (!config.geminiApiKey) {
  console.error("Missing GEMINI_API_KEY. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

try {
  await connectDB(config.mongoUri);
} catch (err) {
  console.error("Database startup failed:", err.name);
  process.exit(1);
}

const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
const app = createApp({ llm, clientOrigin: config.clientOrigin });
app.listen(config.port, () => {
  console.log(`Interview Preparation API listening on http://localhost:${config.port} (model: ${config.geminiModel})`);
});
