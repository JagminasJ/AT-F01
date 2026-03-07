import type {
  AutotaskTicket,
  AutotaskTicketNote,
  AutotaskTimeEntry,
  AutotaskServiceCall,
  AutotaskServiceCallTicket,
  AutotaskResource,
  TicketHealthResult,
  HealthRuleResult,
  SyncStatus,
} from "shared";
import { getDb } from "./index.js";

/* ── Resources ── */

export function upsertResource(r: AutotaskResource): void {
  getDb()
    .prepare(
      `INSERT INTO resources (id, first_name, last_name, email, is_active, resource_type, user_name, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         first_name=excluded.first_name, last_name=excluded.last_name,
         email=excluded.email, is_active=excluded.is_active,
         resource_type=excluded.resource_type, user_name=excluded.user_name,
         raw_json=excluded.raw_json`,
    )
    .run(
      r.id, r.firstName, r.lastName, r.email,
      r.isActive ? 1 : 0, r.resourceType, r.userName,
      JSON.stringify(r),
    );
}

export function getResourceById(id: number): AutotaskResource | null {
  const row = getDb()
    .prepare("SELECT raw_json FROM resources WHERE id = ?")
    .get(id) as { raw_json: string } | undefined;
  return row ? JSON.parse(row.raw_json) : null;
}

export function getAllResources(): AutotaskResource[] {
  const rows = getDb()
    .prepare("SELECT raw_json FROM resources WHERE is_active = 1")
    .all() as { raw_json: string }[];
  return rows.map((r) => JSON.parse(r.raw_json));
}

/* ── Tickets ── */

export function upsertTicket(t: AutotaskTicket): void {
  getDb()
    .prepare(
      `INSERT INTO tickets (id, ticket_number, title, status, assigned_resource_id,
         due_date_time, completed_date, create_date, description, resolution,
         priority, last_activity_date, queue_id, company_id, contact_id,
         ticket_type, ticket_category, issue_type, sub_issue_type,
         estimated_hours, first_response_date_time, resolved_date_time,
         raw_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         ticket_number=excluded.ticket_number, title=excluded.title,
         status=excluded.status, assigned_resource_id=excluded.assigned_resource_id,
         due_date_time=excluded.due_date_time, completed_date=excluded.completed_date,
         description=excluded.description, resolution=excluded.resolution,
         priority=excluded.priority, last_activity_date=excluded.last_activity_date,
         queue_id=excluded.queue_id, company_id=excluded.company_id,
         contact_id=excluded.contact_id, ticket_type=excluded.ticket_type,
         ticket_category=excluded.ticket_category, issue_type=excluded.issue_type,
         sub_issue_type=excluded.sub_issue_type, estimated_hours=excluded.estimated_hours,
         first_response_date_time=excluded.first_response_date_time,
         resolved_date_time=excluded.resolved_date_time,
         raw_json=excluded.raw_json, updated_at=datetime('now')`,
    )
    .run(
      t.id, t.ticketNumber, t.title, t.status, t.assignedResourceID,
      t.dueDateTime, t.completedDate, t.createDate, t.description,
      t.resolution, t.priority, t.lastActivityDate, t.queueID,
      t.companyID, t.contactID, t.ticketType, t.ticketCategory,
      t.issueType, t.subIssueType, t.estimatedHours,
      t.firstResponseDateTime, t.resolvedDateTime,
      JSON.stringify(t),
    );
}

export function getTickets(filters?: {
  resourceId?: number;
  status?: string;
  page?: number;
  pageSize?: number;
}): { items: AutotaskTicket[]; total: number } {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters?.resourceId) {
    conditions.push("assigned_resource_id = ?");
    params.push(filters.resourceId);
  }
  if (filters?.status === "open") {
    conditions.push("status != 5");
  } else if (filters?.status === "closed") {
    conditions.push("status = 5");
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const countRow = getDb()
    .prepare(`SELECT COUNT(*) as cnt FROM tickets ${where}`)
    .get(...(params.length ? [params] : [])) as { cnt: number };

  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 50;
  const offset = (page - 1) * pageSize;

  const rows = getDb()
    .prepare(
      `SELECT raw_json FROM tickets ${where} ORDER BY due_date_time ASC LIMIT ? OFFSET ?`,
    )
    .all(...[...params, pageSize, offset]) as { raw_json: string }[];

  return {
    items: rows.map((r) => JSON.parse(r.raw_json)),
    total: countRow.cnt,
  };
}

export function getTicketById(id: number): AutotaskTicket | null {
  const row = getDb()
    .prepare("SELECT raw_json FROM tickets WHERE id = ?")
    .get(id) as { raw_json: string } | undefined;
  return row ? JSON.parse(row.raw_json) : null;
}

/* ── Ticket Notes ── */

export function upsertTicketNote(n: AutotaskTicketNote): void {
  getDb()
    .prepare(
      `INSERT INTO ticket_notes (id, ticket_id, title, description, note_type,
         publish, create_date_time, creator_resource_id, created_by_contact_id,
         last_activity_date, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         description=excluded.description, last_activity_date=excluded.last_activity_date,
         raw_json=excluded.raw_json`,
    )
    .run(
      n.id, n.ticketID, n.title, n.description, n.noteType,
      n.publish, n.createDateTime, n.creatorResourceID,
      n.createdByContactID, n.lastActivityDate, JSON.stringify(n),
    );
}

export function getNotesForTicket(ticketId: number): AutotaskTicketNote[] {
  const rows = getDb()
    .prepare(
      "SELECT raw_json FROM ticket_notes WHERE ticket_id = ? ORDER BY create_date_time DESC",
    )
    .all(ticketId) as { raw_json: string }[];
  return rows.map((r) => JSON.parse(r.raw_json));
}

/* ── Time Entries ── */

export function upsertTimeEntry(te: AutotaskTimeEntry): void {
  getDb()
    .prepare(
      `INSERT INTO time_entries (id, ticket_id, resource_id, date_worked,
         start_date_time, end_date_time, hours_worked, hours_to_bill,
         summary_notes, internal_notes, create_date_time, last_modified_date_time,
         time_entry_type, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         hours_worked=excluded.hours_worked, hours_to_bill=excluded.hours_to_bill,
         summary_notes=excluded.summary_notes, last_modified_date_time=excluded.last_modified_date_time,
         raw_json=excluded.raw_json`,
    )
    .run(
      te.id, te.ticketID, te.resourceID, te.dateWorked,
      te.startDateTime, te.endDateTime, te.hoursWorked,
      te.hoursToBill, te.summaryNotes, te.internalNotes,
      te.createDateTime, te.lastModifiedDateTime,
      te.timeEntryType, JSON.stringify(te),
    );
}

export function getTimeEntriesForTicket(ticketId: number): AutotaskTimeEntry[] {
  const rows = getDb()
    .prepare(
      "SELECT raw_json FROM time_entries WHERE ticket_id = ? ORDER BY date_worked DESC",
    )
    .all(ticketId) as { raw_json: string }[];
  return rows.map((r) => JSON.parse(r.raw_json));
}

/* ── Service Calls ── */

export function upsertServiceCall(sc: AutotaskServiceCall): void {
  getDb()
    .prepare(
      `INSERT INTO service_calls (id, company_id, description, start_date_time,
         end_date_time, duration, status, is_complete, create_date_time,
         creator_resource_id, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         status=excluded.status, is_complete=excluded.is_complete,
         raw_json=excluded.raw_json`,
    )
    .run(
      sc.id, sc.companyID, sc.description, sc.startDateTime,
      sc.endDateTime, sc.duration, sc.status, sc.isComplete,
      sc.createDateTime, sc.creatorResourceID, JSON.stringify(sc),
    );
}

export function upsertServiceCallTicket(sct: AutotaskServiceCallTicket): void {
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO service_call_tickets (id, service_call_id, ticket_id)
       VALUES (?, ?, ?)`,
    )
    .run(sct.id, sct.serviceCallID, sct.ticketID);
}

export function getServiceCallsForTicket(ticketId: number): AutotaskServiceCall[] {
  const rows = getDb()
    .prepare(
      `SELECT sc.raw_json FROM service_calls sc
       JOIN service_call_tickets sct ON sc.id = sct.service_call_id
       WHERE sct.ticket_id = ? ORDER BY sc.start_date_time DESC`,
    )
    .all(ticketId) as { raw_json: string }[];
  return rows.map((r) => JSON.parse(r.raw_json));
}

/* ── Health Results ── */

export function upsertHealthResult(hr: TicketHealthResult): void {
  getDb()
    .prepare(
      `DELETE FROM health_results WHERE ticket_id = ?`,
    )
    .run(hr.ticketId);

  getDb()
    .prepare(
      `INSERT INTO health_results (ticket_id, ticket_number, assessed_at,
         overall_status, rule_results_json, ai_summary)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      hr.ticketId, hr.ticketNumber, hr.assessedAt,
      hr.overallStatus, JSON.stringify(hr.ruleResults),
      hr.aiSummary,
    );
}

export function getHealthResultForTicket(
  ticketId: number,
): TicketHealthResult | null {
  const row = getDb()
    .prepare(
      "SELECT * FROM health_results WHERE ticket_id = ? ORDER BY assessed_at DESC LIMIT 1",
    )
    .get(ticketId) as {
    ticket_id: number;
    ticket_number: string;
    assessed_at: string;
    overall_status: string;
    rule_results_json: string;
    ai_summary: string | null;
  } | undefined;

  if (!row) return null;
  return {
    ticketId: row.ticket_id,
    ticketNumber: row.ticket_number,
    assessedAt: row.assessed_at,
    overallStatus: row.overall_status as "pass" | "fail",
    ruleResults: JSON.parse(row.rule_results_json) as HealthRuleResult[],
    aiSummary: row.ai_summary,
  };
}

export function getAllHealthResults(): TicketHealthResult[] {
  const rows = getDb()
    .prepare("SELECT * FROM health_results ORDER BY assessed_at DESC")
    .all() as {
    ticket_id: number;
    ticket_number: string;
    assessed_at: string;
    overall_status: string;
    rule_results_json: string;
    ai_summary: string | null;
  }[];
  return rows.map((row) => ({
    ticketId: row.ticket_id,
    ticketNumber: row.ticket_number,
    assessedAt: row.assessed_at,
    overallStatus: row.overall_status as "pass" | "fail",
    ruleResults: JSON.parse(row.rule_results_json) as HealthRuleResult[],
    aiSummary: row.ai_summary,
  }));
}

/* ── Sync Metadata ── */

export function getSyncStatus(): SyncStatus {
  const row = getDb()
    .prepare("SELECT * FROM sync_metadata WHERE id = 1")
    .get() as {
    last_run_at: string | null;
    last_run_status: string | null;
    ticket_count: number | null;
    error_message: string | null;
  };
  return {
    lastRunAt: row.last_run_at,
    lastRunStatus: row.last_run_status as SyncStatus["lastRunStatus"],
    ticketCount: row.ticket_count,
    errorMessage: row.error_message,
  };
}

export function updateSyncStatus(
  status: Partial<{
    lastRunAt: string;
    lastRunStatus: string;
    ticketCount: number;
    errorMessage: string | null;
  }>,
): void {
  const sets: string[] = [];
  const params: unknown[] = [];
  if (status.lastRunAt !== undefined) {
    sets.push("last_run_at = ?");
    params.push(status.lastRunAt);
  }
  if (status.lastRunStatus !== undefined) {
    sets.push("last_run_status = ?");
    params.push(status.lastRunStatus);
  }
  if (status.ticketCount !== undefined) {
    sets.push("ticket_count = ?");
    params.push(status.ticketCount);
  }
  if (status.errorMessage !== undefined) {
    sets.push("error_message = ?");
    params.push(status.errorMessage);
  }
  if (sets.length > 0) {
    getDb()
      .prepare(`UPDATE sync_metadata SET ${sets.join(", ")} WHERE id = 1`)
      .run(...params);
  }
}
