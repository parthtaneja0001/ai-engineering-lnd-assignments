import { loadConfig } from "./config/env.js";
import { connectDB, describeUri } from "./config/db.js";
import { createChatModel } from "./services/llm.service.js";
import { Conversation } from "./models/Conversation.js";
import { Message } from "./models/Message.js";
import { createApp } from "./app.js";

const config = loadConfig();
const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });

try {
  await connectDB(config.mongoUri, { serverSelectionTimeoutMS: config.serverSelectionTimeoutMS });
  await Promise.all([Conversation.init(), Message.init()]); // make sure indexes exist
} catch (err) {
  console.error(`Database startup failed (${describeUri(config.mongoUri)}): ${err.name}`);
  process.exit(1);
}

const app = createApp({ llm, tracePreview: config.tracePreview, faultInjection: config.faultInjection });
app.listen(config.port, () => {
  console.log(`Coding tutor listening on http://localhost:${config.port}`);
  console.log(`History: MongoDB | model: ${config.geminiModel} | trace previews: ${config.tracePreview} | fault injection: ${config.faultInjection}`);
});
