import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

const server = await MongoMemoryServer.create({
  binary: { systemBinary: path.resolve("node_modules/.cache/mongodb-memory-server/mongod-x64-win32-7.0.24.exe") },
  instance: { port: 27018, dbName: "playbeat" },
});
console.log("MONGO_READY", server.getUri());
setInterval(() => {}, 1 << 30);