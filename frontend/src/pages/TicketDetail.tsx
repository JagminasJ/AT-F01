import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { fetchTicketDetail, type TicketDetailData } from "../api";

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<TicketDetailData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchTicketDetail(parseInt(id, 10))
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return <div className="text-center py-16 text-gray-400">Loading...</div>;
  if (!data)
    return (
      <div className="text-center py-16 text-gray-500">Ticket not found.</div>
    );

  const { ticket, resource, notes, timeEntries, serviceCalls, healthResult } =
    data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/tickets"
          className="text-indigo-600 hover:text-indigo-800 text-sm"
        >
          &larr; Back
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">
          {ticket.ticketNumber}
        </h1>
        {healthResult && (
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              healthResult.overallStatus === "pass"
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {healthResult.overallStatus === "pass" ? "PASS" : "FAIL"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Section title="Ticket Info">
            <InfoGrid
              items={[
                { label: "Title", value: ticket.title },
                {
                  label: "Assigned To",
                  value: resource
                    ? `${resource.firstName} ${resource.lastName}`
                    : "Unassigned",
                },
                { label: "Status", value: String(ticket.status) },
                { label: "Priority", value: String(ticket.priority ?? "—") },
                {
                  label: "Due Date",
                  value: ticket.dueDateTime
                    ? new Date(ticket.dueDateTime).toLocaleString()
                    : "None",
                },
                {
                  label: "Created",
                  value: new Date(ticket.createDate).toLocaleString(),
                },
              ]}
            />
            {ticket.description && (
              <div className="mt-4">
                <p className="text-sm font-medium text-gray-500 mb-1">
                  Description
                </p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">
                  {ticket.description}
                </p>
              </div>
            )}
          </Section>

          {healthResult && (
            <Section title="Health Assessment">
              <div className="space-y-3">
                {healthResult.ruleResults.map((r) => (
                  <div
                    key={r.ruleId}
                    className={`p-3 rounded-lg border ${
                      r.passed
                        ? "border-green-200 bg-green-50"
                        : "border-red-200 bg-red-50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${r.passed ? "text-green-700" : "text-red-700"}`}
                      >
                        {r.passed ? "PASS" : "FAIL"}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {r.ruleName}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">{r.reason}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section title={`Notes (${notes.length})`}>
            {notes.length === 0 ? (
              <p className="text-sm text-gray-400">No notes.</p>
            ) : (
              <div className="space-y-3">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="border border-gray-200 rounded-lg p-3"
                  >
                    <p className="text-xs text-gray-400">
                      {new Date(n.createDateTime).toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-700 mt-1 whitespace-pre-wrap">
                      {n.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title={`Time Entries (${timeEntries.length})`}>
            {timeEntries.length === 0 ? (
              <p className="text-sm text-gray-400">No time entries.</p>
            ) : (
              <div className="space-y-2">
                {timeEntries.map((te) => (
                  <div
                    key={te.id}
                    className="border border-gray-200 rounded-lg p-3"
                  >
                    <div className="flex justify-between">
                      <span className="text-xs text-gray-400">
                        {new Date(te.dateWorked).toLocaleDateString()}
                      </span>
                      <span className="text-xs font-medium text-gray-900">
                        {te.hoursWorked}h
                      </span>
                    </div>
                    {te.summaryNotes && (
                      <p className="text-xs text-gray-600 mt-1">
                        {te.summaryNotes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title={`Service Calls (${serviceCalls.length})`}>
            {serviceCalls.length === 0 ? (
              <p className="text-sm text-gray-400">No service calls.</p>
            ) : (
              <div className="space-y-2">
                {serviceCalls.map((sc) => (
                  <div
                    key={sc.id}
                    className="border border-gray-200 rounded-lg p-3"
                  >
                    <p className="text-xs text-gray-400">
                      {new Date(sc.startDateTime).toLocaleString()} &mdash;{" "}
                      {new Date(sc.endDateTime).toLocaleString()}
                    </p>
                    <span
                      className={`text-xs font-medium ${sc.isComplete ? "text-green-600" : "text-yellow-600"}`}
                    >
                      {sc.isComplete ? "Complete" : "Open"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">{title}</h2>
      {children}
    </div>
  );
}

function InfoGrid({
  items,
}: {
  items: { label: string; value: string }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <p className="text-xs font-medium text-gray-500">{item.label}</p>
          <p className="text-sm text-gray-900">{item.value}</p>
        </div>
      ))}
    </div>
  );
}
