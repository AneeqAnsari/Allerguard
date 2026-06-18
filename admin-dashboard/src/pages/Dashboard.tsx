import { useEffect, useState } from "react";
import {
  fetchRevenueSummary,
  fetchStats,
  type RevenueTotalsByCurrency,
  type Stats,
} from "../lib/api";
import StatCard from "../components/StatCard";

function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [revenueByCurrency, setRevenueByCurrency] = useState<RevenueTotalsByCurrency[]>([]);
  const [loading, setLoading] = useState(true);
  const [revenueLoading, setRevenueLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revenueError, setRevenueError] = useState<string | null>(null);

  // Initial load for fast core stats
  async function loadStats() {
    try {
      setError(null);
      const statsData = await fetchStats();
      console.log("[Dashboard] stats loaded:", statsData);
      setStats(statsData);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load stats";
      console.error("[Dashboard] Failed to load stats:", msg);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function loadRevenueSummary() {
    try {
      setRevenueError(null);
      const revenueData = await fetchRevenueSummary(30);
      setRevenueByCurrency(revenueData.totalsByCurrency ?? []);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load revenue summary";
      console.warn("[Dashboard] Revenue summary load failed:", msg);
      setRevenueError(msg);
    } finally {
      setRevenueLoading(false);
    }
  }

  async function pollStats() {
    try {
      const statsData = await fetchStats();
      setStats(statsData);
      setError(null); // clear previous error if poll succeeds
    } catch {
      // Silently ignore poll failures — keep showing stale data
      console.warn("[Dashboard] Stats poll failed, keeping stale data");
    }
  }

  async function pollRevenueSummary() {
    try {
      const revenueData = await fetchRevenueSummary(30);
      setRevenueByCurrency(revenueData.totalsByCurrency ?? []);
      setRevenueError(null);
    } catch {
      console.warn("[Dashboard] Revenue poll failed, keeping stale data");
    }
  }

  useEffect(() => {
    loadStats();
    loadRevenueSummary();
    // Poll every 30 seconds for near-real-time
    const statsInterval = setInterval(pollStats, 30_000);
    const revenueInterval = setInterval(pollRevenueSummary, 30_000);
    return () => {
      clearInterval(statsInterval);
      clearInterval(revenueInterval);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-700 font-medium">Failed to load dashboard</p>
        <p className="text-red-500 text-sm mt-1">{error}</p>
        <button
          onClick={() => {
            setLoading(true);
            setRevenueLoading(true);
            loadStats();
            loadRevenueSummary();
          }}
          className="mt-4 px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
        <p className="text-sm text-gray-500 mt-1">
          Overview of the AllerGuard platform
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Total Patients"
          value={stats?.patientCount ?? 0}
          icon="👥"
          color="bg-blue-50"
        />
        <StatCard
          title="Total Doctors"
          value={stats?.doctorCount ?? 0}
          icon="🩺"
          color="bg-green-50"
        />
        <StatCard
          title="Pending Verification"
          value={stats?.pendingDoctorCount ?? 0}
          icon="⏳"
          color="bg-yellow-50"
        />
      </div>

      <div className="mt-8">
        <h3 className="text-lg font-semibold text-gray-900">Revenue Summary (Last 30 Days)</h3>
        <p className="text-sm text-gray-500 mt-1">
          Admin share is 30% of successful payments. Values are separated by currency.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mt-4">
          {revenueLoading && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <p className="text-sm font-medium text-gray-500">Revenue Summary</p>
              <p className="text-sm text-gray-600 mt-2">Loading revenue snapshot...</p>
            </div>
          )}

          {revenueByCurrency.map((item) => (
            <StatCard
              key={item.currency}
              title={`${item.currency} Admin Revenue`}
              value={formatMoney(item.adminRevenue, item.currency)}
              icon="💰"
              color="bg-emerald-50"
            />
          ))}

          {!revenueLoading && revenueByCurrency.length === 0 && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <p className="text-sm font-medium text-gray-500">Revenue Summary</p>
              <p className="text-sm text-gray-600 mt-2">
                No successful payments yet. Revenue cards will appear here once transactions are recorded.
              </p>
            </div>
          )}

          {revenueError && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-6">
              <p className="text-sm font-medium text-amber-800">Revenue data is temporarily unavailable</p>
              <p className="text-sm text-amber-700 mt-2">{revenueError}</p>
            </div>
          )}
        </div>
      </div>

      {(stats?.pendingDoctorCount ?? 0) > 0 && (
        <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="text-sm text-yellow-800">
            <strong>{stats!.pendingDoctorCount}</strong> doctor
            {stats!.pendingDoctorCount > 1 ? "s" : ""} waiting for
            verification.{" "}
            <a
              href="/doctors"
              className="underline font-medium hover:text-yellow-900"
            >
              Review now →
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
