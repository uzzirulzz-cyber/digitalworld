import mongoose from "mongoose";
import { config } from "./config.js";

export async function connectDatabase(uri = config.mongoUri) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  await dropLegacyTextIndex();
  return mongoose.connection;
}

/**
 * Older deployments created a text index on `title` that inherited the document
 * `language` field as its language_override. Any non-English title then failed to
 * insert ("language override unsupported: Hindi"). Search is regex-based, so the
 * text index is removed.
 */
async function dropLegacyTextIndex() {
  try {
    const collection = mongoose.connection.collection("media");
    const indexes = await collection.indexes();
    const legacy = indexes.find((index) => index.name === "title_text");
    if (legacy) await collection.dropIndex("title_text");
  } catch {
    /* collection or index not created yet */
  }
}
