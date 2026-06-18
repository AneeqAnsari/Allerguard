import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

interface AuthState {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  adminCheckError: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  /* Check if the signed-in user exists in the admins table */
  async function verifyAdmin(userId: string): Promise<boolean> {
    try {
      console.log("[AuthContext] verifyAdmin called for:", userId);
      const { data, error } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) {
        console.error("[AuthContext] Admin check failed:", error.message);
        setAdminCheckError(error.message || "Failed to verify admin access");
        return false;
      }
      setAdminCheckError(null);
      console.log("[AuthContext] Admin check result:", !!data);
      return !!data;
    } catch (err) {
      console.error("[AuthContext] Admin check exception:", err);
      setAdminCheckError(err instanceof Error ? err.message : "Failed to verify admin access");
      return false;
    }
  }

  // useEffect(() => {
  //   let mounted = true;
  //   let adminVerified = false; // Prevents duplicate verifyAdmin calls from race condition

  //   // Safety timeout — never stay loading more than 5 seconds
  //   const timeout = setTimeout(() => {
  //     if (mounted && loading) {
  //       console.warn("[AuthContext] Safety timeout — forcing loading=false");
  //       setLoading(false);
  //     }
  //   }, 5000);

  //   // Use ONLY onAuthStateChange (not getSession) to avoid race condition.
  //   // INITIAL_SESSION fires immediately and gives us the session.
  //   const {
  //     data: { subscription },
  //   } = supabase.auth.onAuthStateChange(async (_event, s) => {
  //     console.log("[AuthContext] onAuthStateChange:", _event, s?.user?.email);
  //     if (!mounted) return;

  //     setSession(s);
  //     setUser(s?.user ?? null);

  //     if (_event === "SIGNED_OUT") {
  //       setIsAdmin(false);
  //       setAdminCheckError(null);
  //       adminVerified = false;
  //     } else if (_event === "SIGNED_IN" || _event === "INITIAL_SESSION") {
  //       // Full admin verification for sign-in and initial load
  //       if (s?.user) {
  //         const {
  //           data: { user: currentUser },
  //           error: userError,
  //         } = await supabase.auth.getUser();

  //         if (userError || !currentUser) {
  //           console.warn("[AuthContext] Invalid restored session. Clearing auth state.", userError?.message);
  //           await supabase.auth.signOut();
  //           if (mounted) {
  //             setIsAdmin(false);
  //           }
  //           return;
  //         }

  //         const admin = await verifyAdmin(s.user.id);
  //         console.log("[AuthContext]", _event, "isAdmin =", admin);
  //         if (mounted) {
  //           setIsAdmin(admin);
  //           adminVerified = true;
  //         }
  //       } else {
  //         setIsAdmin(false);
  //       }
  //     } else if (_event === "TOKEN_REFRESHED") {
  //       // Token refreshed — keep existing admin status, don't re-verify
  //       // This prevents transient failures from kicking user out
  //       console.log("[AuthContext] TOKEN_REFRESHED — keeping isAdmin:", adminVerified);
  //     }

  //     // Always clear loading after first event
  //     if (mounted) {
  //       setLoading(false);
  //       clearTimeout(timeout);
  //     }
  //   });

  //   return () => {
  //     mounted = false;
  //     clearTimeout(timeout);
  //     subscription.unsubscribe();
  //   };
  // }, []);


  useEffect(() => {
  let mounted = true;

  const handleAuth = async (s: Session | null) => {
    if (!mounted) return;

    setSession(s);
    setUser(s?.user ?? null);

    if (!s?.user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    // 🔥 FORCE WAIT FOR ADMIN CHECK BEFORE UI
    const { data, error } = await supabase
      .from("admins")
      .select("*")
      .eq("user_id", s.user.id);

    console.log("[ADMIN CHECK]", data, error);

    const adminStatus = data && data.length > 0;

    setIsAdmin(adminStatus);
    setLoading(false);
  };

  // initial session
  supabase.auth.getSession().then(({ data }) => {
    handleAuth(data.session);
  });

  // auth changes
  const { data: { subscription } } =
    supabase.auth.onAuthStateChange((_event, session) => {
      handleAuth(session);
    });

  return () => {
    mounted = false;
    subscription.unsubscribe();
  };
}, []);
  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setIsAdmin(false);
    setAdminCheckError(null);
  }

  return (
    <AuthContext.Provider
      value={{ session, user, isAdmin, adminCheckError, loading, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
