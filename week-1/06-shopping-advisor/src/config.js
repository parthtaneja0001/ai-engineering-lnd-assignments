import "dotenv/config";

/**
 * Reads configuration from environment variables.
 * Secrets are checked for presence only and are never printed.
 */
export function loadConfig(env = process.env) {
  const missing = ["GEMINI_API_KEY", "GEMINI_MODEL", "TAVILY_API_KEY"].filter(
    (name) => !env[name] || !env[name].trim()
  );
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in the values."
    );
  }

  const port = Number.parseInt(env.PORT ?? "3006", 10);

  return {
    geminiApiKey: env.GEMINI_API_KEY.trim(),
    geminiModel: env.GEMINI_MODEL.trim(),
    tavilyApiKey: env.TAVILY_API_KEY.trim(),
    port: Number.isInteger(port) && port > 0 ? port : 3006,
  };
}
