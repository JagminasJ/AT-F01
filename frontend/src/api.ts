const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export interface DashboardSummary {
  totalTickets: number;
  passCount: number;
  failCount: number;
  byResource: {
    resourceId: number;
    resourceName: string;
    totalTickets: number;
    passCount: number;
    failCount: number;
  }[];
  byRule: { ruleId: string; ruleName: string; failCount: number }[];
  lastSyncAt: string | null;
}

export interface PaginatedTickets {
  items: Ticket[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Ticket {
  id: number;
  ticketNumber: string;
  title: string;
  status: number;
  assignedResourceID: number;
  dueDateTime: string | null;
  completedDate: string | null;
  createDate: string;
  priority: number;
  lastActivityDate: string | null;
}

export interface TicketDetailData {
  ticket: Ticket & { description: string | null; resolution: string | null };
  resource: { id: number; firstName: string; lastName: string } | null;
  notes: {
    id: number;
    description: string;
    createDateTime: string;
    noteType: number;
  }[];
  timeEntries: {
    id: number;
    dateWorked: string;
    hoursWorked: number;
    summaryNotes: string | null;
    createDateTime: string;
  }[];
  serviceCalls: {
    id: number;
    startDateTime: string;
    endDateTime: string;
    status: number;
    isComplete: number;
  }[];
  healthResult: {
    ticketId: number;
    ticketNumber: string;
    assessedAt: string;
    overallStatus: "pass" | "fail";
    ruleResults: {
      ruleId: string;
      ruleName: string;
      passed: boolean;
      reason: string;
    }[];
  } | null;
}

export interface SyncStatus {
  lastRunAt: string | null;
  lastRunStatus: "success" | "error" | "running" | null;
  ticketCount: number | null;
  errorMessage: string | null;
}

export interface Resource {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
}

export function fetchSummary() {
  return request<DashboardSummary>("/health/summary");
}

export function fetchTickets(params?: {
  page?: number;
  pageSize?: number;
  resourceId?: number;
  status?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params?.resourceId) qs.set("resourceId", String(params.resourceId));
  if (params?.status) qs.set("status", params.status);
  return request<PaginatedTickets>(`/tickets?${qs}`);
}

export function fetchTicketDetail(id: number) {
  return request<TicketDetailData>(`/tickets/${id}`);
}

export function fetchSyncStatus() {
  return request<SyncStatus>("/sync/status");
}

export function triggerSync() {
  return request<{ success: boolean; ticketCount?: number; error?: string }>(
    "/sync/trigger",
    { method: "POST" },
  );
}

export function fetchResources() {
  return request<Resource[]>("/resources");
}
