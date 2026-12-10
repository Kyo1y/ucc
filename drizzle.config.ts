import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

const target = process.env.DB_ENV;
if (target !== undefined && target !== "staging" && target !== "prod" && target !== "local") {
  throw new Error("DB_ENV must be local, staging or prod");
}

const url =
  target === "staging" ? process.env.STAGING_DIRECT_URL
  : target === "prod" ? process.env.PROD_DIRECT_URL
  : target === "local" ? process.env.LOCAL_DIRECT_URL
  : undefined;

if (target && !url) throw new Error(`Missing direct URL for ${target}`);

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(url && { dbCredentials: { url } }),
});