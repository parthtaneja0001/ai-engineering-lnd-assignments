import { loadConfig } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { createLlm } from "./services/llm.service.js";
import { createApp } from "./app.js";

const config = loadConfig();
if (!config.geminiApiKey) {
  console.error("Missing GEMINI_API_KEY (see .env.example)");
  process.exit(1);
}

try {
  const conn = await connectDB(config.mongoUri);
  console.log(`MongoDB connected: ${conn.name}`);
} catch (err) {
  console.error("Database startup failed:", err.name);
  process.exit(1);
}

const llm = createLlm({ apiKey: config.geminiApiKey, model: config.geminiModel });
const app = createApp({ llm, modelName: config.geminiModel, clientOrigin: config.clientOrigin, logRequests: true });
app.listen(config.port, () => console.log(`Project reviewer API on http://localhost:${config.port} (model: ${config.geminiModel})`));
