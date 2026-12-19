import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";

export const TITLE_MAX_CHARS = 100;

/** Any MongoDB/Mongoose failure is re-thrown as DatabaseError (-> HTTP 500). */
export class DatabaseError extends Error {
  constructor(operation, cause) {
    super(`Database operation failed: ${operation}`);
    this.name = "DatabaseError";
    this.cause = cause;
  }
}

async function db(operation, fn) {
  try {
    return await fn();
  } catch (err) {
    throw new DatabaseError(operation, err);
  }
}

/**
 * MongoDB-backed history store (replaces the Map from assignments 01/02).
 * Same responsibilities, but every method is async.
 */
export const mongoHistoryStore = {
  /**
   * Earlier messages of ONE conversation, oldest first, already in model format.
   * lean() returns plain objects; the projection fetches only role/content.
   */
  async getHistory(conversationId) {
    const docs = await db("read history", () =>
      Message.find({ conversationId }, { _id: 0, role: 1, content: 1 })
        .sort({ createdAt: 1, _id: 1 })
        .lean()
    );
    return docs.map(({ role, content }) => ({ role, content }));
  },

  /**
   * Persists one SUCCESSFUL turn. Called only after the model replied.
   * Two separate writes - NOT atomic (see README):
   *   1. upsert metadata: title/createdAt only on insert ($setOnInsert), updatedAt every turn
   *   2. insert the user + assistant messages (ordered insert, user first)
   */
  async saveTurn(conversationId, userContent, assistantContent) {
    const now = new Date();
    await db("upsert conversation", () =>
      Conversation.updateOne(
        { _id: conversationId },
        {
          $setOnInsert: { title: userContent.slice(0, TITLE_MAX_CHARS), createdAt: now },
          $set: { updatedAt: now },
        },
        { upsert: true, runValidators: true }
      )
    );
    await db("insert messages", () =>
      Message.insertMany(
        [
          { conversationId, role: "user", content: userContent },
          { conversationId, role: "assistant", content: assistantContent },
        ],
        { ordered: true }
      )
    );
  },

  /** Conversation list for the sidebar: id, title, updatedAt - most recent first. */
  async listConversations({ limit = 100 } = {}) {
    const docs = await db("list conversations", () =>
      Conversation.find({}, { title: 1, updatedAt: 1 }).sort({ updatedAt: -1, _id: 1 }).limit(limit).lean()
    );
    return docs.map((doc) => ({ id: doc._id, title: doc.title, updatedAt: doc.updatedAt }));
  },

  async conversationExists(conversationId) {
    return Boolean(await db("find conversation", () => Conversation.exists({ _id: conversationId })));
  },

  /** Deletes messages first, then metadata. Returns true if anything was removed. */
  async deleteConversation(conversationId) {
    const messages = await db("delete messages", () => Message.deleteMany({ conversationId }));
    const conversation = await db("delete conversation", () => Conversation.deleteOne({ _id: conversationId }));
    return messages.deletedCount + conversation.deletedCount > 0;
  },
};
