// import { supabase } from "./supabase";

// /* ── Types aligned with Supabase schema ── */

// export interface Stats {
//   patientCount: number;
//   doctorCount: number;
//   pendingDoctorCount: number;
// }

// export interface Doctor {
//   id: string;
//   name: string;
//   email: string;
//   mobile_number: string;
//   speciality: string;
//   city: string;
//   area: string | null;
//   clinic_name: string | null;
//   gender: string;
//   pmdcnumber: string;
//   working_hours: Record<string, unknown>;
//   user_id: string | null;
//   verification_status: "pending" | "approved" | "rejected";
//   rejection_reason: string | null;
//   verified_at: string | null;
//   created_at: string;
//   updated_at: string;
// }

// export interface Patient {
//   id: string;
//   name: string;
//   email: string;
//   gender: string;
//   age: number | null;
//   city: string | null;
//   area: string | null;
//   phone_no: number | null;
//   created_at: string;
// }

// export interface Consultation {
//   consultation_id: string;
//   patient_id: string;
//   doctor_id: string;
//   consultation_type: "video" | "chat" | "in-person";
//   scheduled_date: string;
//   duration_minutes: number;
//   symptoms: string;
//   medical_notes: string | null;
//   status: "pending" | "confirmed" | "completed" | "cancelled";
//   amount: number;
//   payment_status: "pending" | "paid" | "refunded" | "cancelled";
//   diagnosis: string | null;
//   doctor_notes: string | null;
//   completed_at: string | null;
//   meeting_link: string | null;
//   is_urgent: boolean | null;
//   area: string | null;
//   created_at: string;
//   updated_at: string;
// }

// export interface PaymentTransaction {
//   id: string;
//   consultation_id: string;
//   patient_id: string;
//   doctor_id: string;
//   amount: number;
//   currency: string;
//   payment_method: string;
//   status: "pending" | "paid" | "failed" | "refunded";
//   admin_share: number;
//   doctor_share: number;
//   paid_at: string | null;
//   created_at: string;
// }

// export interface Payout {
//   id: string;
//   consultation_id: string;
//   payment_transaction_id: string | null;
//   doctor_id: string;
//   amount: number;
//   currency: string;
//   status: "pending" | "processing" | "paid" | "failed" | "cancelled";
//   triggered_by_admin: string;
//   triggered_at: string;
//   paid_at: string | null;
//   reference: string | null;
//   notes: string | null;
//   created_at: string;
//   updated_at: string;
// }

// export interface RevenueTotalsByCurrency {
//   currency: string;
//   grossRevenue: number;
//   adminRevenue: number;
//   doctorRevenue: number;
//   transactionCount: number;
// }

// export interface RevenueMonthlyPoint {
//   currency: string;
//   month: string;
//   grossRevenue: number;
//   adminRevenue: number;
//   doctorRevenue: number;
// }

// export interface RevenuePaymentMethodPoint {
//   currency: string;
//   method: string;
//   grossRevenue: number;
//   adminRevenue: number;
//   transactionCount: number;
// }

// export interface RevenueConsultationTypePoint {
//   currency: string;
//   consultationType: string;
//   grossRevenue: number;
//   adminRevenue: number;
//   transactionCount: number;
// }

// export interface RevenueTopDoctorPoint {
//   currency: string;
//   doctorId: string;
//   doctorName: string;
//   doctorEmail: string | null;
//   grossRevenue: number;
//   adminRevenue: number;
//   doctorRevenue: number;
//   transactionCount: number;
// }

// export interface RevenueAnalytics {
//   periodDays: number;
//   totalsByCurrency: RevenueTotalsByCurrency[];
//   monthlyTrend: RevenueMonthlyPoint[];
//   paymentMethodSplit: RevenuePaymentMethodPoint[];
//   consultationTypeSplit: RevenueConsultationTypePoint[];
//   topDoctors: RevenueTopDoctorPoint[];
//   paymentStatus: {
//     paidConsultationCount: number;
//     pendingConsultationCount: number;
//   };
// }

// export interface RevenueSummary {
//   periodDays: number;
//   totalsByCurrency: RevenueTotalsByCurrency[];
// }

// export interface EligiblePayoutConsultation {
//   consultationId: string;
//   doctorId: string;
//   doctorName: string;
//   doctorEmail: string | null;
//   consultationType: string;
//   completedAt: string;
//   amount: number;
//   currency: string;
// }

// export type ConsultationPayout = Payout;

// export interface TestPayoutModeStatus {
//   enabled: boolean;
// }

// export interface PayoutStatusResponse {
//   enabled: boolean;
//   payout: ConsultationPayout | null;
// }

// export interface TriggerPayoutResponse {
//   idempotent: boolean;
//   message: string;
//   payout: ConsultationPayout | null;
// }

// /* ── Helper ── */

// function sinceDate(days: number): string {
//   const d = new Date();
//   d.setDate(d.getDate() - days);
//   return d.toISOString();
// }

// /* ── API calls — all direct Supabase queries, no backend needed ── */

// export const fetchStats = async (): Promise<Stats> => {
//   const [
//     { count: patientCount, error: e1 },
//     { count: doctorCount, error: e2 },
//     { count: pendingDoctorCount, error: e3 },
//   ] = await Promise.all([
//     supabase.from("users").select("*", { count: "exact", head: true }),
//     supabase.from("doctors").select("*", { count: "exact", head: true }),
//     supabase
//       .from("doctors")
//       .select("*", { count: "exact", head: true })
//       .eq("verification_status", "pending"),
//   ]);

//   if (e1) throw new Error(e1.message);
//   if (e2) throw new Error(e2.message);
//   if (e3) throw new Error(e3.message);

//   return {
//     patientCount: patientCount ?? 0,
//     doctorCount: doctorCount ?? 0,
//     pendingDoctorCount: pendingDoctorCount ?? 0,
//   };
// };

// export const fetchDoctors = async (status?: string): Promise<Doctor[]> => {
//   let query = supabase.from("doctors").select("*").order("created_at", { ascending: false });

//   if (status) {
//     query = query.eq("verification_status", status);
//   }

//   const { data, error } = await query;
//   if (error) throw new Error(error.message);
//   return (data as Doctor[]) ?? [];
// };

// export const approveDoctor = async (id: string): Promise<{ message: string; doctor: Doctor }> => {
//   const { data, error } = await supabase
//     .from("doctors")
//     .update({
//       verification_status: "approved",
//       verified_at: new Date().toISOString(),
//       rejection_reason: null,
//     })
//     .eq("id", id)
//     .select()
//     .single();

//   if (error) throw new Error(error.message);
//   return { message: "Doctor approved successfully", doctor: data as Doctor };
// };

// export const rejectDoctor = async (id: string, reason: string): Promise<{ message: string; doctor: Doctor }> => {
//   const { data, error } = await supabase
//     .from("doctors")
//     .update({
//       verification_status: "rejected",
//       rejection_reason: reason,
//       verified_at: null,
//     })
//     .eq("id", id)
//     .select()
//     .single();

//   if (error) throw new Error(error.message);
//   return { message: "Doctor rejected successfully", doctor: data as Doctor };
// };

// export const fetchPatients = async (): Promise<Patient[]> => {
//   const { data, error } = await supabase
//     .from("users")
//     .select("*")
//     .order("created_at", { ascending: false });

//   if (error) throw new Error(error.message);
//   return (data as Patient[]) ?? [];
// };

// export const fetchRevenueSummary = async (days = 30): Promise<RevenueSummary> => {
//   const since = sinceDate(days);

//   const { data, error } = await supabase
//     .from("payment_transactions")
//     .select("currency, amount, admin_share, doctor_share")
//     .eq("status", "paid")
//     .gte("paid_at", since);

//   if (error) throw new Error(error.message);

//   // Group by currency client-side
//   const map = new Map<string, RevenueTotalsByCurrency>();
//   for (const row of data ?? []) {
//     const cur = row.currency as string;
//     if (!map.has(cur)) {
//       map.set(cur, { currency: cur, grossRevenue: 0, adminRevenue: 0, doctorRevenue: 0, transactionCount: 0 });
//     }
//     const entry = map.get(cur)!;
//     entry.grossRevenue += Number(row.amount);
//     entry.adminRevenue += Number(row.admin_share);
//     entry.doctorRevenue += Number(row.doctor_share);
//     entry.transactionCount += 1;
//   }

//   return {
//     periodDays: days,
//     totalsByCurrency: Array.from(map.values()),
//   };
// };

// export const fetchRevenueAnalytics = async (days = 30): Promise<RevenueAnalytics> => {
//   const since = sinceDate(days);

//   const { data: txns, error } = await supabase
//     .from("payment_transactions")
//     .select("currency, amount, admin_share, doctor_share, payment_method, paid_at, doctor_id, consultation_id")
//     .eq("status", "paid")
//     .gte("paid_at", since);

//   if (error) throw new Error(error.message);

//   const rows = txns ?? [];

//   // Totals by currency
//   const currencyMap = new Map<string, RevenueTotalsByCurrency>();
//   for (const r of rows) {
//     const cur = r.currency as string;
//     if (!currencyMap.has(cur)) {
//       currencyMap.set(cur, { currency: cur, grossRevenue: 0, adminRevenue: 0, doctorRevenue: 0, transactionCount: 0 });
//     }
//     const e = currencyMap.get(cur)!;
//     e.grossRevenue += Number(r.amount);
//     e.adminRevenue += Number(r.admin_share);
//     e.doctorRevenue += Number(r.doctor_share);
//     e.transactionCount += 1;
//   }

//   // Monthly trend
//   const monthMap = new Map<string, RevenueMonthlyPoint>();
//   for (const r of rows) {
//     if (!r.paid_at) continue;
//     const month = (r.paid_at as string).slice(0, 7); // YYYY-MM
//     const key = `${r.currency}-${month}`;
//     if (!monthMap.has(key)) {
//       monthMap.set(key, { currency: r.currency, month, grossRevenue: 0, adminRevenue: 0, doctorRevenue: 0 });
//     }
//     const e = monthMap.get(key)!;
//     e.grossRevenue += Number(r.amount);
//     e.adminRevenue += Number(r.admin_share);
//     e.doctorRevenue += Number(r.doctor_share);
//   }

//   // Payment method split
//   const methodMap = new Map<string, RevenuePaymentMethodPoint>();
//   for (const r of rows) {
//     const key = `${r.currency}-${r.payment_method}`;
//     if (!methodMap.has(key)) {
//       methodMap.set(key, { currency: r.currency, method: r.payment_method, grossRevenue: 0, adminRevenue: 0, transactionCount: 0 });
//     }
//     const e = methodMap.get(key)!;
//     e.grossRevenue += Number(r.amount);
//     e.adminRevenue += Number(r.admin_share);
//     e.transactionCount += 1;
//   }

//   // Payment status counts
//   const { count: paidCount } = await supabase
//     .from("consultations")
//     .select("*", { count: "exact", head: true })
//     .eq("payment_status", "paid");

//   const { count: pendingCount } = await supabase
//     .from("consultations")
//     .select("*", { count: "exact", head: true })
//     .eq("payment_status", "pending");

//   return {
//     periodDays: days,
//     totalsByCurrency: Array.from(currencyMap.values()),
//     monthlyTrend: Array.from(monthMap.values()),
//     paymentMethodSplit: Array.from(methodMap.values()),
//     consultationTypeSplit: [], // extend if needed
//     topDoctors: [],            // extend if needed
//     paymentStatus: {
//       paidConsultationCount: paidCount ?? 0,
//       pendingConsultationCount: pendingCount ?? 0,
//     },
//   };
// };

// export const fetchEligiblePayoutConsultations = async (limit = 25): Promise<EligiblePayoutConsultation[]> => {
//   const { data, error } = await supabase
//     .from("v_eligible_payout_consultations")
//     .select("*")
//     .limit(limit);

//   if (error) throw new Error(error.message);

//   return (data ?? []).map((r: Record<string, unknown>) => ({
//     consultationId: r.consultation_id as string,
//     doctorId: r.doctor_id as string,
//     doctorName: r.doctor_name as string,
//     doctorEmail: (r.doctor_email as string) ?? null,
//     consultationType: r.consultation_type as string,
//     completedAt: r.completed_at as string,
//     amount: Number(r.payout_amount),
//     currency: r.currency as string,
//   }));
// };

// export const fetchTestPayoutModeStatus = async (): Promise<TestPayoutModeStatus> => {
//   // No backend test-mode concept with pure Supabase — always return false
//   return { enabled: false };
// };

// export const fetchConsultationPayoutStatus = async (consultationId: string): Promise<PayoutStatusResponse> => {
//   const { data, error } = await supabase
//     .from("payouts")
//     .select("*")
//     .eq("consultation_id", consultationId)
//     .maybeSingle();

//   if (error) throw new Error(error.message);
//   return { enabled: false, payout: (data as ConsultationPayout) ?? null };
// };

// export const triggerConsultationPayout = async (
//   consultationId: string,
//   notes?: string
// ): Promise<TriggerPayoutResponse> => {
//   // Check if payout already exists (idempotency)
//   const { data: existing } = await supabase
//     .from("payouts")
//     .select("*")
//     .eq("consultation_id", consultationId)
//     .maybeSingle();

//   if (existing) {
//     return { idempotent: true, message: "Payout already exists for this consultation", payout: existing as ConsultationPayout };
//   }

//   // Get the eligible consultation details
//   const { data: eligible, error: eligibleError } = await supabase
//     .from("v_eligible_payout_consultations")
//     .select("*")
//     .eq("consultation_id", consultationId)
//     .single();

//   if (eligibleError || !eligible) throw new Error("Consultation not eligible for payout");

//   // Get current admin user id
//   const { data: { user } } = await supabase.auth.getUser();
//   if (!user) throw new Error("Not authenticated");

//   const { data: payout, error: insertError } = await supabase
//     .from("payouts")
//     .insert({
//       consultation_id: consultationId,
//       doctor_id: eligible.doctor_id,
//       amount: eligible.payout_amount,
//       currency: eligible.currency,
//       status: "pending",
//       triggered_by_admin: user.id,
//       notes: notes ?? null,
//     })
//     .select()
//     .single();

//   if (insertError) throw new Error(insertError.message);
//   return { idempotent: false, message: "Payout triggered successfully", payout: payout as ConsultationPayout };
// };

import { supabase } from "./supabase";

/* ── Types aligned with Supabase schema ── */

export interface Stats {
  patientCount: number;
  doctorCount: number;
  pendingDoctorCount: number;
}

export interface Doctor {
  id: string;
  name: string;
  email: string;
  mobile_number: string;
  speciality: string;
  city: string;
  area: string | null;
  clinic_name: string | null;
  gender: string;
  pmdcnumber: string;
  working_hours: Record<string, unknown>;
  user_id: string | null;
  verification_status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  name: string;
  email: string;
  gender: string;
  age: number | null;
  city: string | null;
  area: string | null;
  phone_no: number | null;
  created_at: string;
}

export interface Consultation {
  consultation_id: string;
  patient_id: string;
  doctor_id: string;
  consultation_type: "video" | "chat" | "in-person";
  scheduled_date: string;
  duration_minutes: number;
  symptoms: string;
  medical_notes: string | null;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  amount: number;
  payment_status: "pending" | "paid" | "refunded" | "cancelled";
  diagnosis: string | null;
  doctor_notes: string | null;
  completed_at: string | null;
  meeting_link: string | null;
  is_urgent: boolean | null;
  area: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentTransaction {
  id: string;
  consultation_id: string;
  patient_id: string;
  doctor_id: string;
  amount: number;
  currency: string;
  payment_method: string;
  status: "pending" | "paid" | "failed" | "refunded";
  admin_share: number;
  doctor_share: number;
  paid_at: string | null;
  created_at: string;
}

export interface Payout {
  id: string;
  consultation_id: string;
  payment_transaction_id: string | null;
  doctor_id: string;
  amount: number;
  currency: string;
  status: "pending" | "processing" | "paid" | "failed" | "cancelled";
  triggered_by_admin: string;
  triggered_at: string;
  paid_at: string | null;
  reference: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface RevenueTotalsByCurrency {
  currency: string;
  grossRevenue: number;
  adminRevenue: number;
  doctorRevenue: number;
  transactionCount: number;
}

export interface RevenueMonthlyPoint {
  currency: string;
  month: string;
  grossRevenue: number;
  adminRevenue: number;
  doctorRevenue: number;
}

export interface RevenuePaymentMethodPoint {
  currency: string;
  method: string;
  grossRevenue: number;
  adminRevenue: number;
  transactionCount: number;
}

export interface RevenueConsultationTypePoint {
  currency: string;
  consultationType: string;
  grossRevenue: number;
  adminRevenue: number;
  transactionCount: number;
}

export interface RevenueTopDoctorPoint {
  currency: string;
  doctorId: string;
  doctorName: string;
  doctorEmail: string | null;
  grossRevenue: number;
  adminRevenue: number;
  doctorRevenue: number;
  transactionCount: number;
}

export interface RevenueAnalytics {
  periodDays: number;
  totalsByCurrency: RevenueTotalsByCurrency[];
  monthlyTrend: RevenueMonthlyPoint[];
  paymentMethodSplit: RevenuePaymentMethodPoint[];
  consultationTypeSplit: RevenueConsultationTypePoint[];
  topDoctors: RevenueTopDoctorPoint[];
  paymentStatus: {
    paidConsultationCount: number;
    pendingConsultationCount: number;
  };
}

export interface RevenueSummary {
  periodDays: number;
  totalsByCurrency: RevenueTotalsByCurrency[];
}

export interface EligiblePayoutConsultation {
  consultationId: string;
  doctorId: string;
  doctorName: string;
  doctorEmail: string | null;
  consultationType: string;
  completedAt: string;
  amount: number;
  currency: string;
}

export type ConsultationPayout = Payout;

export interface TestPayoutModeStatus {
  enabled: boolean;
}

export interface PayoutStatusResponse {
  enabled: boolean;
  payout: ConsultationPayout | null;
}

export interface TriggerPayoutResponse {
  idempotent: boolean;
  message: string;
  payout: ConsultationPayout | null;
}

/* ── Helper ── */

function sinceDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

/* ── API calls ── */

export const fetchStats = async (): Promise<Stats> => {
  const [
    { count: patientCount, error: e1 },
    { count: doctorCount, error: e2 },
    { count: pendingDoctorCount, error: e3 },
  ] = await Promise.all([
    supabase.from("users").select("*", { count: "exact", head: true }),
    supabase.from("doctors").select("*", { count: "exact", head: true }),
    supabase
      .from("doctors")
      .select("*", { count: "exact", head: true })
      .eq("verification_status", "pending"),
  ]);

  if (e1) throw new Error(e1.message);
  if (e2) throw new Error(e2.message);
  if (e3) throw new Error(e3.message);

  return {
    patientCount: patientCount ?? 0,
    doctorCount: doctorCount ?? 0,
    pendingDoctorCount: pendingDoctorCount ?? 0,
  };
};

export const fetchDoctors = async (status?: string): Promise<Doctor[]> => {
  let query = supabase.from("doctors").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("verification_status", status);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as Doctor[]) ?? [];
};

export const approveDoctor = async (id: string): Promise<{ message: string; doctor: Doctor }> => {
  const { data, error } = await supabase
    .from("doctors")
    .update({
      verification_status: "approved",
      verified_at: new Date().toISOString(),
      rejection_reason: null,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return { message: "Doctor approved successfully", doctor: data as Doctor };
};

export const rejectDoctor = async (id: string, reason: string): Promise<{ message: string; doctor: Doctor }> => {
  const { data, error } = await supabase
    .from("doctors")
    .update({
      verification_status: "rejected",
      rejection_reason: reason,
      verified_at: null,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return { message: "Doctor rejected successfully", doctor: data as Doctor };
};

export const fetchPatients = async (): Promise<Patient[]> => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as Patient[]) ?? [];
};

export const fetchRevenueSummary = async (days = 30): Promise<RevenueSummary> => {
  const since = sinceDate(days);
  const { data, error } = await supabase
    .from("payment_transactions")
    .select("currency, amount, admin_share, doctor_share")
    .eq("status", "paid")
    .gte("paid_at", since);

  if (error) throw new Error(error.message);

  const map = new Map<string, RevenueTotalsByCurrency>();
  for (const row of data ?? []) {
    const cur = row.currency as string;
    if (!map.has(cur)) {
      map.set(cur, { currency: cur, grossRevenue: 0, adminRevenue: 0, doctorRevenue: 0, transactionCount: 0 });
    }
    const entry = map.get(cur)!;
    entry.grossRevenue += Number(row.amount);
    entry.adminRevenue += Number(row.admin_share);
    entry.doctorRevenue += Number(row.doctor_share);
    entry.transactionCount += 1;
  }

  return { periodDays: days, totalsByCurrency: Array.from(map.values()) };
};

export const fetchRevenueAnalytics = async (days = 30): Promise<RevenueAnalytics> => {
  const since = sinceDate(days);

  // Single query: payment_transactions joined with consultations (for type) and doctors (for name/email)
  const { data: txns, error: txnError } = await supabase
    .from("payment_transactions")
    .select(`
      id,
      currency,
      amount,
      admin_share,
      doctor_share,
      payment_method,
      paid_at,
      doctor_id,
      consultation_id,
      consultations (
        consultation_type
      ),
      doctors (
        name,
        email
      )
    `)
    .eq("status", "paid")
    .gte("paid_at", since);

  if (txnError) throw new Error(txnError.message);

  type TxnRow = {
    id: string;
    currency: string;
    amount: number | string;
    admin_share: number | string;
    doctor_share: number | string;
    payment_method: string;
    paid_at: string | null;
    doctor_id: string;
    consultation_id: string;
    consultations: { consultation_type: string } | null;
    doctors: { name: string; email: string | null } | null;
  };

  const rows = (txns ?? []) as TxnRow[];

  // ── Totals by currency ──
  const currencyMap = new Map<string, RevenueTotalsByCurrency>();
  for (const r of rows) {
    const cur = r.currency;
    if (!currencyMap.has(cur)) {
      currencyMap.set(cur, { currency: cur, grossRevenue: 0, adminRevenue: 0, doctorRevenue: 0, transactionCount: 0 });
    }
    const e = currencyMap.get(cur)!;
    e.grossRevenue += Number(r.amount);
    e.adminRevenue += Number(r.admin_share);
    e.doctorRevenue += Number(r.doctor_share);
    e.transactionCount += 1;
  }

  // ── Monthly trend (sorted ascending) ──
  const monthMap = new Map<string, RevenueMonthlyPoint>();
  for (const r of rows) {
    if (!r.paid_at) continue;
    const month = r.paid_at.slice(0, 7); // YYYY-MM
    const key = `${r.currency}-${month}`;
    if (!monthMap.has(key)) {
      monthMap.set(key, { currency: r.currency, month, grossRevenue: 0, adminRevenue: 0, doctorRevenue: 0 });
    }
    const e = monthMap.get(key)!;
    e.grossRevenue += Number(r.amount);
    e.adminRevenue += Number(r.admin_share);
    e.doctorRevenue += Number(r.doctor_share);
  }
  const monthlyTrend = Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month));

  // ── Payment method split ──
  const methodMap = new Map<string, RevenuePaymentMethodPoint>();
  for (const r of rows) {
    const method = r.payment_method ?? "unknown";
    const key = `${r.currency}-${method}`;
    if (!methodMap.has(key)) {
      methodMap.set(key, { currency: r.currency, method, grossRevenue: 0, adminRevenue: 0, transactionCount: 0 });
    }
    const e = methodMap.get(key)!;
    e.grossRevenue += Number(r.amount);
    e.adminRevenue += Number(r.admin_share);
    e.transactionCount += 1;
  }

  // ── Consultation type split (from joined consultations.consultation_type) ──
  const typeMap = new Map<string, RevenueConsultationTypePoint>();
  for (const r of rows) {
    const consultationType = r.consultations?.consultation_type ?? "unknown";
    const key = `${r.currency}-${consultationType}`;
    if (!typeMap.has(key)) {
      typeMap.set(key, { currency: r.currency, consultationType, grossRevenue: 0, adminRevenue: 0, transactionCount: 0 });
    }
    const e = typeMap.get(key)!;
    e.grossRevenue += Number(r.amount);
    e.adminRevenue += Number(r.admin_share);
    e.transactionCount += 1;
  }

  // ── Top doctors by gross revenue (from joined doctors.name/email) ──
  const doctorMap = new Map<string, RevenueTopDoctorPoint>();
  for (const r of rows) {
    const doctorName = r.doctors?.name ?? "Unknown Doctor";
    const doctorEmail = r.doctors?.email ?? null;
    const key = `${r.currency}-${r.doctor_id}`;
    if (!doctorMap.has(key)) {
      doctorMap.set(key, {
        currency: r.currency,
        doctorId: r.doctor_id,
        doctorName,
        doctorEmail,
        grossRevenue: 0,
        adminRevenue: 0,
        doctorRevenue: 0,
        transactionCount: 0,
      });
    }
    const e = doctorMap.get(key)!;
    e.grossRevenue += Number(r.amount);
    e.adminRevenue += Number(r.admin_share);
    e.doctorRevenue += Number(r.doctor_share);
    e.transactionCount += 1;
  }
  const topDoctors = Array.from(doctorMap.values()).sort((a, b) => b.grossRevenue - a.grossRevenue);

  // ── Consultation payment status counts ──
  const [{ count: paidCount }, { count: pendingCount }] = await Promise.all([
    supabase.from("consultations").select("*", { count: "exact", head: true }).eq("payment_status", "paid"),
    supabase.from("consultations").select("*", { count: "exact", head: true }).eq("payment_status", "pending"),
  ]);

  return {
    periodDays: days,
    totalsByCurrency: Array.from(currencyMap.values()),
    monthlyTrend,
    paymentMethodSplit: Array.from(methodMap.values()),
    consultationTypeSplit: Array.from(typeMap.values()),
    topDoctors,
    paymentStatus: {
      paidConsultationCount: paidCount ?? 0,
      pendingConsultationCount: pendingCount ?? 0,
    },
  };
};

export const fetchEligiblePayoutConsultations = async (limit = 25): Promise<EligiblePayoutConsultation[]> => {
  const { data, error } = await supabase
    .from("v_eligible_payout_consultations")
    .select("*")
    .limit(limit);

  if (error) throw new Error(error.message);

  return (data ?? []).map((r: Record<string, unknown>) => ({
    consultationId: r.consultation_id as string,
    doctorId: r.doctor_id as string,
    doctorName: r.doctor_name as string,
    doctorEmail: (r.doctor_email as string) ?? null,
    consultationType: r.consultation_type as string,
    completedAt: r.completed_at as string,
    amount: Number(r.payout_amount),
    currency: r.currency as string,
  }));
};

/**
 * "Test payout mode" — in this pure-Supabase admin panel there is no
 * backend feature-flag, so we enable the payout panel whenever:
 *   1. The admin is authenticated, AND
 *   2. There is at least one consultation eligible for payout.
 */
export const fetchTestPayoutModeStatus = async (): Promise<TestPayoutModeStatus> => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { enabled: false };

  const { count, error } = await supabase
    .from("v_eligible_payout_consultations")
    .select("*", { count: "exact", head: true });

  if (error) return { enabled: false };
  return { enabled: (count ?? 0) > 0 };
};

export const fetchConsultationPayoutStatus = async (consultationId: string): Promise<PayoutStatusResponse> => {
  const { data: { user } } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("payouts")
    .select("*")
    .eq("consultation_id", consultationId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return { enabled: !!user, payout: (data as ConsultationPayout) ?? null };
};

export const triggerConsultationPayout = async (
  consultationId: string,
  notes?: string
): Promise<TriggerPayoutResponse> => {
  // Idempotency check — return existing payout if already triggered
  const { data: existing } = await supabase
    .from("payouts")
    .select("*")
    .eq("consultation_id", consultationId)
    .maybeSingle();

  if (existing) {
    return {
      idempotent: true,
      message: "Payout already exists for this consultation",
      payout: existing as ConsultationPayout,
    };
  }

  // Get eligible consultation details from the view
  const { data: eligible, error: eligibleError } = await supabase
    .from("v_eligible_payout_consultations")
    .select("*")
    .eq("consultation_id", consultationId)
    .single();

  if (eligibleError || !eligible) throw new Error("Consultation not eligible for payout");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: payout, error: insertError } = await supabase
    .from("payouts")
    .insert({
      consultation_id: consultationId,
      doctor_id: eligible.doctor_id,
      amount: eligible.payout_amount,
      currency: eligible.currency,
      status: "pending",
      triggered_by_admin: user.id,
      notes: notes ?? null,
    })
    .select()
    .single();

  if (insertError) throw new Error(insertError.message);
  return { idempotent: false, message: "Payout triggered successfully", payout: payout as ConsultationPayout };
};