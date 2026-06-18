// import { useEffect, useState } from "react";
// import {
//   fetchEligiblePayoutConsultations,
//   fetchConsultationPayoutStatus,
//   fetchRevenueAnalytics,
//   fetchTestPayoutModeStatus,
//   triggerConsultationPayout,
//   type ConsultationPayout,
//   type EligiblePayoutConsultation,
//   type RevenueAnalytics,
//   type RevenueTotalsByCurrency,
// } from "../lib/api";
// import {
//   ResponsiveContainer,
//   LineChart,
//   Line,
//   XAxis,
//   YAxis,
//   Tooltip,
//   CartesianGrid,
//   Legend,
//   BarChart,
//   Bar,
//   PieChart,
//   Pie,
//   Cell,
// } from "recharts";

// const PERIOD_OPTIONS = [7, 30, 90];
// const CHART_COLORS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

// function formatMoney(value: number, currency: string): string {
//   try {
//     return new Intl.NumberFormat("en-US", {
//       style: "currency",
//       currency,
//       maximumFractionDigits: 2,
//     }).format(value);
//   } catch {
//     return `${currency} ${value.toFixed(2)}`;
//   }
// }

// function CurrencyCard({ item }: { item: RevenueTotalsByCurrency }) {
//   return (
//     <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//       <div className="flex items-center justify-between">
//         <h4 className="text-sm font-medium text-gray-500">{item.currency} Revenue</h4>
//         <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2 py-1 rounded-md">
//           {item.transactionCount} txns
//         </span>
//       </div>
//       <p className="text-2xl font-bold text-gray-900 mt-3">
//         {formatMoney(item.grossRevenue, item.currency)}
//       </p>
//       <div className="mt-3 space-y-1 text-sm">
//         <p className="text-gray-600">
//           Admin 30%: <span className="font-semibold text-gray-900">{formatMoney(item.adminRevenue, item.currency)}</span>
//         </p>
//         <p className="text-gray-600">
//           Doctor 70%: <span className="font-semibold text-gray-900">{formatMoney(item.doctorRevenue, item.currency)}</span>
//         </p>
//       </div>
//     </div>
//   );
// }

// export default function Revenue() {
//   const [periodDays, setPeriodDays] = useState<number>(30);
//   const [selectedCurrency, setSelectedCurrency] = useState<string>("");
//   const [data, setData] = useState<RevenueAnalytics | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const [testPayoutEnabled, setTestPayoutEnabled] = useState(false);
//   const [testPayoutLoading, setTestPayoutLoading] = useState(true);
//   const [consultationIdInput, setConsultationIdInput] = useState("");
//   const [payoutNotes, setPayoutNotes] = useState("");
//   const [payoutLookupLoading, setPayoutLookupLoading] = useState(false);
//   const [triggeringPayout, setTriggeringPayout] = useState(false);
//   const [pickerLoading, setPickerLoading] = useState(false);
//   const [payoutError, setPayoutError] = useState<string | null>(null);
//   const [payoutMessage, setPayoutMessage] = useState<string | null>(null);
//   const [eligibleConsultations, setEligibleConsultations] = useState<
//     EligiblePayoutConsultation[]
//   >([]);
//   const [selectedEligibleConsultationId, setSelectedEligibleConsultationId] =
//     useState("");
//   const [consultationPayout, setConsultationPayout] =
//     useState<ConsultationPayout | null>(null);

//   async function load(selectedDays: number) {
//     try {
//       setError(null);
//       const payload = await fetchRevenueAnalytics(selectedDays);
//       setData(payload);
//     } catch (err: unknown) {
//       setError(err instanceof Error ? err.message : "Failed to load revenue analytics");
//     } finally {
//       setLoading(false);
//     }
//   }

//   useEffect(() => {
//     setLoading(true);
//     load(periodDays);
//   }, [periodDays]);

//   async function loadTestPayoutModeStatus() {
//     try {
//       const status = await fetchTestPayoutModeStatus();
//       setTestPayoutEnabled(status.enabled);
//       setPayoutError(null);
//     } catch (err: unknown) {
//       setPayoutError(
//         err instanceof Error
//           ? err.message
//           : "Failed to load test payout mode status",
//       );
//       setTestPayoutEnabled(false);
//     } finally {
//       setTestPayoutLoading(false);
//     }
//   }

//   useEffect(() => {
//     loadTestPayoutModeStatus();
//   }, []);

//   async function loadEligibleConsultations() {
//     setPickerLoading(true);
//     try {
//       const items = await fetchEligiblePayoutConsultations(25);
//       setEligibleConsultations(items);

//       if (items.length > 0) {
//         const current = consultationIdInput.trim();
//         const firstId = items[0].consultationId;
//         const hasCurrent = current
//           ? items.some((entry) => entry.consultationId === current)
//           : false;

//         if (!hasCurrent) {
//           setSelectedEligibleConsultationId(firstId);
//           setConsultationIdInput(firstId);
//         }
//       } else {
//         setSelectedEligibleConsultationId("");
//       }
//     } catch (err: unknown) {
//       setPayoutError(
//         err instanceof Error
//           ? err.message
//           : "Failed to load eligible consultations",
//       );
//     } finally {
//       setPickerLoading(false);
//     }
//   }

//   useEffect(() => {
//     if (!testPayoutEnabled) return;
//     loadEligibleConsultations();
//   }, [testPayoutEnabled]);

//   function handleEligibleConsultationSelect(value: string) {
//     setSelectedEligibleConsultationId(value);
//     setConsultationIdInput(value);
//     setPayoutMessage(null);
//     setPayoutError(null);
//   }

//   async function lookupConsultationPayout() {
//     const consultationId = consultationIdInput.trim();
//     if (!consultationId) {
//       setPayoutError("Enter a consultation ID first");
//       return;
//     }

//     setPayoutLookupLoading(true);
//     setPayoutError(null);
//     setPayoutMessage(null);

//     try {
//       const payload = await fetchConsultationPayoutStatus(consultationId);
//       setTestPayoutEnabled(payload.enabled);
//       setConsultationPayout(payload.payout);

//       if (!payload.payout) {
//         setPayoutMessage("No payout record exists yet for this consultation");
//       }
//     } catch (err: unknown) {
//       setPayoutError(
//         err instanceof Error ? err.message : "Failed to fetch payout status",
//       );
//     } finally {
//       setPayoutLookupLoading(false);
//     }
//   }

//   async function triggerPayoutForConsultation() {
//     const consultationId = consultationIdInput.trim();
//     if (!consultationId) {
//       setPayoutError("Enter a consultation ID first");
//       return;
//     }

//     if (!testPayoutEnabled) {
//       setPayoutError(
//         "Test payout trigger is disabled on backend. Enable ENABLE_TEST_PAYOUT_TRIGGER first.",
//       );
//       return;
//     }

//     setTriggeringPayout(true);
//     setPayoutError(null);
//     setPayoutMessage(null);

//     try {
//       const result = await triggerConsultationPayout(
//         consultationId,
//         payoutNotes.trim() || undefined,
//       );
//       setPayoutMessage(result.message);
//       setConsultationPayout(result.payout);
//       await loadEligibleConsultations();

//       // Keep revenue charts fresh if payments/reconciliation are monitored in parallel.
//       load(periodDays);
//     } catch (err: unknown) {
//       setPayoutError(
//         err instanceof Error
//           ? err.message
//           : "Failed to trigger consultation payout",
//       );
//     } finally {
//       setTriggeringPayout(false);
//     }
//   }

//   useEffect(() => {
//     if (!data?.totalsByCurrency?.length) return;
//     if (!selectedCurrency) {
//       setSelectedCurrency(data.totalsByCurrency[0].currency);
//       return;
//     }
//     const exists = data.totalsByCurrency.some((item) => item.currency === selectedCurrency);
//     if (!exists) {
//       setSelectedCurrency(data.totalsByCurrency[0].currency);
//     }
//   }, [data, selectedCurrency]);

//   const selectedCurrencyTotals =
//     data?.totalsByCurrency.find((item) => item.currency === selectedCurrency) || null;

//   const monthlyTrend = (data?.monthlyTrend || [])
//     .filter((point) => point.currency === selectedCurrency)
//     .map((point) => ({
//       ...point,
//       monthLabel: point.month,
//     }));

//   const methodSplit = (data?.paymentMethodSplit || [])
//     .filter((point) => point.currency === selectedCurrency)
//     .map((point) => ({
//       ...point,
//       methodLabel: point.method.toUpperCase(),
//     }));

//   const typeSplit = (data?.consultationTypeSplit || [])
//     .filter((point) => point.currency === selectedCurrency)
//     .map((point) => ({
//       ...point,
//       consultationTypeLabel: point.consultationType,
//     }));

//   const topDoctors = (data?.topDoctors || [])
//     .filter((point) => point.currency === selectedCurrency)
//     .slice(0, 6)
//     .map((point) => ({
//       ...point,
//       shortName:
//         point.doctorName.length > 16
//           ? `${point.doctorName.slice(0, 16)}...`
//           : point.doctorName,
//     }));

//   const paymentStatusData = [
//     {
//       name: "Paid",
//       value: data?.paymentStatus.paidConsultationCount || 0,
//     },
//     {
//       name: "Pending",
//       value: data?.paymentStatus.pendingConsultationCount || 0,
//     },
//   ];

//   if (loading) {
//     return (
//       <div className="flex items-center justify-center h-64">
//         <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
//         <p className="text-red-700 font-medium">Failed to load revenue analytics</p>
//         <p className="text-red-500 text-sm mt-1">{error}</p>
//         <button
//           onClick={() => {
//             setLoading(true);
//             load(periodDays);
//           }}
//           className="mt-4 px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
//         >
//           Retry
//         </button>
//       </div>
//     );
//   }

//   return (
//     <div>
//       <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
//         <div>
//           <h2 className="text-2xl font-bold text-gray-900">Revenue</h2>
//           <p className="text-sm text-gray-500 mt-1">
//             Payment analytics from successful transactions only (admin 30% / doctor 70%)
//           </p>
//         </div>

//         <div className="bg-white border border-gray-200 rounded-lg p-1 inline-flex gap-1 self-start">
//           {PERIOD_OPTIONS.map((days) => (
//             <button
//               key={days}
//               onClick={() => setPeriodDays(days)}
//               className={`px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
//                 periodDays === days
//                   ? "bg-indigo-600 text-white"
//                   : "text-gray-600 hover:bg-gray-100"
//               }`}
//             >
//               {days}d
//             </button>
//           ))}
//         </div>
//       </div>

//       <div className="mb-6 bg-white border border-gray-200 rounded-lg p-1 inline-flex gap-1 self-start">
//         {(data?.totalsByCurrency ?? []).map((item) => (
//           <button
//             key={item.currency}
//             onClick={() => setSelectedCurrency(item.currency)}
//             className={`px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
//               selectedCurrency === item.currency
//                 ? "bg-gray-900 text-white"
//                 : "text-gray-600 hover:bg-gray-100"
//             }`}
//           >
//             {item.currency}
//           </button>
//         ))}
//       </div>

//       <div className="mb-6 bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//         <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
//           <div>
//             <h3 className="text-sm font-medium text-gray-500">Test Manual Doctor Payout Trigger</h3>
//             <p className="text-sm text-gray-600 mt-1">
//               Trigger consultation payout manually for testing. This records payout status in DB and reflects instantly.
//             </p>
//           </div>
//           <span
//             className={`text-xs font-semibold px-2 py-1 rounded-md w-fit ${
//               testPayoutEnabled
//                 ? "bg-emerald-50 text-emerald-700"
//                 : "bg-amber-50 text-amber-700"
//             }`}
//           >
//             {testPayoutLoading
//               ? "Checking mode..."
//               : testPayoutEnabled
//                 ? "TEST MODE ENABLED"
//                 : "TEST MODE DISABLED"}
//           </span>
//         </div>

//         <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
//           <div>
//             <label className="block text-sm font-medium text-gray-700 mb-1">
//               Eligible Consultations Picker
//             </label>
//             <div className="flex gap-2">
//               <select
//                 value={selectedEligibleConsultationId}
//                 onChange={(e) =>
//                   handleEligibleConsultationSelect(e.target.value)
//                 }
//                 className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
//               >
//                 {eligibleConsultations.length === 0 ? (
//                   <option value="">No eligible consultations found</option>
//                 ) : (
//                   eligibleConsultations.map((entry) => (
//                     <option
//                       key={entry.consultationId}
//                       value={entry.consultationId}
//                     >
//                       {entry.doctorName} - {entry.consultationType} - {entry.currency} {entry.amount.toFixed(2)}
//                     </option>
//                   ))
//                 )}
//               </select>

//               <button
//                 onClick={loadEligibleConsultations}
//                 disabled={pickerLoading || !testPayoutEnabled}
//                 className="px-3 py-2 text-sm rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
//               >
//                 {pickerLoading ? "..." : "Reload"}
//               </button>
//             </div>
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-700 mb-1">
//               Consultation ID
//             </label>
//             <input
//               value={consultationIdInput}
//               onChange={(e) => setConsultationIdInput(e.target.value)}
//               placeholder="Paste consultation UUID"
//               className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-700 mb-1">
//               Admin Note (optional)
//             </label>
//             <input
//               value={payoutNotes}
//               onChange={(e) => setPayoutNotes(e.target.value)}
//               placeholder="Reason or audit note"
//               className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
//             />
//           </div>
//         </div>

//         <div className="flex flex-wrap gap-2 mt-4">
//           <button
//             onClick={lookupConsultationPayout}
//             disabled={payoutLookupLoading || triggeringPayout}
//             className="px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-800 hover:bg-gray-200 disabled:opacity-50 cursor-pointer"
//           >
//             {payoutLookupLoading ? "Checking..." : "Check Payout Status"}
//           </button>

//           <button
//             onClick={triggerPayoutForConsultation}
//             disabled={!testPayoutEnabled || triggeringPayout || payoutLookupLoading}
//             className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
//           >
//             {triggeringPayout ? "Triggering..." : "Trigger Payout (Test)"}
//           </button>

//           <button
//             onClick={loadTestPayoutModeStatus}
//             disabled={testPayoutLoading}
//             className="px-4 py-2 text-sm rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
//           >
//             Refresh Mode
//           </button>
//         </div>

//         {payoutError && <p className="text-sm text-red-600 mt-3">{payoutError}</p>}
//         {payoutMessage && !payoutError && (
//           <p className="text-sm text-emerald-700 mt-3">{payoutMessage}</p>
//         )}

//         {consultationPayout && (
//           <div className="mt-4 bg-gray-50 border border-gray-200 rounded-lg p-4">
//             <h4 className="text-sm font-semibold text-gray-800">Latest Payout Record</h4>
//             <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2 text-sm text-gray-700">
//               <p>
//                 Status: <span className="font-semibold">{consultationPayout.status.toUpperCase()}</span>
//               </p>
//               <p>
//                 Amount: <span className="font-semibold">{formatMoney(consultationPayout.amount, consultationPayout.currency)}</span>
//               </p>
//               <p>
//                 Triggered at: <span className="font-semibold">{formatDateTime(consultationPayout.triggered_at)}</span>
//               </p>
//               <p>
//                 Paid at: <span className="font-semibold">{formatDateTime(consultationPayout.paid_at)}</span>
//               </p>
//               <p>
//                 Reference: <span className="font-semibold">{consultationPayout.reference || "-"}</span>
//               </p>
//               <p>
//                 Doctor ID: <span className="font-semibold">{consultationPayout.doctor_id}</span>
//               </p>
//             </div>
//           </div>
//         )}
//       </div>

//       <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
//         {(data?.totalsByCurrency ?? []).map((item) => (
//           <CurrencyCard key={item.currency} item={item} />
//         ))}
//       </div>

//       <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//           <h3 className="text-sm font-medium text-gray-500">Monthly Admin Revenue Trend ({selectedCurrency})</h3>
//           <div className="mt-4 h-72">
//             <ResponsiveContainer width="100%" height="100%">
//               <LineChart data={monthlyTrend}>
//                 <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
//                 <XAxis dataKey="monthLabel" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Line type="monotone" dataKey="adminRevenue" name="Admin Revenue" stroke="#4F46E5" strokeWidth={3} />
//                 <Line type="monotone" dataKey="grossRevenue" name="Gross Revenue" stroke="#10B981" strokeWidth={2} />
//               </LineChart>
//             </ResponsiveContainer>
//           </div>
//         </div>

//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//           <h3 className="text-sm font-medium text-gray-500">Payment Method Split ({selectedCurrency})</h3>
//           <div className="mt-4 h-72">
//             <ResponsiveContainer width="100%" height="100%">
//               <PieChart>
//                 <Pie
//                   data={methodSplit}
//                   dataKey="grossRevenue"
//                   nameKey="methodLabel"
//                   outerRadius={100}
//                   label
//                 >
//                   {methodSplit.map((entry, index) => (
//                     <Cell key={`${entry.methodLabel}-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
//                   ))}
//                 </Pie>
//                 <Tooltip />
//                 <Legend />
//               </PieChart>
//             </ResponsiveContainer>
//           </div>
//         </div>
//       </div>

//       <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//           <h3 className="text-sm font-medium text-gray-500">Revenue by Consultation Type ({selectedCurrency})</h3>
//           <div className="mt-4 h-72">
//             <ResponsiveContainer width="100%" height="100%">
//               <BarChart data={typeSplit}>
//                 <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
//                 <XAxis dataKey="consultationTypeLabel" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Bar dataKey="adminRevenue" name="Admin Revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} />
//                 <Bar dataKey="grossRevenue" name="Gross Revenue" fill="#10B981" radius={[6, 6, 0, 0]} />
//               </BarChart>
//             </ResponsiveContainer>
//           </div>
//         </div>

//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//           <h3 className="text-sm font-medium text-gray-500">Top Doctors by Revenue ({selectedCurrency})</h3>
//           <div className="mt-4 h-72">
//             <ResponsiveContainer width="100%" height="100%">
//               <BarChart data={topDoctors}>
//                 <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
//                 <XAxis dataKey="shortName" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Bar dataKey="doctorRevenue" name="Doctor Revenue" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
//                 <Bar dataKey="adminRevenue" name="Admin Revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} />
//               </BarChart>
//             </ResponsiveContainer>
//           </div>
//         </div>
//       </div>

//       <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//           <h3 className="text-sm font-medium text-gray-500">Consultation Payment Status</h3>
//           <div className="mt-4 h-56">
//             <ResponsiveContainer width="100%" height="100%">
//               <BarChart data={paymentStatusData}>
//                 <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
//                 <XAxis dataKey="name" />
//                 <YAxis allowDecimals={false} />
//                 <Tooltip />
//                 <Bar dataKey="value" fill="#F59E0B" radius={[6, 6, 0, 0]} />
//               </BarChart>
//             </ResponsiveContainer>
//           </div>
//           <div className="mt-4 space-y-2 text-sm">
//             <p className="text-gray-700">
//               Paid consultations: <span className="font-semibold">{data?.paymentStatus.paidConsultationCount ?? 0}</span>
//             </p>
//             <p className="text-gray-700">
//               Pending consultations: <span className="font-semibold">{data?.paymentStatus.pendingConsultationCount ?? 0}</span>
//             </p>
//           </div>
//         </div>

//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
//           <h3 className="text-sm font-medium text-gray-500">Currency Snapshot ({selectedCurrency})</h3>
//           <ul className="mt-4 space-y-2 text-sm text-gray-700">
//             <li className="flex items-center justify-between gap-3">
//               <span>Gross revenue</span>
//               <span className="font-semibold">
//                 {selectedCurrencyTotals
//                   ? formatMoney(selectedCurrencyTotals.grossRevenue, selectedCurrency)
//                   : "-"}
//               </span>
//             </li>
//             <li className="flex items-center justify-between gap-3">
//               <span>Admin revenue (30%)</span>
//               <span className="font-semibold">
//                 {selectedCurrencyTotals
//                   ? formatMoney(selectedCurrencyTotals.adminRevenue, selectedCurrency)
//                   : "-"}
//               </span>
//             </li>
//             <li className="flex items-center justify-between gap-3">
//               <span>Doctor revenue (70%)</span>
//               <span className="font-semibold">
//                 {selectedCurrencyTotals
//                   ? formatMoney(selectedCurrencyTotals.doctorRevenue, selectedCurrency)
//                   : "-"}
//               </span>
//             </li>
//             <li className="flex items-center justify-between gap-3">
//               <span>Transactions</span>
//               <span className="font-semibold">
//                 {selectedCurrencyTotals?.transactionCount ?? 0}
//               </span>
//             </li>
//           </ul>
//         </div>
//       </div>
//     </div>
//   );
// }

// function formatDateTime(value: string | null): string {
//   if (!value) return "-";
//   const date = new Date(value);
//   if (Number.isNaN(date.getTime())) return value;
//   return date.toLocaleString();
// }

import { useEffect, useState } from "react";
import {
  fetchEligiblePayoutConsultations,
  fetchConsultationPayoutStatus,
  fetchRevenueAnalytics,
  fetchTestPayoutModeStatus,
  triggerConsultationPayout,
  type ConsultationPayout,
  type EligiblePayoutConsultation,
  type RevenueAnalytics,
  type RevenueTotalsByCurrency,
} from "../lib/api";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const PERIOD_OPTIONS = [7, 30, 90];
const CHART_COLORS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"];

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

function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function CurrencyCard({ item }: { item: RevenueTotalsByCurrency }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-gray-500">{item.currency} Revenue</h4>
        <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2 py-1 rounded-md">
          {item.transactionCount} txns
        </span>
      </div>
      <p className="text-2xl font-bold text-gray-900 mt-3">
        {formatMoney(item.grossRevenue, item.currency)}
      </p>
      <div className="mt-3 space-y-1 text-sm">
        <p className="text-gray-600">
          Admin 30%:{" "}
          <span className="font-semibold text-gray-900">
            {formatMoney(item.adminRevenue, item.currency)}
          </span>
        </p>
        <p className="text-gray-600">
          Doctor 70%:{" "}
          <span className="font-semibold text-gray-900">
            {formatMoney(item.doctorRevenue, item.currency)}
          </span>
        </p>
      </div>
    </div>
  );
}

export default function Revenue() {
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [selectedCurrency, setSelectedCurrency] = useState<string>("");
  const [data, setData] = useState<RevenueAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testPayoutEnabled, setTestPayoutEnabled] = useState(false);
  const [testPayoutLoading, setTestPayoutLoading] = useState(true);
  const [consultationIdInput, setConsultationIdInput] = useState("");
  const [payoutNotes, setPayoutNotes] = useState("");
  const [payoutLookupLoading, setPayoutLookupLoading] = useState(false);
  const [triggeringPayout, setTriggeringPayout] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [payoutMessage, setPayoutMessage] = useState<string | null>(null);
  const [eligibleConsultations, setEligibleConsultations] = useState<EligiblePayoutConsultation[]>([]);
  const [selectedEligibleConsultationId, setSelectedEligibleConsultationId] = useState("");
  const [consultationPayout, setConsultationPayout] = useState<ConsultationPayout | null>(null);

  async function load(selectedDays: number) {
    try {
      setError(null);
      const payload = await fetchRevenueAnalytics(selectedDays);
      setData(payload);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load revenue analytics");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    load(periodDays);
  }, [periodDays]);

  async function loadTestPayoutModeStatus() {
    try {
      const status = await fetchTestPayoutModeStatus();
      setTestPayoutEnabled(status.enabled);
      setPayoutError(null);
    } catch (err: unknown) {
      setPayoutError(err instanceof Error ? err.message : "Failed to load test payout mode status");
      setTestPayoutEnabled(false);
    } finally {
      setTestPayoutLoading(false);
    }
  }

  useEffect(() => {
    loadTestPayoutModeStatus();
  }, []);

  async function loadEligibleConsultations() {
    setPickerLoading(true);
    try {
      const items = await fetchEligiblePayoutConsultations(25);
      setEligibleConsultations(items);
      if (items.length > 0) {
        const current = consultationIdInput.trim();
        const firstId = items[0].consultationId;
        const hasCurrent = current ? items.some((e) => e.consultationId === current) : false;
        if (!hasCurrent) {
          setSelectedEligibleConsultationId(firstId);
          setConsultationIdInput(firstId);
        }
      } else {
        setSelectedEligibleConsultationId("");
      }
    } catch (err: unknown) {
      setPayoutError(err instanceof Error ? err.message : "Failed to load eligible consultations");
    } finally {
      setPickerLoading(false);
    }
  }

  useEffect(() => {
    if (!testPayoutEnabled) return;
    loadEligibleConsultations();
  }, [testPayoutEnabled]);

  function handleEligibleConsultationSelect(value: string) {
    setSelectedEligibleConsultationId(value);
    setConsultationIdInput(value);
    setPayoutMessage(null);
    setPayoutError(null);
  }

  async function lookupConsultationPayout() {
    const consultationId = consultationIdInput.trim();
    if (!consultationId) { setPayoutError("Enter a consultation ID first"); return; }
    setPayoutLookupLoading(true);
    setPayoutError(null);
    setPayoutMessage(null);
    try {
      const payload = await fetchConsultationPayoutStatus(consultationId);
      setTestPayoutEnabled(payload.enabled);
      setConsultationPayout(payload.payout);
      if (!payload.payout) setPayoutMessage("No payout record exists yet for this consultation");
    } catch (err: unknown) {
      setPayoutError(err instanceof Error ? err.message : "Failed to fetch payout status");
    } finally {
      setPayoutLookupLoading(false);
    }
  }

  async function triggerPayoutForConsultation() {
    const consultationId = consultationIdInput.trim();
    if (!consultationId) { setPayoutError("Enter a consultation ID first"); return; }
    if (!testPayoutEnabled) {
      setPayoutError("Test payout trigger is disabled on backend. Enable ENABLE_TEST_PAYOUT_TRIGGER first.");
      return;
    }
    setTriggeringPayout(true);
    setPayoutError(null);
    setPayoutMessage(null);
    try {
      const result = await triggerConsultationPayout(consultationId, payoutNotes.trim() || undefined);
      setPayoutMessage(result.message);
      setConsultationPayout(result.payout);
      await loadEligibleConsultations();
      load(periodDays);
    } catch (err: unknown) {
      setPayoutError(err instanceof Error ? err.message : "Failed to trigger consultation payout");
    } finally {
      setTriggeringPayout(false);
    }
  }

  useEffect(() => {
    if (!data?.totalsByCurrency?.length) return;
    if (!selectedCurrency) { setSelectedCurrency(data.totalsByCurrency[0].currency); return; }
    const exists = data.totalsByCurrency.some((item) => item.currency === selectedCurrency);
    if (!exists) setSelectedCurrency(data.totalsByCurrency[0].currency);
  }, [data, selectedCurrency]);

  const selectedCurrencyTotals = data?.totalsByCurrency.find((item) => item.currency === selectedCurrency) || null;

  const monthlyTrend = (data?.monthlyTrend || [])
    .filter((p) => p.currency === selectedCurrency)
    .map((p) => ({ ...p, monthLabel: p.month }));

  const methodSplit = (data?.paymentMethodSplit || [])
    .filter((p) => p.currency === selectedCurrency)
    .map((p) => ({ ...p, methodLabel: p.method.toUpperCase() }));

  const typeSplit = (data?.consultationTypeSplit || [])
    .filter((p) => p.currency === selectedCurrency)
    .map((p) => ({ ...p, consultationTypeLabel: p.consultationType }));

  const topDoctors = (data?.topDoctors || [])
    .filter((p) => p.currency === selectedCurrency)
    .slice(0, 6)
    .map((p) => ({
      ...p,
      shortName: p.doctorName.length > 16 ? `${p.doctorName.slice(0, 16)}...` : p.doctorName,
    }));

  const paymentStatusData = [
    { name: "Paid", value: data?.paymentStatus.paidConsultationCount || 0 },
    { name: "Pending", value: data?.paymentStatus.pendingConsultationCount || 0 },
  ];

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
        <p className="text-red-700 font-medium">Failed to load revenue analytics</p>
        <p className="text-red-500 text-sm mt-1">{error}</p>
        <button
          onClick={() => { setLoading(true); load(periodDays); }}
          className="mt-4 px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Revenue</h2>
          <p className="text-sm text-gray-500 mt-1">
            Payment analytics from successful transactions only (admin 30% / doctor 70%)
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-1 inline-flex gap-1 self-start">
          {PERIOD_OPTIONS.map((days) => (
            <button
              key={days}
              onClick={() => setPeriodDays(days)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
                periodDays === days ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {days}d
            </button>
          ))}
        </div>
      </div>

      {/* Currency selector */}
      <div className="mb-6 bg-white border border-gray-200 rounded-lg p-1 inline-flex gap-1 self-start">
        {(data?.totalsByCurrency ?? []).map((item) => (
          <button
            key={item.currency}
            onClick={() => setSelectedCurrency(item.currency)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer ${
              selectedCurrency === item.currency ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {item.currency}
          </button>
        ))}
      </div>

      {/* Payout trigger panel */}
      <div className="mb-6 bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-gray-500">Test Manual Doctor Payout Trigger</h3>
            <p className="text-sm text-gray-600 mt-1">
              Trigger consultation payout manually for testing. This records payout status in DB and reflects instantly.
            </p>
          </div>
          <span className={`text-xs font-semibold px-2 py-1 rounded-md w-fit ${
            testPayoutEnabled ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
          }`}>
            {testPayoutLoading ? "Checking mode..." : testPayoutEnabled ? "TEST MODE ENABLED" : "TEST MODE DISABLED"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Eligible Consultations Picker</label>
            <div className="flex gap-2">
              <select
                value={selectedEligibleConsultationId}
                onChange={(e) => handleEligibleConsultationSelect(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {eligibleConsultations.length === 0 ? (
                  <option value="">No eligible consultations found</option>
                ) : (
                  eligibleConsultations.map((entry) => (
                    <option key={entry.consultationId} value={entry.consultationId}>
                      {entry.doctorName} — {entry.consultationType} — {entry.currency} {entry.amount.toFixed(2)}
                    </option>
                  ))
                )}
              </select>
              <button
                onClick={loadEligibleConsultations}
                disabled={pickerLoading || !testPayoutEnabled}
                className="px-3 py-2 text-sm rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
              >
                {pickerLoading ? "..." : "Reload"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Consultation ID</label>
            <input
              value={consultationIdInput}
              onChange={(e) => setConsultationIdInput(e.target.value)}
              placeholder="Paste consultation UUID"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Admin Note (optional)</label>
            <input
              value={payoutNotes}
              onChange={(e) => setPayoutNotes(e.target.value)}
              placeholder="Reason or audit note"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={lookupConsultationPayout}
            disabled={payoutLookupLoading || triggeringPayout}
            className="px-4 py-2 text-sm rounded-lg bg-gray-100 text-gray-800 hover:bg-gray-200 disabled:opacity-50 cursor-pointer"
          >
            {payoutLookupLoading ? "Checking..." : "Check Payout Status"}
          </button>
          <button
            onClick={triggerPayoutForConsultation}
            disabled={!testPayoutEnabled || triggeringPayout || payoutLookupLoading}
            className="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {triggeringPayout ? "Triggering..." : "Trigger Payout (Test)"}
          </button>
          <button
            onClick={loadTestPayoutModeStatus}
            disabled={testPayoutLoading}
            className="px-4 py-2 text-sm rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            Refresh Mode
          </button>
        </div>

        {payoutError && <p className="text-sm text-red-600 mt-3">{payoutError}</p>}
        {payoutMessage && !payoutError && <p className="text-sm text-emerald-700 mt-3">{payoutMessage}</p>}

        {consultationPayout && (
          <div className="mt-4 bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-gray-800">Latest Payout Record</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2 text-sm text-gray-700">
              <p>Status: <span className="font-semibold">{consultationPayout.status.toUpperCase()}</span></p>
              <p>Amount: <span className="font-semibold">{formatMoney(consultationPayout.amount, consultationPayout.currency)}</span></p>
              <p>Triggered at: <span className="font-semibold">{formatDateTime(consultationPayout.triggered_at)}</span></p>
              <p>Paid at: <span className="font-semibold">{formatDateTime(consultationPayout.paid_at)}</span></p>
              <p>Reference: <span className="font-semibold">{consultationPayout.reference || "-"}</span></p>
              <p>Doctor ID: <span className="font-semibold">{consultationPayout.doctor_id}</span></p>
            </div>
          </div>
        )}
      </div>

      {/* Currency cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {(data?.totalsByCurrency ?? []).map((item) => (
          <CurrencyCard key={item.currency} item={item} />
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-sm font-medium text-gray-500">Monthly Admin Revenue Trend ({selectedCurrency})</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="monthLabel" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="adminRevenue" name="Admin Revenue" stroke="#4F46E5" strokeWidth={3} />
                <Line type="monotone" dataKey="grossRevenue" name="Gross Revenue" stroke="#10B981" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-sm font-medium text-gray-500">Payment Method Split ({selectedCurrency})</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={methodSplit} dataKey="grossRevenue" nameKey="methodLabel" outerRadius={100} label>
                  {methodSplit.map((entry, index) => (
                    <Cell key={`${entry.methodLabel}-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-sm font-medium text-gray-500">Revenue by Consultation Type ({selectedCurrency})</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={typeSplit}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="consultationTypeLabel" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="adminRevenue" name="Admin Revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="grossRevenue" name="Gross Revenue" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-sm font-medium text-gray-500">Top Doctors by Revenue ({selectedCurrency})</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topDoctors}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="shortName" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="doctorRevenue" name="Doctor Revenue" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
                <Bar dataKey="adminRevenue" name="Admin Revenue" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-sm font-medium text-gray-500">Consultation Payment Status</h3>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paymentStatusData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <p className="text-gray-700">Paid consultations: <span className="font-semibold">{data?.paymentStatus.paidConsultationCount ?? 0}</span></p>
            <p className="text-gray-700">Pending consultations: <span className="font-semibold">{data?.paymentStatus.pendingConsultationCount ?? 0}</span></p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h3 className="text-sm font-medium text-gray-500">Currency Snapshot ({selectedCurrency})</h3>
          <ul className="mt-4 space-y-2 text-sm text-gray-700">
            <li className="flex items-center justify-between gap-3">
              <span>Gross revenue</span>
              <span className="font-semibold">
                {selectedCurrencyTotals ? formatMoney(selectedCurrencyTotals.grossRevenue, selectedCurrency) : "-"}
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Admin revenue (30%)</span>
              <span className="font-semibold">
                {selectedCurrencyTotals ? formatMoney(selectedCurrencyTotals.adminRevenue, selectedCurrency) : "-"}
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Doctor revenue (70%)</span>
              <span className="font-semibold">
                {selectedCurrencyTotals ? formatMoney(selectedCurrencyTotals.doctorRevenue, selectedCurrency) : "-"}
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Transactions</span>
              <span className="font-semibold">{selectedCurrencyTotals?.transactionCount ?? 0}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}