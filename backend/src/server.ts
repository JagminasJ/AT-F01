import express from "express";
import cors from "cors";
import cron from "node-cron";
import { config } from "./config.js";
import { getDb } from "./db/index.js";
import ticketRoutes from "./routes/tickets.js";
import healthRoutes from "./routes/health.js";
import syncRoutes from "./routes/sync.js";
import resourceRoutes from "./routes/resources.js";
import { runSync } from "./jobs/sync.js";

const app = express();

app.use(cors({ origin: config.server.frontendUrl }));
app.use(express.json());

getDb();
console.log("[server] Database initialized");

app.use("/api/tickets", ticketRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/sync", syncRoutes);
app.use("/api/resources", resourceRoutes);

app.get("/api/ping", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const cronExpression = config.schedule.cron;
const tz = config.schedule.timezone;
console.log(`[server] Scheduling sync: "${cronExpression}" (${tz})`);

cron.schedule(
  cronExpression,
  () => {
    console.log(`[cron] Triggered at ${new Date().toISOString()}`);
    runSync().catch((err) => console.error("[cron] Sync failed:", err));
  },
  { timezone: tz },
);

app.listen(config.server.port, () => {
  console.log(`[server] Listening on http://localhost:${config.server.port}`);
});
