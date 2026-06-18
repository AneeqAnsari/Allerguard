// import { useEffect, useState } from "react";
// import { fetchPatients, type Patient } from "../lib/api";

// export default function Patients() {
//   const [patients, setPatients] = useState<Patient[]>([]);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     fetchPatients()
//       .then(setPatients)
//       .catch((err) => console.error("Failed to load patients:", err))
//       .finally(() => setLoading(false));
//   }, []);

//   if (loading) {
//     return (
//       <div className="flex items-center justify-center h-40">
//         <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
//       </div>
//     );
//   }

//   return (
//     <div>
//       <div className="mb-6">
//         <h2 className="text-2xl font-bold text-gray-900">Patients</h2>
//         <p className="text-sm text-gray-500 mt-1">
//           All registered patients on the platform
//         </p>
//       </div>

//       {patients.length === 0 ? (
//         <div className="text-center py-12 text-gray-500">
//           No patients found.
//         </div>
//       ) : (
//         <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
//           <div className="overflow-x-auto">
//             <table className="min-w-full divide-y divide-gray-200">
//               <thead className="bg-gray-50">
//                 <tr>
//                   {["Name", "Email", "Gender", "Age", "Joined"].map((h) => (
//                     <th
//                       key={h}
//                       className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
//                     >
//                       {h}
//                     </th>
//                   ))}
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {patients.map((p) => (
//                   <tr key={p.id} className="hover:bg-gray-50">
//                     <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">
//                       {p.name}
//                     </td>
//                     <td className="px-4 py-3 text-sm text-gray-600">
//                       {p.email}
//                     </td>
//                     <td className="px-4 py-3 text-sm text-gray-600">
//                       {p.gender}
//                     </td>
//                     <td className="px-4 py-3 text-sm text-gray-600">
//                       {p.age}
//                     </td>
//                     <td className="px-4 py-3 text-sm text-gray-600">
//                       {new Date(p.created_at).toLocaleDateString()}
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
import { useEffect, useState } from "react";
import { fetchPatients, type Patient } from "../lib/api";

export default function Patients() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchPatients()
      .then(setPatients)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load patients"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.email.toLowerCase().includes(search.toLowerCase()) ||
      (p.city ?? "").toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p className="text-red-700 font-medium">Failed to load patients</p>
        <p className="text-red-500 text-sm mt-1">{error}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Patients</h2>
          <p className="text-sm text-gray-500 mt-1">
            All registered patients on the platform ({patients.length} total)
          </p>
        </div>
        <input
          type="text"
          placeholder="Search by name, email or city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent w-72"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          {search ? "No patients match your search." : "No patients found."}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  {["Name", "Email", "Gender", "Age", "City", "Area", "Phone", "Joined"].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap">
                      {p.name}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{p.email}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 capitalize">{p.gender}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{p.age ?? "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{p.city ?? "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{p.area ?? "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {p.phone_no ? String(p.phone_no) : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">
                      {new Date(p.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}