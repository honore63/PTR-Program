import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { databaseUrlFromEnv } from "./shared/database";

const connectionString = databaseUrlFromEnv();
if (!connectionString) {
  throw new Error("Configure DATABASE_URL or DB_HOST, DB_NAME, and DB_USER to run drizzle commands");
}

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
