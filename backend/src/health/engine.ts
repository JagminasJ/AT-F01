import type {
  AutotaskTicket,
  AutotaskTicketNote,
  AutotaskTimeEntry,
  AutotaskServiceCall,
  TicketHealthResult,
  HealthRuleResult,
  HealthStatus,
} from "shared";
import { HEALTH_RULES } from "shared";

const VAGUE_PHRASES = [
  "follow up",
  "followup",
  "follow-up",
  "check later",
  "check back",
  "pending",
  "tbd",
  "to be determined",
  "will update",
  "waiting",
  "on hold",
];

export function assessTicketHealth(
  ticket: AutotaskTicket,
  notes: AutotaskTicketNote[],
  timeEntries: AutotaskTimeEntry[],
  serviceCalls: AutotaskServiceCall[],
): TicketHealthResult {
  const now = new Date();
  const ruleResults: HealthRuleResult[] = [];

  ruleResults.push(checkStatusAccurate(ticket));
  ruleResults.push(checkNoPastDue(ticket, now));
  ruleResults.push(checkClearNextStep(ticket, notes));
  ruleResults.push(checkSchedulingCorrect(ticket, serviceCalls, now));
  ruleResults.push(checkTimeEnteredSameDay(ticket, timeEntries, now));

  const overallStatus: HealthStatus = ruleResults.every((r) => r.passed)
    ? "pass"
    : "fail";

  return {
    ticketId: ticket.id,
    ticketNumber: ticket.ticketNumber,
    assessedAt: now.toISOString(),
    overallStatus,
    ruleResults,
    aiSummary: null,
  };
}

function checkStatusAccurate(ticket: AutotaskTicket): HealthRuleResult {
  const rule = HEALTH_RULES[0];

  const isCompleted = ticket.status === 5;
  const hasCompletedDate = !!ticket.completedDate;
  const hasResolution = !!ticket.resolution && ticket.resolution.trim().length > 0;

  if (isCompleted && !hasCompletedDate) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: "Ticket is marked complete but has no completion date.",
    };
  }

  if (isCompleted && !hasResolution) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: "Ticket is marked complete but has no resolution.",
    };
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    passed: true,
    reason: "Status appears consistent with ticket data.",
  };
}

function checkNoPastDue(
  ticket: AutotaskTicket,
  now: Date,
): HealthRuleResult {
  const rule = HEALTH_RULES[1];
  const isOpen = ticket.status !== 5;

  if (!isOpen) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: true,
      reason: "Ticket is closed; due date check not applicable.",
    };
  }

  if (!ticket.dueDateTime) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: "Open ticket has no due date set.",
    };
  }

  const dueDate = new Date(ticket.dueDateTime);
  if (dueDate < now) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: `Due date (${ticket.dueDateTime}) is in the past.`,
    };
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    passed: true,
    reason: "Due date is in the future.",
  };
}

function checkClearNextStep(
  ticket: AutotaskTicket,
  notes: AutotaskTicketNote[],
): HealthRuleResult {
  const rule = HEALTH_RULES[2];
  const isOpen = ticket.status !== 5;

  if (!isOpen) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: true,
      reason: "Ticket is closed; next step check not applicable.",
    };
  }

  if (notes.length === 0) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: "No notes found on this open ticket — next steps undocumented.",
    };
  }

  const sorted = [...notes].sort(
    (a, b) =>
      new Date(b.createDateTime).getTime() -
      new Date(a.createDateTime).getTime(),
  );
  const latestNote = sorted[0];
  const text = (latestNote.description ?? "").toLowerCase().trim();

  if (!text || text.length < 10) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: "Latest note is too short to convey a clear next step.",
    };
  }

  const isVague = VAGUE_PHRASES.some((p) => {
    const normalized = text.replace(/[^a-z0-9 ]/g, " ");
    return normalized.includes(p);
  });

  if (isVague) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: `Latest note appears vague: "${latestNote.description?.substring(0, 80)}..."`,
    };
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    passed: true,
    reason: "Latest note appears to contain a specific next step.",
  };
}

function checkSchedulingCorrect(
  ticket: AutotaskTicket,
  serviceCalls: AutotaskServiceCall[],
  now: Date,
): HealthRuleResult {
  const rule = HEALTH_RULES[3];

  const pastCalls = serviceCalls.filter((sc) => {
    if (sc.isComplete === 1) return false;
    const end = new Date(sc.endDateTime);
    return end < now;
  });

  if (pastCalls.length > 0) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: `${pastCalls.length} incomplete service call(s) scheduled in the past.`,
    };
  }

  if (ticket.dueDateTime) {
    const dueDate = new Date(ticket.dueDateTime);
    const futureCalls = serviceCalls.filter(
      (sc) => sc.isComplete !== 1 && new Date(sc.startDateTime) > now,
    );
    for (const fc of futureCalls) {
      const callStart = new Date(fc.startDateTime);
      if (
        Math.abs(callStart.getTime() - dueDate.getTime()) <
        24 * 60 * 60 * 1000
      ) {
        return {
          ruleId: rule.id,
          ruleName: rule.name,
          passed: false,
          reason: `Due date coincides with scheduled service call (${fc.startDateTime}); may indicate scheduling conflict.`,
        };
      }
    }
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    passed: true,
    reason: "No scheduling issues detected.",
  };
}

function checkTimeEnteredSameDay(
  ticket: AutotaskTicket,
  timeEntries: AutotaskTimeEntry[],
  now: Date,
): HealthRuleResult {
  const rule = HEALTH_RULES[4];
  const isOpen = ticket.status !== 5;

  if (timeEntries.length === 0 && isOpen) {
    const createDate = new Date(ticket.createDate);
    const daysSinceCreation = Math.floor(
      (now.getTime() - createDate.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (daysSinceCreation > 1) {
      return {
        ruleId: rule.id,
        ruleName: rule.name,
        passed: false,
        reason: `No time entries on ticket created ${daysSinceCreation} day(s) ago.`,
      };
    }
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: true,
      reason: "Ticket was recently created; no time entries expected yet.",
    };
  }

  const lateEntries = timeEntries.filter((te) => {
    if (!te.dateWorked || !te.createDateTime) return false;
    const worked = new Date(te.dateWorked);
    const created = new Date(te.createDateTime);
    worked.setHours(0, 0, 0, 0);
    created.setHours(0, 0, 0, 0);
    return created.getTime() - worked.getTime() > 24 * 60 * 60 * 1000;
  });

  if (lateEntries.length > 0) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      passed: false,
      reason: `${lateEntries.length} time entry(ies) entered more than a day after work was performed.`,
    };
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    passed: true,
    reason: "Time entries appear to have been entered on time.",
  };
}
