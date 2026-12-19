import mongoose from "mongoose";
import { CONVERSATION_ID_PATTERN } from "../validators/tutor.validator.js";

/**
 * Conversation metadata. _id IS the client's conversation ID (string, e.g. a UUID),
 * so lookups need no extra index. createdAt/updatedAt are written explicitly by the
 * history service (createdAt on insert only, updatedAt on every successful turn).
 */
const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String, match: CONVERSATION_ID_PATTERN },
    title: { type: String, required: true, maxlength: 100 },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false, bufferCommands: false }
);

conversationSchema.index({ updatedAt: -1 }); // GET /api/conversations sorts by latest activity

export const Conversation = mongoose.models.Conversation ?? mongoose.model("Conversation", conversationSchema);
