import "dotenv/config";

/** Reads configuration from environment variables. Never log the API key. */
export function loadConfig(env = process.env) {
  return {
    geminiApiKey: env.GEMINI_API_KEY ?? "",
    geminiModel: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    mongoUri: env.MONGO_URI?.trim() || "mongodb://127.0.0.1:27017/w2_project_reviewer",
    port: Number.parseInt(env.PORT ?? "4203", 10),
    clientOrigin: env.CLIENT_ORIGIN?.trim() || "http://localhost:5213",
  };
}
