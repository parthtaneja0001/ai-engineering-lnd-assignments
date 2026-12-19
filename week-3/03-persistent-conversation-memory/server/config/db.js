import mongoose from "mongoose";

/** Logs only the host/db part of the URI (credentials, if any, are stripped). */
export function describeUri(uri) {
  return uri.replace(/\/\/[^@/]*@/, "//***@");
}

export async function connectDB(uri, { serverSelectionTimeoutMS = 3000 } = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS });
  console.log(`MongoDB connected: ${describeUri(uri)}`);
  mongoose.connection.on("disconnected", () => console.error("[db] MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => console.log("[db] MongoDB reconnected"));
}

export function dbState() {
  return ["disconnected", "connected", "connecting", "disconnecting"][mongoose.connection.readyState] ?? "unknown";
}
