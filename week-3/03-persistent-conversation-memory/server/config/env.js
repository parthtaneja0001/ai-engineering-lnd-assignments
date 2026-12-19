import "dotenv/config";

/**
 * Reads configuration from environment variables.
 * The API key is only checked for presence; it is never printed.
 */
export function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT ?? "4303", 10);
  const timeout = Number.parseInt(env.MONGO_SERVER_SELECTION_TIMEOUT_MS ?? "3000", 10);
  return {
    geminiApiKey: env.GEMINI_API_KEY?.trim() ?? "",
    geminiModel: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    port: Number.isInteger(port) && port > 0 ? port : 4303,
    mongoUri: env.MONGO_URI?.trim() || "mongodb://127.0.0.1:27017/w3_tutor_memory",
    serverSelectionTimeoutMS: Number.isInteger(timeout) && timeout > 0 ? timeout : 3000,
    tracePreview: !/^(0|false|no|off)$/i.test(env.TRACE_PREVIEW ?? "true"),
    faultInjection: /^(1|true|yes|on)$/i.test(env.FAULT_INJECTION ?? "false"),
  };
}
