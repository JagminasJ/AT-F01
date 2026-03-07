import { Router } from "express";
import {
  getAllHealthResults,
  getHealthResultForTicket,
  getTickets,
  getAllResources,
} from "../db/dao.js";
import type { DashboardSummary, ResourceSummary, RuleSummary } from "shared";
import { HEALTH_RULES } from "shared";

const router = Router();

router.get("/summary", (_req, res) => {
  const results = getAllHealthResults();
  const resources = getAllResources();
  const { total } = getTickets();

  const passCount = results.filter((r) => r.overallStatus === "pass").length;
  const failCount = results.filter((r) => r.overallStatus === "fail").length;

  const resourceMap = new Map<number, ResourceSummary>();
  for (const r of resources) {
    resourceMap.set(r.id, {
      resourceId: r.id,
      resourceName: `${r.firstName} ${r.lastName}`,
      totalTickets: 0,
      passCount: 0,
      failCount: 0,
    });
  }

  const { items: allTickets } = getTickets({ pageSize: 10000 });
  for (const ticket of allTickets) {
    const rid = ticket.assignedResourceID;
    if (!rid) continue;
    let entry = resourceMap.get(rid);
    if (!entry) {
      entry = {
        resourceId: rid,
        resourceName: `Resource ${rid}`,
        totalTickets: 0,
        passCount: 0,
        failCount: 0,
      };
      resourceMap.set(rid, entry);
    }
    entry.totalTickets++;
    const hr = results.find((r) => r.ticketId === ticket.id);
    if (hr) {
      if (hr.overallStatus === "pass") entry.passCount++;
      else entry.failCount++;
    }
  }

  const ruleFailCounts = new Map<string, number>();
  for (const hr of results) {
    for (const rr of hr.ruleResults) {
      if (!rr.passed) {
        ruleFailCounts.set(rr.ruleId, (ruleFailCounts.get(rr.ruleId) ?? 0) + 1);
      }
    }
  }

  const byRule: RuleSummary[] = HEALTH_RULES.map((rule) => ({
    ruleId: rule.id,
    ruleName: rule.name,
    failCount: ruleFailCounts.get(rule.id) ?? 0,
  }));

  const summary: DashboardSummary = {
    totalTickets: total,
    passCount,
    failCount,
    byResource: Array.from(resourceMap.values()).filter(
      (r) => r.totalTickets > 0,
    ),
    byRule,
    lastSyncAt: null,
  };

  res.json(summary);
});

router.get("/ticket/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const result = getHealthResultForTicket(id);
  if (!result) {
    res.status(404).json({ error: "Health result not found" });
    return;
  }
  res.json(result);
});

router.get("/results", (_req, res) => {
  const results = getAllHealthResults();
  res.json(results);
});

export default router;
