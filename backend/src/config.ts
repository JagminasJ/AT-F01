import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.env") });

export const config = {
  autotask: {
    baseUrl: requiredEnv("AUTOTASK_API_BASE_URL"),
    user: requiredEnv("AUTOTASK_API_USER"),
    secret: requiredEnv("AUTOTASK_API_SECRET"),
    integrationCode: requiredEnv("AUTOTASK_API_INTEGRATION_CODE"),
  },
  schedule: {
    timezone: process.env.SCHEDULE_TIMEZONE ?? "America/Chicago",
    cron: process.env.SCHEDULE_CRON ?? "0 22 * * *",
  },
  technicalResourceIds: parseCsvInts(process.env.TECHNICAL_RESOURCE_IDS ?? ""),
  db: {
    path: process.env.SQLITE_DB_PATH ?? "./data/ticket-health.db",
  },
  server: {
    port: parseInt(process.env.PORT ?? "3001", 10),
    frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  },
  ai: {
    enabled: process.env.AI_ENABLED === "true",
    openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  },
} as const;

function requiredEnv(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function parseCsvInts(csv: string): number[] {
  if (!csv.trim()) return [];
  return csv
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !isNaN(n));
}
