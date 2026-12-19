import mongoose from "mongoose";

/**
 * One chat message. conversationId is a plain string reference to Conversation._id:
 * MongoDB does NOT enforce it as a foreign key.
 */
const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: String, required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: true, versionKey: false, bufferCommands: false }
);

// Serves "all messages of one conversation in chronological order"; _id breaks createdAt ties.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export const Message = mongoose.models.Message ?? mongoose.model("Message", messageSchema);
