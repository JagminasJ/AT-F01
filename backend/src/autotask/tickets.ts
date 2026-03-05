import type {
  AutotaskTicket,
  AutotaskTicketNote,
  AutotaskTimeEntry,
  AutotaskServiceCall,
  AutotaskServiceCallTicket,
} from "shared";
import { queryAll, getChildItems, type QueryFilter } from "./client.js";

export async function fetchOpenTickets(
  resourceIds: number[],
): Promise<AutotaskTicket[]> {
  if (resourceIds.length === 0) return [];

  const filter: QueryFilter[] = [
    {
      op: "and",
      items: [
        { op: "in", field: "assignedResourceID", value: resourceIds },
        { op: "noteq", field: "status", value: 5 },
      ],
    },
  ];
  return queryAll<AutotaskTicket>("Tickets", filter);
}

export async function fetchRecentlyClosedTickets(
  resourceIds: number[],
  daysBack: number = 7,
): Promise<AutotaskTicket[]> {
  if (resourceIds.length === 0) return [];

  const since = new Date();
  since.setDate(since.getDate() - daysBack);
  const sinceStr = since.toISOString();

  const filter: QueryFilter[] = [
    {
      op: "and",
      items: [
        { op: "in", field: "assignedResourceID", value: resourceIds },
        { op: "eq", field: "status", value: 5 },
        { op: "gte", field: "completedDate", value: sinceStr },
      ],
    },
  ];
  return queryAll<AutotaskTicket>("Tickets", filter);
}

export async function fetchTicketNotes(
  ticketId: number,
): Promise<AutotaskTicketNote[]> {
  return getChildItems<AutotaskTicketNote>("Tickets", ticketId, "Notes");
}

export async function fetchTimeEntries(
  ticketId: number,
): Promise<AutotaskTimeEntry[]> {
  const filter: QueryFilter[] = [
    { op: "eq", field: "ticketID", value: ticketId },
  ];
  return queryAll<AutotaskTimeEntry>("TimeEntries", filter);
}

export async function fetchServiceCallsForTicket(
  ticketId: number,
): Promise<AutotaskServiceCall[]> {
  const junctions = await queryAll<AutotaskServiceCallTicket>(
    "ServiceCallTickets",
    [{ op: "eq", field: "ticketID", value: ticketId }],
  );

  const calls: AutotaskServiceCall[] = [];
  for (const jct of junctions) {
    const items = await getChildItems<AutotaskServiceCall>(
      "ServiceCalls",
      jct.serviceCallID,
      "",
    ).catch(() => []);
    calls.push(...items);
  }

  if (calls.length === 0 && junctions.length > 0) {
    for (const jct of junctions) {
      try {
        const res = await fetch(
          `${process.env.AUTOTASK_API_BASE_URL}/V1.0/ServiceCalls/${jct.serviceCallID}`,
          {
            headers: {
              "Content-Type": "application/json",
              ApiIntegrationCode: process.env.AUTOTASK_API_INTEGRATION_CODE!,
              UserName: process.env.AUTOTASK_API_USER!,
              Secret: process.env.AUTOTASK_API_SECRET!,
            },
          },
        );
        if (res.ok) {
          const data = (await res.json()) as { item: AutotaskServiceCall };
          if (data.item) calls.push(data.item);
        }
      } catch {
        /* skip individual failures */
      }
    }
  }

  return calls;
}
