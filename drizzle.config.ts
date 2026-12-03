import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

const target = process.env.DB_ENV;
if (target !== "staging" && target !== "prod") {
  throw new Error("Set DB_ENV to staging or prod");
}

const url =
  target === "staging"
    ? process.env.STAGING_DIRECT_URL
    : process.env.PROD_DIRECT_URL;

if (!url) throw new Error(`Missing direct URL for ${target}`);

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
});