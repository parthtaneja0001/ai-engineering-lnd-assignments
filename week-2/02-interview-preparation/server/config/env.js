import "dotenv/config";

/**
 * Reads configuration from environment variables.
 * Secrets are only checked for presence and are never printed.
 */
export function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT ?? "4202", 10);
  return {
    geminiApiKey: env.GEMINI_API_KEY?.trim() ?? "",
    geminiModel: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    mongoUri: env.MONGO_URI?.trim() || "mongodb://127.0.0.1:27017/w2_interview_prep",
    port: Number.isInteger(port) && port > 0 ? port : 4202,
    clientOrigin: env.CLIENT_ORIGIN?.trim() || "http://localhost:5212",
  };
}
