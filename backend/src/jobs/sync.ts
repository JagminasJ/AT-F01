import { fetchTechnicalResourceIds, fetchActiveResources } from "../autotask/resources.js";
import {
  fetchOpenTickets,
  fetchRecentlyClosedTickets,
  fetchTicketNotes,
  fetchTimeEntries,
  fetchServiceCallsForTicket,
} from "../autotask/tickets.js";
import {
  upsertResource,
  upsertTicket,
  upsertTicketNote,
  upsertTimeEntry,
  upsertServiceCall,
  upsertServiceCallTicket,
  upsertHealthResult,
  updateSyncStatus,
} from "../db/dao.js";
import { assessTicketHealth } from "../health/engine.js";
import type { AutotaskTicket } from "shared";

export async function runSync(): Promise<{ ticketCount: number }> {
  console.log("[sync] Starting data pull...");
  updateSyncStatus({
    lastRunStatus: "running",
    lastRunAt: new Date().toISOString(),
    errorMessage: null,
  });

  try {
    const resources = await fetchActiveResources();
    console.log(`[sync] Found ${resources.length} active resources`);
    for (const r of resources) upsertResource(r);

    const resourceIds = await fetchTechnicalResourceIds();
    console.log(`[sync] Technical resource IDs: ${resourceIds.join(", ")}`);

    const openTickets = await fetchOpenTickets(resourceIds);
    console.log(`[sync] Fetched ${openTickets.length} open tickets`);

    const closedTickets = await fetchRecentlyClosedTickets(resourceIds);
    console.log(`[sync] Fetched ${closedTickets.length} recently closed tickets`);

    const allTickets: AutotaskTicket[] = [...openTickets, ...closedTickets];
    const seen = new Set<number>();
    const uniqueTickets = allTickets.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });

    console.log(`[sync] Processing ${uniqueTickets.length} unique tickets...`);

    for (const ticket of uniqueTickets) {
      upsertTicket(ticket);

      const [notes, timeEntries, serviceCalls] = await Promise.all([
        fetchTicketNotes(ticket.id).catch((e) => {
          console.warn(`[sync] Failed to fetch notes for ${ticket.ticketNumber}: ${e}`);
          return [];
        }),
        fetchTimeEntries(ticket.id).catch((e) => {
          console.warn(`[sync] Failed to fetch time entries for ${ticket.ticketNumber}: ${e}`);
          return [];
        }),
        fetchServiceCallsForTicket(ticket.id).catch((e) => {
          console.warn(`[sync] Failed to fetch service calls for ${ticket.ticketNumber}: ${e}`);
          return [];
        }),
      ]);

      for (const n of notes) upsertTicketNote(n);
      for (const te of timeEntries) upsertTimeEntry(te);
      for (const sc of serviceCalls) upsertServiceCall(sc);

      const health = assessTicketHealth(ticket, notes, timeEntries, serviceCalls);
      upsertHealthResult(health);
    }

    updateSyncStatus({
      lastRunStatus: "success",
      ticketCount: uniqueTickets.length,
      errorMessage: null,
    });

    console.log(`[sync] Complete. Processed ${uniqueTickets.length} tickets.`);
    return { ticketCount: uniqueTickets.length };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[sync] Error: ${msg}`);
    updateSyncStatus({
      lastRunStatus: "error",
      errorMessage: msg,
    });
    throw err;
  }
}
