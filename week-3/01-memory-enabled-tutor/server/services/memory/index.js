import { createStatelessMemory } from "./stateless.memory.js";
import { createArrayMemory } from "./array.memory.js";
import { createMapMemory } from "./map.memory.js";

const FACTORIES = {
  stateless: createStatelessMemory,
  array: createArrayMemory,
  map: createMapMemory,
};

/**
 * Returns a memory store for the selected stage. Every store implements the same
 * interface, so the tutor service does not know which stage is active:
 *   getHistory(id) -> [{ role, content }]   (a copy, oldest first)
 *   appendTurn(id, userContent, assistantContent)
 *   clear(id) -> boolean
 *   stats() -> { conversations, messages }
 */
export function createMemory(mode = "map") {
  const factory = FACTORIES[mode];
  if (!factory) throw new Error(`Unknown memory mode "${mode}".`);
  return factory();
}
