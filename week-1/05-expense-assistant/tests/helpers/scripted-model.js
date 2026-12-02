import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage } from "@langchain/core/messages";

/**
 * A fake tool-calling chat model for offline tests. Each step is either an
 * AIMessage or a function (messages) => AIMessage, returned in order.
 * Lets us test the real createAgent loop and real tools without a Gemini key.
 */
export class ScriptedChatModel extends BaseChatModel {
  constructor(steps) {
    super({});
    this.steps = [...steps];
    this.seen = [];
  }

  _llmType() {
    return "scripted";
  }

  bindTools() {
    return this;
  }

  async _generate(messages) {
    this.seen.push(messages);
    const step = this.steps.shift();
    if (!step) throw new Error("ScriptedChatModel ran out of steps");
    const message = typeof step === "function" ? step(messages) : step;
    return { generations: [{ message, text: typeof message.content === "string" ? message.content : "" }] };
  }
}

let nextId = 0;
/** AI message that requests the given tool calls: [{ name, args }]. */
export function callTools(...calls) {
  return new AIMessage({
    content: "",
    tool_calls: calls.map(({ name, args }) => ({ id: `call_${(nextId += 1)}`, name, args, type: "tool_call" })),
  });
}

export function finalAnswer(text) {
  return new AIMessage(text);
}
