import { describe, it, expect } from "vitest";
import { assessTicketHealth } from "../health/engine.js";
import type {
  AutotaskTicket,
  AutotaskTicketNote,
  AutotaskTimeEntry,
  AutotaskServiceCall,
} from "shared";

function makeTicket(overrides: Partial<AutotaskTicket> = {}): AutotaskTicket {
  return {
    id: 1,
    ticketNumber: "T20250001.0001",
    title: "Test Ticket",
    status: 8,
    assignedResourceID: 100,
    dueDateTime: new Date(Date.now() + 86400000).toISOString(),
    completedDate: null,
    createDate: new Date(Date.now() - 86400000).toISOString(),
    description: "A test ticket",
    resolution: null,
    priority: 3,
    lastActivityDate: new Date().toISOString(),
    queueID: null,
    companyID: 1,
    contactID: null,
    ticketType: null,
    ticketCategory: null,
    issueType: null,
    subIssueType: null,
    estimatedHours: null,
    firstResponseDateTime: null,
    resolvedDateTime: null,
    ...overrides,
  };
}

function makeNote(overrides: Partial<AutotaskTicketNote> = {}): AutotaskTicketNote {
  return {
    id: 1,
    ticketID: 1,
    title: null,
    description: "Contacted client and scheduled a remote session for tomorrow at 2pm to resolve the printer issue.",
    noteType: 1,
    publish: 1,
    createDateTime: new Date().toISOString(),
    creatorResourceID: 100,
    createdByContactID: null,
    lastActivityDate: null,
    ...overrides,
  };
}

function makeTimeEntry(overrides: Partial<AutotaskTimeEntry> = {}): AutotaskTimeEntry {
  const now = new Date();
  return {
    id: 1,
    ticketID: 1,
    resourceID: 100,
    dateWorked: now.toISOString(),
    startDateTime: null,
    endDateTime: null,
    hoursWorked: 0.5,
    hoursToBill: 0.5,
    summaryNotes: "Worked on ticket",
    internalNotes: null,
    createDateTime: now.toISOString(),
    lastModifiedDateTime: null,
    timeEntryType: 1,
    ...overrides,
  };
}

describe("Health Engine", () => {
  it("should PASS a healthy open ticket", () => {
    const ticket = makeTicket();
    const notes = [makeNote()];
    const timeEntries = [makeTimeEntry()];
    const result = assessTicketHealth(ticket, notes, timeEntries, []);

    expect(result.overallStatus).toBe("pass");
    expect(result.ruleResults.every((r) => r.passed)).toBe(true);
  });

  it("should FAIL ticket with past due date", () => {
    const ticket = makeTicket({
      dueDateTime: new Date(Date.now() - 86400000).toISOString(),
    });
    const result = assessTicketHealth(ticket, [makeNote()], [makeTimeEntry()], []);

    expect(result.overallStatus).toBe("fail");
    const dueDateRule = result.ruleResults.find((r) => r.ruleId === "no_past_due");
    expect(dueDateRule?.passed).toBe(false);
  });

  it("should FAIL ticket with no notes", () => {
    const ticket = makeTicket();
    const result = assessTicketHealth(ticket, [], [makeTimeEntry()], []);

    expect(result.overallStatus).toBe("fail");
    const nextStepRule = result.ruleResults.find((r) => r.ruleId === "clear_next_step");
    expect(nextStepRule?.passed).toBe(false);
  });

  it("should FAIL ticket with vague latest note", () => {
    const ticket = makeTicket();
    const notes = [makeNote({ description: "Will follow up later on this" })];
    const result = assessTicketHealth(ticket, notes, [makeTimeEntry()], []);

    expect(result.overallStatus).toBe("fail");
    const nextStepRule = result.ruleResults.find((r) => r.ruleId === "clear_next_step");
    expect(nextStepRule?.passed).toBe(false);
  });

  it("should FAIL ticket with past incomplete service call", () => {
    const ticket = makeTicket();
    const pastCall: AutotaskServiceCall = {
      id: 1,
      companyID: 1,
      description: "Past call",
      startDateTime: new Date(Date.now() - 172800000).toISOString(),
      endDateTime: new Date(Date.now() - 86400000).toISOString(),
      duration: 1,
      status: 1,
      isComplete: 0,
      createDateTime: new Date().toISOString(),
      creatorResourceID: 100,
    };
    const result = assessTicketHealth(ticket, [makeNote()], [makeTimeEntry()], [pastCall]);

    expect(result.overallStatus).toBe("fail");
    const schedRule = result.ruleResults.find((r) => r.ruleId === "scheduling_correct");
    expect(schedRule?.passed).toBe(false);
  });

  it("should FAIL when time was entered late", () => {
    const ticket = makeTicket();
    const threeDaysAgo = new Date(Date.now() - 3 * 86400000);
    const today = new Date();
    const lateEntry = makeTimeEntry({
      dateWorked: threeDaysAgo.toISOString(),
      createDateTime: today.toISOString(),
    });
    const result = assessTicketHealth(ticket, [makeNote()], [lateEntry], []);

    expect(result.overallStatus).toBe("fail");
    const timeRule = result.ruleResults.find((r) => r.ruleId === "time_entered_same_day");
    expect(timeRule?.passed).toBe(false);
  });

  it("should PASS a closed ticket (relaxed rules)", () => {
    const ticket = makeTicket({
      status: 5,
      completedDate: new Date().toISOString(),
      resolution: "Issue resolved by reinstalling drivers",
    });
    const result = assessTicketHealth(ticket, [], [], []);

    expect(result.overallStatus).toBe("pass");
  });
});
