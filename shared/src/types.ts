/* ── Autotask entity types (subset relevant to ticket health) ── */

export interface AutotaskTicket {
  id: number;
  ticketNumber: string;
  title: string;
  status: number;
  assignedResourceID: number;
  dueDateTime: string | null;
  completedDate: string | null;
  createDate: string;
  description: string | null;
  resolution: string | null;
  priority: number;
  lastActivityDate: string | null;
  queueID: number | null;
  companyID: number;
  contactID: number | null;
  ticketType: number | null;
  ticketCategory: number | null;
  issueType: number | null;
  subIssueType: number | null;
  estimatedHours: number | null;
  firstResponseDateTime: string | null;
  resolvedDateTime: string | null;
  userDefinedFields?: UserDefinedField[];
}

export interface UserDefinedField {
  name: string;
  value: string;
}

export interface AutotaskResource {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  resourceType: string | null;
  userName: string;
  defaultServiceDeskRoleID: number | null;
  locationID: number | null;
}

export interface AutotaskTicketNote {
  id: number;
  ticketID: number;
  title: string | null;
  description: string;
  noteType: number;
  publish: number;
  createDateTime: string;
  creatorResourceID: number | null;
  createdByContactID: number | null;
  lastActivityDate: string | null;
}

export interface AutotaskTimeEntry {
  id: number;
  ticketID: number;
  resourceID: number;
  dateWorked: string;
  startDateTime: string | null;
  endDateTime: string | null;
  hoursWorked: number;
  hoursToBill: number;
  summaryNotes: string | null;
  internalNotes: string | null;
  createDateTime: string;
  lastModifiedDateTime: string | null;
  timeEntryType: number;
}

export interface AutotaskServiceCall {
  id: number;
  companyID: number;
  description: string | null;
  startDateTime: string;
  endDateTime: string;
  duration: number;
  status: number;
  isComplete: number;
  createDateTime: string;
  creatorResourceID: number | null;
}

export interface AutotaskServiceCallTicket {
  id: number;
  serviceCallID: number;
  ticketID: number;
}

/* ── Health assessment types ── */

export type HealthStatus = "pass" | "fail";

export interface HealthRuleResult {
  ruleId: string;
  ruleName: string;
  passed: boolean;
  reason: string;
}

export interface TicketHealthResult {
  ticketId: number;
  ticketNumber: string;
  assessedAt: string;
  overallStatus: HealthStatus;
  ruleResults: HealthRuleResult[];
  aiSummary: string | null;
}

/* ── API response types ── */

export interface DashboardSummary {
  totalTickets: number;
  passCount: number;
  failCount: number;
  byResource: ResourceSummary[];
  byRule: RuleSummary[];
  lastSyncAt: string | null;
}

export interface ResourceSummary {
  resourceId: number;
  resourceName: string;
  totalTickets: number;
  passCount: number;
  failCount: number;
}

export interface RuleSummary {
  ruleId: string;
  ruleName: string;
  failCount: number;
}

export interface TicketDetail {
  ticket: AutotaskTicket;
  resource: AutotaskResource | null;
  notes: AutotaskTicketNote[];
  timeEntries: AutotaskTimeEntry[];
  serviceCalls: AutotaskServiceCall[];
  healthResult: TicketHealthResult | null;
}

export interface SyncStatus {
  lastRunAt: string | null;
  lastRunStatus: "success" | "error" | "running" | null;
  ticketCount: number | null;
  errorMessage: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* ── Autotask API response shapes ── */

export interface AutotaskQueryResponse<T> {
  items: T[];
  pageDetails: {
    count: number;
    requestCount: number;
    prevPageUrl: string | null;
    nextPageUrl: string | null;
  };
}

export interface AutotaskItemResponse<T> {
  item: T;
}
