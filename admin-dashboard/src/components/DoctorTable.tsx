// import { useState } from "react";
// import { approveDoctor, rejectDoctor, type Doctor } from "../lib/api";

// interface DoctorTableProps {
//   doctors: Doctor[];
//   onRefresh: () => void;
// }

// export default function DoctorTable({ doctors, onRefresh }: DoctorTableProps) {
//   const [actionLoading, setActionLoading] = useState<string | null>(null);
//   const [rejectingId, setRejectingId] = useState<string | null>(null);
//   const [rejectReason, setRejectReason] = useState("");
//   const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

//   function showToast(type: "success" | "error", message: string) {
//     setToast({ type, message });
//     setTimeout(() => setToast(null), 4000);
//   }

//   async function handleApprove(id: string) {
//     setActionLoading(id);
//     try {
//       console.log("[DoctorTable] Approving doctor:", id);
//       await approveDoctor(id);
//       console.log("[DoctorTable] Approve succeeded, refreshing...");
//       showToast("success", "Doctor approved successfully!");
//       onRefresh();
//     } catch (err: unknown) {
//       const msg = err instanceof Error ? err.message : "Failed to approve";
//       console.error("[DoctorTable] Approve failed:", msg);
//       showToast("error", msg);
//     } finally {
//       setActionLoading(null);
//     }
//   }

//   async function handleReject(id: string) {
//     if (!rejectReason.trim()) {
//       alert("Please provide a rejection reason.");
//       return;
//     }
//     setActionLoading(id);
//     try {
//       console.log("[DoctorTable] Rejecting doctor:", id);
//       await rejectDoctor(id, rejectReason.trim());
//       console.log("[DoctorTable] Reject succeeded, refreshing...");
//       setRejectingId(null);
//       setRejectReason("");
//       showToast("success", "Doctor rejected.");
//       onRefresh();
//     } catch (err: unknown) {
//       const msg = err instanceof Error ? err.message : "Failed to reject";
//       console.error("[DoctorTable] Reject failed:", msg);
//       showToast("error", msg);
//     } finally {
//       setActionLoading(null);
//     }
//   }

//   const statusBadge = (status: Doctor["verification_status"]) => {
//     const map = {
//       pending: "bg-yellow-100 text-yellow-800",
//       approved: "bg-green-100 text-green-800",
//       rejected: "bg-red-100 text-red-800",
//     };
//     return (
//       <span
//         className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${map[status]}`}
//       >
//         {status.charAt(0).toUpperCase() + status.slice(1)}
//       </span>
//     );
//   };

//   if (!doctors || doctors.length === 0) {
//     return (
//       <div className="text-center py-12 text-gray-500">
//         No doctors found for this filter.
//       </div>
//     );
//   }

//   return (
//     <div className="overflow-x-auto">
//       {/* Toast notification */}
//       {toast && (
//         <div className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-lg shadow-lg text-sm font-medium transition-all ${
//           toast.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
//         }`}>
//           {toast.type === "success" ? "\u2705 " : "\u274C "}{toast.message}
//         </div>
//       )}

//       <table className="min-w-full divide-y divide-gray-200">
//         <thead className="bg-gray-50">
//           <tr>
//             {[
//               "Name",
//               "Email",
//               "Speciality",
//               "City",
//               "PMDC #",
//               "Status",
//               "Actions",
//             ].map((h) => (
//               <th
//                 key={h}
//                 className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
//               >
//                 {h}
//               </th>
//             ))}
//           </tr>
//         </thead>
//         <tbody className="bg-white divide-y divide-gray-200">
//           {doctors.map((doc) => (
//             <tr key={doc.id} className="hover:bg-gray-50">
//               <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">
//                 {doc.name}
//               </td>
//               <td className="px-4 py-3 text-sm text-gray-600">{doc.email}</td>
//               <td className="px-4 py-3 text-sm text-gray-600">
//                 {doc.speciality}
//               </td>
//               <td className="px-4 py-3 text-sm text-gray-600">{doc.city}</td>
//               <td className="px-4 py-3 text-sm text-gray-600">
//                 <a
//                   href={`https://www.pmdc.org.pk/DoctorsVerification`}
//                   target="_blank"
//                   rel="noopener noreferrer"
//                   className="text-indigo-600 hover:underline"
//                 >
//                   {doc.pmdcnumber}
//                 </a>
//               </td>
//               <td className="px-4 py-3 text-sm">
//                 {statusBadge(doc.verification_status)}
//               </td>
//               <td className="px-4 py-3 text-sm space-x-2 whitespace-nowrap">
//                 {doc.verification_status === "pending" && (
//                   <>
//                     <button
//                       disabled={actionLoading === doc.id}
//                       onClick={() => handleApprove(doc.id)}
//                       className="px-3 py-1 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-md disabled:opacity-50 cursor-pointer"
//                     >
//                       {actionLoading === doc.id ? "..." : "Approve"}
//                     </button>
//                     <button
//                       disabled={actionLoading === doc.id}
//                       onClick={() =>
//                         setRejectingId(rejectingId === doc.id ? null : doc.id)
//                       }
//                       className="px-3 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md disabled:opacity-50 cursor-pointer"
//                     >
//                       Reject
//                     </button>
//                   </>
//                 )}
//                 {doc.verification_status === "rejected" && (
//                   <button
//                     disabled={actionLoading === doc.id}
//                     onClick={() => handleApprove(doc.id)}
//                     className="px-3 py-1 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-md disabled:opacity-50 cursor-pointer"
//                   >
//                     Re-approve
//                   </button>
//                 )}
//                 {doc.verification_status === "approved" && (
//                   <span className="text-gray-400 text-xs">Verified</span>
//                 )}
//               </td>
//             </tr>
//           ))}
//         </tbody>
//       </table>

//       {/* Rejection reason modal (inline) */}
//       {rejectingId && (
//         <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
//           <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
//             <h3 className="text-lg font-semibold text-gray-900 mb-2">
//               Reject Doctor
//             </h3>
//             <p className="text-sm text-gray-500 mb-4">
//               Provide a reason for rejection. The doctor will see this when they
//               try to sign in.
//             </p>
//             <textarea
//               value={rejectReason}
//               onChange={(e) => setRejectReason(e.target.value)}
//               placeholder="e.g. PMDC number could not be verified"
//               className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
//               rows={3}
//             />
//             <div className="flex justify-end gap-3 mt-4">
//               <button
//                 onClick={() => {
//                   setRejectingId(null);
//                   setRejectReason("");
//                 }}
//                 className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
//               >
//                 Cancel
//               </button>
//               <button
//                 disabled={actionLoading === rejectingId}
//                 onClick={() => handleReject(rejectingId)}
//                 className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50 cursor-pointer"
//               >
//                 {actionLoading === rejectingId
//                   ? "Rejecting..."
//                   : "Confirm Reject"}
//               </button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }


import { useState } from "react";
import { approveDoctor, rejectDoctor, type Doctor } from "../lib/api";

interface DoctorTableProps {
  doctors: Doctor[];
  onRefresh: () => void;
}

export default function DoctorTable({ doctors, onRefresh }: DoctorTableProps) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  function showToast(type: "success" | "error", message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }

  async function handleApprove(id: string) {
    setActionLoading(id);
    try {
      await approveDoctor(id);
      showToast("success", "Doctor approved successfully!");
      onRefresh();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to approve");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject(id: string) {
    if (!rejectReason.trim()) {
      alert("Please provide a rejection reason.");
      return;
    }
    setActionLoading(id);
    try {
      await rejectDoctor(id, rejectReason.trim());
      setRejectingId(null);
      setRejectReason("");
      showToast("success", "Doctor rejected.");
      onRefresh();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to reject");
    } finally {
      setActionLoading(null);
    }
  }

  const statusBadge = (status: Doctor["verification_status"]) => {
    const map = {
      pending: "bg-yellow-100 text-yellow-800",
      approved: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
    };
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${map[status]}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (!doctors || doctors.length === 0) {
    return <div className="text-center py-12 text-gray-500">No doctors found for this filter.</div>;
  }

  return (
    <div className="overflow-x-auto">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-lg shadow-lg text-sm font-medium ${
          toast.type === "success" ? "bg-green-600 text-white" : "bg-red-600 text-white"
        }`}>
          {toast.type === "success" ? "✅ " : "❌ "}{toast.message}
        </div>
      )}

      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {["Name", "Email", "Mobile", "Speciality", "City", "Area", "Clinic", "PMDC #", "Status", "Actions"].map((h) => (
              <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {doctors.map((doc) => (
            <tr key={doc.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">{doc.name}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{doc.email}</td>
              <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">{doc.mobile_number}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{doc.speciality}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{doc.city}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{doc.area ?? "—"}</td>
              <td className="px-4 py-3 text-sm text-gray-600">{doc.clinic_name ?? "—"}</td>
              <td className="px-4 py-3 text-sm text-gray-600">
                <a
                  href="https://www.pmdc.org.pk/DoctorsVerification"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-600 hover:underline"
                >
                  {doc.pmdcnumber}
                </a>
              </td>
              <td className="px-4 py-3 text-sm">{statusBadge(doc.verification_status)}</td>
              <td className="px-4 py-3 text-sm space-x-2 whitespace-nowrap">
                {doc.verification_status === "pending" && (
                  <>
                    <button
                      disabled={actionLoading === doc.id}
                      onClick={() => handleApprove(doc.id)}
                      className="px-3 py-1 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-md disabled:opacity-50 cursor-pointer"
                    >
                      {actionLoading === doc.id ? "..." : "Approve"}
                    </button>
                    <button
                      disabled={actionLoading === doc.id}
                      onClick={() => setRejectingId(rejectingId === doc.id ? null : doc.id)}
                      className="px-3 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md disabled:opacity-50 cursor-pointer"
                    >
                      Reject
                    </button>
                  </>
                )}
                {doc.verification_status === "rejected" && (
                  <div className="space-x-2">
                    <button
                      disabled={actionLoading === doc.id}
                      onClick={() => handleApprove(doc.id)}
                      className="px-3 py-1 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-md disabled:opacity-50 cursor-pointer"
                    >
                      Re-approve
                    </button>
                    {doc.rejection_reason && (
                      <span className="text-xs text-gray-400" title={doc.rejection_reason}>
                        Reason: {doc.rejection_reason.slice(0, 30)}{doc.rejection_reason.length > 30 ? "…" : ""}
                      </span>
                    )}
                  </div>
                )}
                {doc.verification_status === "approved" && (
                  <span className="text-gray-400 text-xs">
                    Verified{doc.verified_at ? ` ${new Date(doc.verified_at).toLocaleDateString()}` : ""}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {rejectingId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Reject Doctor</h3>
            <p className="text-sm text-gray-500 mb-4">
              Provide a reason for rejection. The doctor will see this when they try to sign in.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. PMDC number could not be verified"
              className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
              rows={3}
            />
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => { setRejectingId(null); setRejectReason(""); }}
                className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={actionLoading === rejectingId}
                onClick={() => handleReject(rejectingId)}
                className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {actionLoading === rejectingId ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}