import "dotenv/config";

export const MEMORY_MODES = ["stateless", "array", "map"];

/**
 * Reads configuration from environment variables.
 * The API key is only checked for presence; it is never printed.
 */
export function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT ?? "4301", 10);
  const memoryMode = (env.MEMORY_MODE ?? "map").trim().toLowerCase() || "map";
  if (!MEMORY_MODES.includes(memoryMode)) {
    throw new Error(`MEMORY_MODE must be one of ${MEMORY_MODES.join(", ")} (got "${memoryMode}").`);
  }
  return {
    geminiApiKey: env.GEMINI_API_KEY?.trim() ?? "",
    geminiModel: env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    port: Number.isInteger(port) && port > 0 ? port : 4301,
    memoryMode,
    tracePreview: !/^(0|false|no|off)$/i.test(env.TRACE_PREVIEW ?? "true"),
    faultInjection: /^(1|true|yes|on)$/i.test(env.FAULT_INJECTION ?? "false"),
  };
}
