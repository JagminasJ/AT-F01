import { useEffect, useState } from "react";
import {
  fetchSummary,
  fetchSyncStatus,
  triggerSync,
  type DashboardSummary,
  type SyncStatus,
} from "../api";

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    fetchSummary().then(setSummary).catch(() => {});
    fetchSyncStatus().then(setSyncStatus).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const handleSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      const result = await triggerSync();
      if (!result.success) setError(result.error ?? "Sync failed");
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <div className="flex items-center gap-4">
          {syncStatus?.lastRunAt && (
            <span className="text-sm text-gray-500">
              Last sync: {new Date(syncStatus.lastRunAt).toLocaleString()}
              {syncStatus.lastRunStatus === "error" && (
                <span className="ml-1 text-red-500">(error)</span>
              )}
            </span>
          )}
          <button
            onClick={handleSync}
            disabled={syncing}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {syncing ? "Syncing..." : "Sync Now"}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <StatCard label="Total Tickets" value={summary.totalTickets} color="gray" />
            <StatCard label="Passing" value={summary.passCount} color="green" />
            <StatCard label="Failing" value={summary.failCount} color="red" />
          </div>

          {summary.byRule.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Failures by Rule</h2>
              <div className="space-y-3">
                {summary.byRule.map((rule) => (
                  <div key={rule.ruleId} className="flex items-center justify-between">
                    <span className="text-sm text-gray-700">{rule.ruleName}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-48 bg-gray-100 rounded-full h-2.5">
                        <div
                          className="bg-red-500 h-2.5 rounded-full transition-all"
                          style={{
                            width: `${summary.totalTickets > 0 ? (rule.failCount / summary.totalTickets) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-medium text-gray-900 w-8 text-right">
                        {rule.failCount}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {summary.byResource.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">By Resource</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-2 font-medium text-gray-500">Resource</th>
                      <th className="text-right py-3 px-2 font-medium text-gray-500">Total</th>
                      <th className="text-right py-3 px-2 font-medium text-gray-500">Pass</th>
                      <th className="text-right py-3 px-2 font-medium text-gray-500">Fail</th>
                      <th className="text-right py-3 px-2 font-medium text-gray-500">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.byResource.map((r) => (
                      <tr key={r.resourceId} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-2 font-medium text-gray-900">{r.resourceName}</td>
                        <td className="py-3 px-2 text-right text-gray-600">{r.totalTickets}</td>
                        <td className="py-3 px-2 text-right text-green-600">{r.passCount}</td>
                        <td className="py-3 px-2 text-right text-red-600">{r.failCount}</td>
                        <td className="py-3 px-2 text-right">
                          <span
                            className={`font-semibold ${
                              r.totalTickets > 0 && r.passCount / r.totalTickets >= 0.8
                                ? "text-green-600"
                                : "text-red-600"
                            }`}
                          >
                            {r.totalTickets > 0
                              ? `${Math.round((r.passCount / r.totalTickets) * 100)}%`
                              : "N/A"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {summary.totalTickets === 0 && (
            <div className="text-center py-16 text-gray-500">
              <p className="text-lg mb-2">No ticket data yet</p>
              <p className="text-sm">Click "Sync Now" to pull tickets from Autotask.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "gray" | "green" | "red";
}) {
  const colors = {
    gray: "bg-white text-gray-900",
    green: "bg-green-50 text-green-700 border-green-200",
    red: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <div
      className={`rounded-xl shadow-sm border border-gray-200 p-6 ${colors[color]}`}
    >
      <p className="text-sm font-medium opacity-75">{label}</p>
      <p className="text-3xl font-bold mt-1">{value}</p>
    </div>
  );
}
