import { useEffect, useState } from "react";
import { fetchDoctors, type Doctor } from "../lib/api";
import DoctorTable from "../components/DoctorTable";

type FilterTab = "all" | "pending" | "approved" | "rejected";

const tabs: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

export default function Doctors() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("pending"); // show pending first

  // Full load (shows spinner) — used for initial load + tab change
  async function load() {
    setLoading(true);
    setError(null);
    try {
      const status = activeTab === "all" ? undefined : activeTab;
      const data = await fetchDoctors(status);
      console.log("[Doctors] loaded:", data?.length, "doctors");
      setDoctors(data ?? []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load doctors";
      console.error("[Doctors] Failed to load:", msg);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  // Background refresh (no spinner) — used after approve/reject actions
  async function backgroundRefresh() {
    setRefreshing(true);
    try {
      const status = activeTab === "all" ? undefined : activeTab;
      const data = await fetchDoctors(status);
      console.log("[Doctors] background refresh:", data?.length, "doctors");
      setDoctors(data ?? []);
      setError(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to refresh doctors";
      console.error("[Doctors] Background refresh failed:", msg);
      // Don't show error for background refresh — keep showing stale data
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load();
  }, [activeTab]);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          Doctor Verification
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Review and verify doctor accounts. Click the PMDC # to verify on{" "}
          <a
            href="https://www.pmdc.org.pk/DoctorsVerification"
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 underline"
          >
            pmdc.org.pk
          </a>
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
              activeTab === tab.key
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <p className="text-red-700 font-medium">Failed to load doctors</p>
          <p className="text-red-500 text-sm mt-1">{error}</p>
          <button onClick={load} className="mt-4 px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer">Retry</button>
        </div>
      ) : (
        <div className="relative">
          {refreshing && (
            <div className="absolute top-2 right-2 z-10">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600" />
            </div>
          )}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <DoctorTable doctors={doctors} onRefresh={backgroundRefresh} />
          </div>
        </div>
      )}
    </div>
  );
}
