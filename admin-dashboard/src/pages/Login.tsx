// import { useState } from "react";
// import { useAuth } from "../context/AuthContext";
// import { Navigate } from "react-router-dom";

// export default function Login() {
//   const { signIn, session, isAdmin, adminCheckError, loading } = useAuth();
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [error, setError] = useState("");
//   const [submitting, setSubmitting] = useState(false);

//   if (loading) {
//     return (
//       <div className="flex items-center justify-center h-screen bg-gray-50">
//         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" />
//       </div>
//     );
//   }

//  if (!loading && session && isAdmin) {
//   return <Navigate to="/" replace />;
// }
//   async function handleSubmit(e: React.FormEvent) {
//     e.preventDefault();
//     setError("");
//     setSubmitting(true);
//     try {
//       await signIn(email, password);
//       // Auth state change will trigger re-render → redirect above
//     } catch (err: unknown) {
//       if (err instanceof Error) {
//         setError(err.message);
//       } else {
//         setError("Login failed");
//       }
//     } finally {
//       setSubmitting(false);
//     }
//   }

//   return (
//     <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
//       <div className="w-full max-w-sm">
//         <div className="bg-white rounded-2xl shadow-lg p-8">
//           <div className="text-center mb-8">
//             <h1 className="text-2xl font-bold text-gray-900">AllerGuard</h1>
//             <p className="text-sm text-gray-500 mt-1">Admin Dashboard</p>
//           </div>

//           <form onSubmit={handleSubmit} className="space-y-5">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">
//                 Email
//               </label>
//               <input
//                 type="email"
//                 required
//                 value={email}
//                 onChange={(e) => setEmail(e.target.value)}
//                 className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
//                 placeholder="admin@allerguard.com"
//               />
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">
//                 Password
//               </label>
//               <input
//                 type="password"
//                 required
//                 value={password}
//                 onChange={(e) => setPassword(e.target.value)}
//                 className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
//                 placeholder="••••••••"
//               />
//             </div>

//             {error && (
//               <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg">
//                 {error}
//               </div>
//             )}

//             <button
//               type="submit"
//               disabled={submitting}
//               className="w-full py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
//             >
//               {submitting ? "Signing in..." : "Sign In"}
//             </button>
//           </form>

//           {session && !isAdmin && !loading && (
//             <div
//               className={`mt-4 text-sm p-3 rounded-lg ${
//                 adminCheckError
//                   ? "bg-red-50 text-red-700"
//                   : "bg-yellow-50 text-yellow-800"
//               }`}
//             >
//               {adminCheckError
//                 ? "Could not verify admin access right now (database/service unavailable). Please try again shortly."
//                 : "You are signed in but do not have admin privileges."}
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   );
// }


import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { Navigate } from "react-router-dom";

export default function Login() {
  const { signIn, session, isAdmin, adminCheckError, loading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // 🔥 DEBUG: check user identity vs DB admin check
  useEffect(() => {
    if (session?.user) {
      console.log("🔐 LOGGED IN USER ID:", session.user.id);
      console.log("📧 LOGGED IN EMAIL:", session.user.email);
    }
  }, [session]);

  // Loading screen
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" />
      </div>
    );
  }

  // Safe redirect
  if (!loading && session && isAdmin) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await signIn(email, password);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Login failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-2xl shadow-lg p-8">

          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-gray-900">AllerGuard</h1>
            <p className="text-sm text-gray-500 mt-1">Admin Dashboard</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="admin@allerguard.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || loading}
              className="w-full py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {/* Admin status message */}
          {session && !isAdmin && !loading && (
            <div
              className={`mt-4 text-sm p-3 rounded-lg ${
                adminCheckError
                  ? "bg-red-50 text-red-700"
                  : "bg-yellow-50 text-yellow-800"
              }`}
            >
              {adminCheckError
                ? "Could not verify admin access right now."
                : "Access denied: You are not an admin user."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}