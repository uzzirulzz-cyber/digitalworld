import { createApp } from "./app.js";
import { config } from "./config.js";
import { connectDatabase } from "./db.js";

async function start() {
  await connectDatabase();
  const app = createApp();
  app.listen(config.port, () => console.log(`Playbeat API listening on http://localhost:${config.port}`));
}

start().catch((error) => {
  console.error("Unable to start Playbeat API:", error);
  process.exit(1);
});
