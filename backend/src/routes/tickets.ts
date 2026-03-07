import { Router } from "express";
import {
  getTickets,
  getTicketById,
  getNotesForTicket,
  getTimeEntriesForTicket,
  getServiceCallsForTicket,
  getHealthResultForTicket,
  getResourceById,
} from "../db/dao.js";
import type { TicketDetail, PaginatedResponse, AutotaskTicket } from "shared";

const router = Router();

router.get("/", (req, res) => {
  const resourceId = req.query.resourceId
    ? parseInt(req.query.resourceId as string, 10)
    : undefined;
  const status = req.query.status as string | undefined;
  const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
  const pageSize = req.query.pageSize
    ? parseInt(req.query.pageSize as string, 10)
    : 50;

  const { items, total } = getTickets({ resourceId, status, page, pageSize });
  const response: PaginatedResponse<AutotaskTicket> = {
    items,
    total,
    page,
    pageSize,
  };
  res.json(response);
});

router.get("/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const ticket = getTicketById(id);
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const detail: TicketDetail = {
    ticket,
    resource: ticket.assignedResourceID
      ? getResourceById(ticket.assignedResourceID)
      : null,
    notes: getNotesForTicket(id),
    timeEntries: getTimeEntriesForTicket(id),
    serviceCalls: getServiceCallsForTicket(id),
    healthResult: getHealthResultForTicket(id),
  };
  res.json(detail);
});

export default router;
