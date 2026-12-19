/**
 * Prints a sanitized trace of exactly what the model receives on each request:
 * position, role and length of every message, plus (optionally) a short preview.
 * Only use previews with synthetic classroom data. Credentials are never part of
 * the messages and are never logged.
 */
const PREVIEW_CHARS = 60;

function preview(content) {
  const flat = String(content).replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW_CHARS ? `${flat.slice(0, PREVIEW_CHARS - 1)}…` : flat;
}

export function describeModelInput(messages, { withPreview = true } = {}) {
  return messages.map((message, index) => {
    const isCurrent = index === messages.length - 1;
    const entry = { index, role: message.role, chars: String(message.content).length };
    if (message.role === "system") entry.preview = "(tutor system prompt)";
    else if (withPreview) entry.preview = preview(message.content);
    if (isCurrent) entry.current = true;
    return entry;
  });
}

export function formatTrace({ mode, conversationId, messages, historyCount, withPreview = true }) {
  const rows = describeModelInput(messages, { withPreview }).map(
    (row) =>
      `  [${row.index}] ${row.role.padEnd(9)} ${String(row.chars).padStart(5)} chars` +
      (row.preview ? `  "${row.preview}"` : "") +
      (row.current ? "  <- current prompt" : "")
  );
  return [
    `[trace] mode=${mode} conversation=${conversationId} model input: ${messages.length} messages ` +
      `(system + ${historyCount} history + current)`,
    ...rows,
  ].join("\n");
}
