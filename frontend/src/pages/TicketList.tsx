import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  fetchTickets,
  fetchResources,
  type PaginatedTickets,
  type Resource,
} from "../api";

const STATUS_LABELS: Record<number, string> = {
  1: "New",
  5: "Complete",
  8: "In Progress",
  13: "Waiting Customer",
  29: "Scheduled",
};

export default function TicketList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<PaginatedTickets | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);

  const page = parseInt(searchParams.get("page") ?? "1", 10);
  const resourceId = searchParams.get("resourceId")
    ? parseInt(searchParams.get("resourceId")!, 10)
    : undefined;
  const status = searchParams.get("status") ?? undefined;

  const load = () => {
    setLoading(true);
    fetchTickets({ page, pageSize: 25, resourceId, status })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, resourceId, status]);
  useEffect(() => { fetchResources().then(setResources).catch(() => {}); }, []);

  const totalPages = data ? Math.ceil(data.total / 25) : 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Tickets</h1>

      <div className="flex flex-wrap gap-4">
        <select
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          value={resourceId ?? ""}
          onChange={(e) => {
            const val = e.target.value;
            const params = new URLSearchParams(searchParams);
            if (val) params.set("resourceId", val);
            else params.delete("resourceId");
            params.set("page", "1");
            setSearchParams(params);
          }}
        >
          <option value="">All Resources</option>
          {resources.map((r) => (
            <option key={r.id} value={r.id}>
              {r.firstName} {r.lastName}
            </option>
          ))}
        </select>

        <select
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          value={status ?? ""}
          onChange={(e) => {
            const val = e.target.value;
            const params = new URLSearchParams(searchParams);
            if (val) params.set("status", val);
            else params.delete("status");
            params.set("page", "1");
            setSearchParams(params);
          }}
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Loading...</div>
      ) : !data || data.items.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          No tickets found. Try syncing data from the Dashboard.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Ticket #</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Title</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Due Date</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-500">Priority</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-gray-100 hover:bg-indigo-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/tickets/${t.id}`)}
                  >
                    <td className="py-3 px-4 font-mono text-indigo-600">{t.ticketNumber}</td>
                    <td className="py-3 px-4 text-gray-900 max-w-md truncate">{t.title}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      {t.dueDateTime
                        ? new Date(t.dueDateTime).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-gray-600">{t.priority ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">
              {data.total} ticket{data.total !== 1 ? "s" : ""} total
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => {
                  const params = new URLSearchParams(searchParams);
                  params.set("page", String(page - 1));
                  setSearchParams(params);
                }}
                className="px-3 py-1 rounded border text-sm disabled:opacity-40"
              >
                Prev
              </button>
              <span className="px-3 py-1 text-sm text-gray-600">
                {page} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => {
                  const params = new URLSearchParams(searchParams);
                  params.set("page", String(page + 1));
                  setSearchParams(params);
                }}
                className="px-3 py-1 rounded border text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: number }) {
  const label = STATUS_LABELS[status] ?? `Status ${status}`;
  const color =
    status === 5
      ? "bg-gray-100 text-gray-700"
      : status === 1
        ? "bg-blue-100 text-blue-700"
        : "bg-yellow-100 text-yellow-700";

  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}
