

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Modal,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "../../supabase";
import { colors, fonts } from "@/constants/colors";
import BookConsultationModal from "../../components/bookconsultation";
import PaymentModal from "@/components/PaymentModal";
import BookUrgentConsultationModal from "@/components/BookUrgentConsultationModal";
import ConsultationChat from "../../components/ConsultationChat";
import ConsultationMeeting from "../../components/ConsultationMeeting";
import Header from "@/components/Header";

interface Doctor {
  id: string;
  name: string;
  city: string;
  speciality: string;
  pmdcnumber: string;
  gender: string;
}

interface ConsultationDetail {
  consultation_id: string;
  doctor_id?: string | number | null;
  scheduled_date: string;
  consultation_type: string;
  duration_minutes: number;
  symptoms: string;
  status: string;
  is_urgent?: boolean | null;
  amount: number;
  payment_status: string;
  diagnosis: string | null;
  doctor_notes: string | null;
  completed_at: string | null;
  doctor_name: string;
  doctor_speciality: string;
  doctor_city: string;
  doctor_clinic_name?: string | null;
  doctor_area?: string | null;
  clinic_name?: string | null;
  area?: string | null;
  patient_name: string;
  patient_email: string;
}

const consultationType = (type: string) => {
  const t = (type || "").toLowerCase();
  const mode = t.includes("video") ? "video"
    : t.includes("chat") || t.includes("online") ? "chat"
    : t.includes("person") || t.includes("clinic") || t.includes("visit") ? "in_person"
    : "unknown";
  return { mode, isVideo: mode === "video", isChat: mode === "chat", isInPerson: mode === "in_person" };
};

const STATUS_PRIORITY: Record<string, number> = { completed: 5, confirmed: 4, pending: 3, urgent_pending: 3, cancelled: 2 };
const PAYMENT_PRIORITY: Record<string, number> = { paid: 3, pending: 2, failed: 1 };

const isUrgentConsultation = (c: ConsultationDetail) =>
  Boolean(c.is_urgent) || String(c.status || "").toLowerCase() === "urgent_pending";

const getGroupKey = (c: ConsultationDetail) => {
  const date = new Date(c.scheduled_date);
  const nd = Number.isNaN(date.getTime())
    ? c.scheduled_date || ""
    : new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), 0, 0).toISOString();
  return [c.patient_email || "", nd, c.consultation_type || "", String(c.duration_minutes || ""), String(c.amount || "")].join("|");
};

const pickPreferred = (current: ConsultationDetail, candidate: ConsultationDetail) => {
  const cs = STATUS_PRIORITY[(current.status || "").toLowerCase()] || 0;
  const ds = STATUS_PRIORITY[(candidate.status || "").toLowerCase()] || 0;
  if (ds > cs) return candidate;
  if (ds < cs) return current;
  const cp = PAYMENT_PRIORITY[(current.payment_status || "").toLowerCase()] || 0;
  const dp = PAYMENT_PRIORITY[(candidate.payment_status || "").toLowerCase()] || 0;
  if (dp > cp) return candidate;
  if (dp < cp) return current;
  if (candidate.is_urgent && !current.is_urgent) return candidate;
  if (!candidate.is_urgent && current.is_urgent) return current;
  return new Date(candidate.scheduled_date).getTime() >= new Date(current.scheduled_date).getTime() ? candidate : current;
};

const dedupeConsultations = (items: ConsultationDetail[]) => {
  const grouped = new Map<string, ConsultationDetail>();
  items.forEach((c) => {
    const key = getGroupKey(c);
    const existing = grouped.get(key);
    grouped.set(key, existing ? pickPreferred(existing, c) : c);
  });
  return Array.from(grouped.values()).sort(
    (a, b) => new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime()
  );
};

type AppointmentTabType = "upcoming" | "completed" | "cancelled";

// ─────────────────────────────────────────────────────────────────────────────
const Consultations = () => {
    const params = useLocalSearchParams<{ openTab?: string }>(); 
  const [activeTab, setActiveTab] = useState<"doctors" | "appointments" | "urgent">("doctors");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [consultations, setConsultations] = useState<ConsultationDetail[]>([]);
  const [filteredConsultations, setFilteredConsultations] = useState<ConsultationDetail[]>([]);
  const [appointmentFilter, setAppointmentFilter] = useState<AppointmentTabType>("upcoming");
  const [urgentFilter, setUrgentFilter] = useState<AppointmentTabType>("upcoming");
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [urgentModal, seturgentModal] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);

  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedConsultation, setSelectedConsultation] = useState<ConsultationDetail | null>(null);

  // Realtime refs
  const consultationsRealtimeRef = useRef<any>(null);
  const urgentAcceptanceRef = useRef<any>(null);
  const acceptanceNotifiedIdsRef = useRef<Set<string>>(new Set());

  const [chatVisible, setChatVisible] = useState(false);
  const [meetingVisible, setMeetingVisible] = useState(false);
  const [activeChatConsultation, setActiveChatConsultation] = useState<ConsultationDetail | null>(null);

  // Acceptance modal (shown when user is on this tab when doctor accepts)
  const [acceptanceModalVisible, setAcceptanceModalVisible] = useState(false);
  const [acceptanceModalData, setAcceptanceModalData] = useState<{ doctor_name?: string } | null>(null);

  // Latest ref copies for realtime callbacks
  const userIdRef = useRef<string | null>(null);
  const userEmailRef = useRef<string | null>(null);
  const consultationsRef = useRef<ConsultationDetail[]>([]);
  useEffect(() => { consultationsRef.current = consultations; }, [consultations]);

 
  useEffect(() => {
  getCurrentUser();
  fetchDoctors();
  // Auto-switch to urgent tab if navigated with openTab param
  if (params.openTab === "urgent") {
    setActiveTab("urgent");
    setUrgentFilter("upcoming");
  }
  return () => {
    cleanupRealtimeChannels();
  };
}, []); // keep the empty dependency array
  useEffect(() => {
    if (userEmail && (activeTab === "appointments" || activeTab === "urgent")) {
      fetchConsultations();
    }
  }, [activeTab, userEmail]);

  useEffect(() => {
    if (!userEmail) return;
    subscribeToConsultationUpdates();
    return () => {
      if (consultationsRealtimeRef.current) {
        supabase.removeChannel(consultationsRealtimeRef.current);
        consultationsRealtimeRef.current = null;
      }
    };
  }, [userEmail, userId]);


useEffect(() => { filterAppointments(); }, [appointmentFilter, urgentFilter, consultations]);
  useEffect(() => {
    if (!searchQuery.trim()) setFilteredDoctors(doctors);
    else {
      const q = searchQuery.toLowerCase();
      setFilteredDoctors(doctors.filter(
        (d) => d.name.toLowerCase().includes(q) || d.speciality.toLowerCase().includes(q) || d.city.toLowerCase().includes(q)
      ));
    }
  }, [searchQuery, doctors]);

  // ── Cleanup ────────────────────────────────────────────────────────────────
  const cleanupRealtimeChannels = () => {
    if (consultationsRealtimeRef.current) { supabase.removeChannel(consultationsRealtimeRef.current); consultationsRealtimeRef.current = null; }
    if (urgentAcceptanceRef.current) { supabase.removeChannel(urgentAcceptanceRef.current); urgentAcceptanceRef.current = null; }
  };

  // ── Acceptance handler (for when user is on THIS screen) ──────────────────
  const handleUrgentAccepted = async (consultationId: string, doctorIdFromDB?: string | null) => {
    // Stop per-consultation channel
    if (urgentAcceptanceRef.current) { supabase.removeChannel(urgentAcceptanceRef.current); urgentAcceptanceRef.current = null; }

    // Resolve doctor name
    let doctorName = "A doctor";
    const localConsultation = consultationsRef.current.find((c) => c.consultation_id === consultationId);
    if (localConsultation?.doctor_name) {
      doctorName = `Dr. ${localConsultation.doctor_name}`;
    } else if (doctorIdFromDB) {
      try {
        const { data: doc } = await supabase.from("doctors").select("name").eq("id", doctorIdFromDB).single();
        if (doc?.name) doctorName = `Dr. ${doc.name}`;
      } catch {}
    }

    // Show acceptance modal
    // setAcceptanceModalData({ doctor_name: doctorName });
    // setAcceptanceModalVisible(true);

    // // Refresh list + switch to urgent tab
    // fetchConsultations();
    // setActiveTab("urgent");
    // setUrgentFilter("upcoming");
    // AFTER
setActiveTab("urgent");
setUrgentFilter("upcoming");
fetchConsultations();
setAcceptanceModalData({ doctor_name: doctorName });
setAcceptanceModalVisible(true);
  };

  /**
   * Broad channel — keeps card statuses live and catches acceptances
   * when the user is on the consultations tab.
   */
  const subscribeToConsultationUpdates = () => {
    if (consultationsRealtimeRef.current) supabase.removeChannel(consultationsRealtimeRef.current);

    const currentUserId = userIdRef.current;
    const currentEmail = userEmailRef.current;

    const channel = supabase
      .channel(`patient-consultations-broad-${currentEmail || currentUserId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "consultations" },
        async (payload) => {
          const updated = payload.new as any;
          const previous = (payload as any).old as any;

          const belongsToPatient =
            (currentUserId && updated?.patient_id && String(updated.patient_id) === String(currentUserId)) ||
            consultationsRef.current.some((c) => c.consultation_id === updated?.consultation_id);
          if (!belongsToPatient) return;

          // Optimistic local update
          setConsultations((prev) => prev.map((c) => {
            if (c.consultation_id !== updated.consultation_id) return c;
            return {
              ...c,
              status: updated.status,
              payment_status: updated.payment_status,
              diagnosis: updated.diagnosis,
              doctor_notes: updated.doctor_notes,
              is_urgent: updated.is_urgent ?? c.is_urgent,
            };
          }));

          // Detect acceptance (pending → confirmed)
          const wasNotConfirmed = String(previous?.status || "").toLowerCase() !== "confirmed";
          const isNowConfirmed = String(updated?.status || "").toLowerCase() === "confirmed";

          if (wasNotConfirmed && isNowConfirmed && updated?.consultation_id) {
            const cid = String(updated.consultation_id);
            if (acceptanceNotifiedIdsRef.current.has(cid)) return;
            acceptanceNotifiedIdsRef.current.add(cid);
            await handleUrgentAccepted(cid, updated?.doctor_id);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "consultations" },
        async (payload) => {
          const inserted = payload.new as any;
          if (!currentUserId || !inserted?.patient_id || String(inserted.patient_id) !== String(currentUserId)) return;
          fetchConsultations();
        }
      )
      .subscribe((status) => { console.log("[Patient RT] broad channel:", status); });

    consultationsRealtimeRef.current = channel;
  };

  // ── Data fetching ──────────────────────────────────────────────────────────
  const getCurrentUser = async () => {
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) return;
      setUserId(user.id);
      userIdRef.current = user.id;
      setUserEmail(user.email || null);
      userEmailRef.current = user.email || null;
      const { data: profile } = await supabase.from("users").select("name").eq("user_id", user.id).single();
      if (profile?.name) setUserName(profile.name);
    } catch {}
  };

  const fetchDoctors = async () => {
    try {
      setError(null);
      const { data, error } = await supabase
        .from("doctors")
        .select("id, name, city, speciality, gender, pmdcnumber")
        .order("name", { ascending: true });
      if (error) { setError(error.message); return; }
      setDoctors(data || []);
      setFilteredDoctors(data || []);
    } catch (err: any) {
      setError(err.message || "Unexpected error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchConsultations = async () => {
    try {
      setLoading(true);
      if (!userEmailRef.current) { setConsultations([]); setLoading(false); setRefreshing(false); return; }

      const { data, error } = await supabase
        .from("consultation_details")
        .select("*")
        .eq("patient_email", userEmailRef.current)
        .order("scheduled_date", { ascending: false });
      if (error) { Alert.alert("Error", error.message); return; }

      const rows = (data || []) as ConsultationDetail[];
      let enriched = rows;

      if (rows.length > 0) {
        const ids = rows.map((r) => r.consultation_id).filter(Boolean);
        const { data: cdMap } = await supabase
          .from("consultations")
          .select("consultation_id, doctor_id, is_urgent")
          .in("consultation_id", ids);

        const doctorIdMap = new Map<string, string>();
        const urgentMap = new Map<string, boolean>();
        (cdMap || []).forEach((row: any) => {
          const cid = row?.consultation_id ? String(row.consultation_id) : null;
          if (cid && row?.doctor_id) doctorIdMap.set(cid, String(row.doctor_id));
          if (cid) urgentMap.set(cid, urgentMap.get(cid) || Boolean(row?.is_urgent));
        });

        const doctorIds = Array.from(new Set(Array.from(doctorIdMap.values())));
        let doctorProfileById = new Map<string, { area?: string | null; clinic_name?: string | null }>();
        if (doctorIds.length > 0) {
          const { data: dProfiles } = await supabase
            .from("doctors")
            .select("id, area, clinic_name")
            .in("id", doctorIds);
          doctorProfileById = new Map((dProfiles || []).map((d: any) => [String(d.id), { area: d.area ?? null, clinic_name: d.clinic_name ?? null }]));
        }

        enriched = rows.map((c) => {
          const cid = String(c.consultation_id);
          const mappedDid = c.doctor_id != null ? String(c.doctor_id) : doctorIdMap.get(cid);
          const dp = mappedDid ? doctorProfileById.get(mappedDid) : undefined;
          return {
            ...c,
            doctor_id: mappedDid ?? c.doctor_id,
            is_urgent: c.is_urgent ?? urgentMap.get(cid) ?? false,
            doctor_area: dp?.area ?? c.doctor_area ?? c.area ?? null,
            area: dp?.area ?? c.area ?? c.doctor_area ?? null,
            doctor_clinic_name: dp?.clinic_name ?? c.doctor_clinic_name ?? c.clinic_name ?? null,
            clinic_name: dp?.clinic_name ?? c.clinic_name ?? c.doctor_clinic_name ?? null,
          };
        });
      }

      setConsultations(dedupeConsultations(enriched));
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to fetch consultations");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filterAppointments = () => {
    const now = new Date();
    const regular = consultations.filter((c) => !isUrgentConsultation(c));
    let filtered: ConsultationDetail[] = [];
    switch (appointmentFilter) {
      case "upcoming":
        filtered = regular.filter((c) => (c.status === "pending" || c.status === "confirmed") && new Date(c.scheduled_date) >= now);
        filtered.sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime());
        break;
      case "completed":
        filtered = regular.filter((c) => c.status === "completed");
        filtered.sort((a, b) => new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime());
        break;
      case "cancelled":
        filtered = regular.filter((c) => c.status === "cancelled");
        filtered.sort((a, b) => new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime());
        break;
    }
    setFilteredConsultations(filtered);
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (activeTab === "doctors") fetchDoctors();
    else fetchConsultations();
  };

  const handlePayNow = (consultation: ConsultationDetail) => {
    setSelectedConsultation(consultation);
    setPaymentModalVisible(true);
  };

  const handlePaymentSuccess = async (consultationId: string) => {
    try {
      const { error } = await supabase
        .from("consultations")
        .update({ payment_status: "paid", updated_at: new Date().toISOString() })
        .eq("consultation_id", consultationId);
      if (error) throw error;
      Alert.alert("Payment Successful", "Your payment has been processed. Your consultation is confirmed!");
      setPaymentModalVisible(false);
      setTimeout(() => fetchConsultations(), 800);
    } catch (err: any) {
      Alert.alert("Error", "Payment succeeded but status update failed. Contact support.");
    }
  };

  const handleUrgentRequestSuccess = (data: {
    scheduledDate: string;
    consultationType: string;
    durationMinutes: string;
    amount: string;
    requestCreatedAt: string;
    consultationId: string;
  }) => {
    fetchConsultations(); 

    
    router.push({
      pathname: "/urgentRequestStatus",
      params: {
        scheduledDate: data.scheduledDate,
        consultationType: data.consultationType,
        durationMinutes: data.durationMinutes,
        amount: data.amount,
        requestCreatedAt: data.requestCreatedAt,
        consultationId: data.consultationId,
      },
    });
  };

  // ── Status / Payment helpers ───────────────────────────────────────────────
  const getStatusConfig = (status: string, isUrgent?: boolean | null) => {
    const s = status.toLowerCase();
    if (s === "pending" && isUrgent) return { icon: "alert-circle", color: "#DC2626", bgColor: "#FEE2E2", label: "Urgent Pending" };
    switch (s) {
      case "pending": return { icon: "time-outline", color: "#F59E0B", bgColor: "#FEF3C7", label: "Pending" };
      case "urgent_pending": return { icon: "alert-circle", color: "#DC2626", bgColor: "#FEE2E2", label: "Urgent Pending" };
      case "confirmed": return { icon: "checkmark-circle", color: "#10B981", bgColor: "#D1FAE5", label: "Confirmed" };
      case "completed": return { icon: "checkmark-done-circle", color: "#059669", bgColor: "#A7F3D0", label: "Completed" };
      case "cancelled": return { icon: "close-circle", color: "#EF4444", bgColor: "#FEE2E2", label: "Cancelled" };
      default: return { icon: "alert-circle", color: "#6B7280", bgColor: "#F3F4F6", label: status };
    }
  };

  const getPaymentConfig = (ps: string) => {
    switch (ps.toLowerCase()) {
      case "paid": return { icon: "checkmark-circle", color: "#10B981", text: "Paid" };
      case "pending": return { icon: "time-outline", color: "#F59E0B", text: "Payment Pending" };
      default: return { icon: "close-circle", color: "#EF4444", text: "Payment Failed" };
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

  const isConsultationAccessible = (item: ConsultationDetail): boolean => {
    if (item.status !== "confirmed" || item.payment_status !== "paid") return false;
    return true;
  };


//   const isConsultationAccessible = (item: ConsultationDetail): boolean => {
//   if (item.status !== "confirmed" || item.payment_status !== "paid") return false;

//   const now = new Date();
//   const scheduledTime = new Date(item.scheduled_date);
//   const endTime = new Date(scheduledTime.getTime() + item.duration_minutes * 60000);
//   const accessStartTime = new Date(scheduledTime.getTime() - 5 * 60000);
//   return now >= accessStartTime && now <= endTime;
// };

  const getConsultationActionButtons = (item: ConsultationDetail) => {
    if (!isConsultationAccessible(item)) return null;
    const { isVideo, isChat, isInPerson } = consultationType(item.consultation_type);
    if (isInPerson) return null;
    return (
      <View style={styles.accessBtnsRow}>
        {isChat && !isVideo && (
          <TouchableOpacity
            style={[styles.accessBtn, styles.chatAccessBtn]}
            onPress={() => { setActiveChatConsultation(item); setChatVisible(true); }}
          >
            <Ionicons name="chatbubble-ellipses" size={16} color="#FFFFFF" />
            <Text style={styles.accessBtnText}>Open Chat</Text>
          </TouchableOpacity>
        )}
        {isVideo && (
          <TouchableOpacity
            style={[styles.accessBtn, styles.videoAccessBtn]}
            onPress={() => { setActiveChatConsultation(item); setMeetingVisible(true); }}
          >
            <Ionicons name="videocam" size={16} color="#FFFFFF" />
            <Text style={styles.accessBtnText}>Join Video</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // ── Render helpers ─────────────────────────────────────────────────────────
  const renderDoctorCard = ({ item }: { item: Doctor }) => (
    <View style={styles.doctorCard}>
      <View style={styles.doctorCardInner}>
        <View style={[styles.doctorAvatar, { backgroundColor: item.gender === "Male" ? "#3B82F6" : item.gender === "Female" ? "#EC4899" : colors.primary }]}>
          <Ionicons name={item.gender === "Male" ? "man" : item.gender === "Female" ? "woman" : "person"} size={34} color="#FFFFFF" />
        </View>
        <View style={styles.doctorInfo}>
          <Text style={styles.doctorName}>Dr. {item.name}</Text>
          <View style={styles.specialityBadge}>
            <Ionicons name="medical" size={13} color={colors.primary} />
            <Text style={styles.specialityText}>{item.speciality}</Text>
          </View>
          <View style={styles.doctorDetailRow}><Ionicons name="location-outline" size={13} color="#9CA3AF" /><Text style={styles.doctorDetailText}>{item.city}</Text></View>
          <View style={styles.doctorDetailRow}><Ionicons name="shield-checkmark-outline" size={13} color="#10B981" /><Text style={styles.doctorDetailText}>PMDC: {item.pmdcnumber}</Text></View>
        </View>
      </View>
      <TouchableOpacity style={styles.bookBtn} onPress={() => { setSelectedDoctor(item); setModalVisible(true); }}>
        <Ionicons name="calendar-outline" size={15} color="#FFFFFF" />
        <Text style={styles.bookBtnText}>Book Appointment</Text>
      </TouchableOpacity>
    </View>
  );

  const renderConsultationCard = ({ item }: { item: ConsultationDetail }) => {
    const statusConfig = getStatusConfig(item.status, item.is_urgent);
    const paymentConfig = getPaymentConfig(item.payment_status);
    const clinicName = item.doctor_clinic_name || item.clinic_name || "Not provided";
    const doctorArea = item.doctor_area || item.area || "Not provided";
    const isConfirmed = item.status === "confirmed";
    const isPaid = item.payment_status === "paid";
    const shouldShowPayBtn = isConfirmed && item.payment_status === "pending";
    const shouldShowPaymentRow = ["pending", "confirmed", "urgent_pending"].includes(item.status);
    const shouldShowWaiting = ["pending", "urgent_pending"].includes(item.status) && item.payment_status === "pending";
    const actionButtons = isConfirmed && isPaid ? getConsultationActionButtons(item) : null;

    return (
      <TouchableOpacity style={[styles.consultCard, item.is_urgent && styles.urgentConsultCard]} activeOpacity={0.8}>
        <View style={styles.consultCardLeft}>
          <View style={[styles.consultIcon, { backgroundColor: statusConfig.bgColor }]}>
            <Ionicons name={statusConfig.icon as any} size={26} color={statusConfig.color} />
          </View>
        </View>
        <View style={styles.consultCardRight}>
          <View style={styles.consultHeader}>
            <View style={styles.statusPill}>
              <View style={[styles.statusDot, { backgroundColor: statusConfig.color }]} />
              <Text style={[styles.statusLabel, { color: statusConfig.color }]}>{statusConfig.label}</Text>
            </View>
            <View style={styles.typePill}><Text style={styles.typePillText}>{item.consultation_type}</Text></View>
          </View>
          <View style={styles.doctorRow}>
            <Ionicons name="person" size={15} color={colors.primary} />
            <Text style={styles.consultDoctorName}>Dr. {item.doctor_name}</Text>
          </View>
          {[
            { icon: "medical-outline", text: item.doctor_speciality },
            { icon: "calendar-outline", text: formatDate(item.scheduled_date) },
            { icon: "time-outline", text: `${item.duration_minutes} minutes` },
            { icon: "location-outline", text: `Area: ${doctorArea}` },
            { icon: "business-outline", text: `Clinic: ${clinicName}` },
          ].map(({ icon, text }) => (
            <View key={icon + text} style={styles.consultDetailRow}>
              <Ionicons name={icon as any} size={13} color="#9CA3AF" />
              <Text style={styles.consultDetailText}>{text}</Text>
            </View>
          ))}
          {shouldShowPaymentRow && (
            <View style={styles.paymentSummaryRow}>
              <Ionicons name={paymentConfig.icon as any} size={13} color={paymentConfig.color} />
              <Text style={[styles.paymentSummaryText, { color: paymentConfig.color }]}>{paymentConfig.text}</Text>
              <Text style={styles.amountText}>₨ {item.amount}</Text>
            </View>
          )}
          {shouldShowWaiting && (
            <View style={styles.waitingBox}>
              <View style={styles.waitingBoxRow}>
                <Ionicons name="hourglass-outline" size={16} color="#F59E0B" />
                <Text style={styles.waitingBoxTitle}>Waiting for doctor confirmation</Text>
              </View>
              <Text style={styles.waitingBoxSub}>Payment will unlock after doctor confirms.</Text>
            </View>
          )}
          {shouldShowPayBtn && (
            <TouchableOpacity style={styles.payNowBtn} onPress={() => handlePayNow(item)}>
              <Ionicons name="card-outline" size={16} color="#FFFFFF" />
              <Text style={styles.payNowBtnText}>Pay Now · ₨ {item.amount}</Text>
            </TouchableOpacity>
          )}
          {actionButtons}
          {item.symptoms && (
            <View style={styles.symptomsBox}>
              <Text style={styles.symptomsLabel}>Symptoms: </Text>
              <Text style={styles.symptomsText} numberOfLines={2}>{item.symptoms}</Text>
            </View>
          )}
          {item.status === "completed" && item.diagnosis && (
            <View style={styles.resultsBox}>
              <View style={styles.resultsHeader}><Ionicons name="document-text" size={14} color="#059669" /><Text style={styles.resultsTitle}>Diagnosis</Text></View>
              <Text style={styles.resultsText} numberOfLines={3}>{item.diagnosis}</Text>
            </View>
          )}
          {item.status === "completed" && item.doctor_notes && (
            <View style={styles.notesBox}>
              <View style={styles.resultsHeader}><Ionicons name="clipboard" size={14} color="#3B82F6" /><Text style={styles.notesTitle}>Doctor's Notes</Text></View>
              <Text style={styles.notesText} numberOfLines={3}>{item.doctor_notes}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // ── Derived lists ──────────────────────────────────────────────────────────
  const urgentConsultations = consultations
    .filter(isUrgentConsultation)
    .sort((a, b) => new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime());

  const filteredUrgent = (() => {
    const now = new Date();
    switch (urgentFilter) {
      case "upcoming":
        return urgentConsultations
          .filter((c) => ["pending", "confirmed", "urgent_pending"].includes(c.status) && new Date(c.scheduled_date) >= now)
          .sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime());
      case "completed": return urgentConsultations.filter((c) => c.status === "completed");
      case "cancelled": return urgentConsultations.filter((c) => c.status === "cancelled");
      default: return urgentConsultations;
    }
  })();

  // ── Loading gate ───────────────────────────────────────────────────────────
  if (loading && (activeTab === "doctors" ? doctors.length === 0 : consultations.length === 0)) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Main render ────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea}>
      
      <View><Header /></View>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            {/* <Text style={styles.headerTitle}>Consultations</Text> */}
            <Text style={styles.headerSub}>
              {activeTab === "doctors"
                ? `${filteredDoctors.length} doctors available`
                : activeTab === "appointments"
                ? `${filteredConsultations.length} ${appointmentFilter} appointments`
                : `${filteredUrgent.length} ${urgentFilter} urgent requests`}
            </Text>
          </View>
        </View>

        {/* Main Tabs */}
        <View style={styles.mainTabsRow}>
          {[
            { key: "doctors", label: "Doctors", icon: "people-outline" },
            { key: "appointments", label: "Regular", icon: "calendar-outline" },
            { key: "urgent", label: "Urgent", icon: "alert-circle-outline" },
          ].map(({ key, label, icon }) => (
            <TouchableOpacity
              key={key}
              style={[styles.mainTab, activeTab === key && styles.mainTabActive]}
              onPress={() => setActiveTab(key as any)}
            >
              <Ionicons name={icon as any} size={16} color={activeTab === key ? "#FFFFFF" : colors.primary} />
              <Text style={[styles.mainTabText, activeTab === key && styles.mainTabTextActive]}>{label}</Text>
              {key === "appointments" && filteredConsultations.length > 0 && (
                <View style={styles.mainTabBadge}><Text style={styles.mainTabBadgeText}>{filteredConsultations.length}</Text></View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Sub Tabs */}
        {(activeTab === "appointments" || activeTab === "urgent") && (
          <View style={styles.subTabsRow}>
            {(["upcoming", "completed", "cancelled"] as AppointmentTabType[]).map((f) => {
              const active = activeTab === "appointments" ? appointmentFilter === f : urgentFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.subTab, active && styles.subTabActive]}
                  onPress={() => activeTab === "appointments" ? setAppointmentFilter(f) : setUrgentFilter(f)}
                >
                  <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Search */}
        {activeTab === "doctors" && (
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color="#9CA3AF" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search doctor, speciality, city..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#9CA3AF"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color="#EF4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Doctors Tab */}
        {activeTab === "doctors" && (
          <FlatList
            data={filteredDoctors}
            renderItem={renderDoctorCard}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 100 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Ionicons name="people-outline" size={60} color="#D1D5DB" />
                <Text style={styles.emptyTitle}>No doctors found</Text>
                <Text style={styles.emptySub}>Try a different search term</Text>
              </View>
            )}
          />
        )}

        {/* Appointments Tab */}
        {activeTab === "appointments" && (
          <FlatList
            data={filteredConsultations}
            renderItem={renderConsultationCard}
            keyExtractor={(item) => item.consultation_id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 100 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Ionicons name={appointmentFilter === "upcoming" ? "calendar-outline" : "checkmark-done-circle-outline"} size={60} color="#D1D5DB" />
                <Text style={styles.emptyTitle}>No {appointmentFilter} appointments</Text>
                <Text style={styles.emptySub}>
                  {appointmentFilter === "upcoming" ? "Book a consultation to see it here." : `Your ${appointmentFilter} consultations will appear here.`}
                </Text>
              </View>
            )}
          />
        )}

        {/* Urgent Tab */}
        {activeTab === "urgent" && (
          <View style={{ flex: 1 }}>
            <TouchableOpacity
              style={styles.scheduleUrgentBtn}
              onPress={() => seturgentModal(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="chatbubbles" size={22} color="#fff" />
              <Text style={styles.scheduleUrgentBtnText}>Schedule Urgent Appointment</Text>
            </TouchableOpacity>
            <FlatList
              data={filteredUrgent}
              renderItem={renderConsultationCard}
              keyExtractor={(item) => `urgent-${item.consultation_id}`}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 100 }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
              ListEmptyComponent={() => (
                <View style={styles.emptyContainer}>
                  <Ionicons name="alert-circle-outline" size={60} color="#D1D5DB" />
                  <Text style={styles.emptyTitle}>No {urgentFilter} urgent requests</Text>
                  <Text style={styles.emptySub}>Your urgent consultation history will appear here.</Text>
                </View>
              )}
            />
          </View>
        )}
      </View>

      {/* Book Regular Modal */}
      {selectedDoctor && (
        <BookConsultationModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          doctor={{ id: selectedDoctor.id, name: selectedDoctor.name, speciality: selectedDoctor.speciality, city: selectedDoctor.city }}
          onSuccess={() => { setModalVisible(false); fetchConsultations(); setActiveTab("appointments"); setAppointmentFilter("upcoming"); }}
        />
      )}

      {/* Payment Modal */}
      {selectedConsultation && (
        <PaymentModal
          visible={paymentModalVisible}
          onClose={() => setPaymentModalVisible(false)}
          amount={selectedConsultation.amount}
          consultationId={selectedConsultation.consultation_id}
          userEmail={userEmail || undefined}
          onSuccess={() => handlePaymentSuccess(selectedConsultation.consultation_id)}
        />
      )}

      {/* Urgent Booking Modal */}
      <BookUrgentConsultationModal
        visible={urgentModal}
        onClose={() => seturgentModal(false)}
        onSuccess={handleUrgentRequestSuccess}
      />

      {/* Doctor Accepted Modal (shown when user is on this screen) */}
      <Modal
        visible={acceptanceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAcceptanceModalVisible(false)}
      >
        <View style={styles.acceptanceModalOverlay}>
          <View style={styles.acceptanceModalCard}>
            <View style={styles.acceptanceModalIconWrap}>
              <Ionicons name="checkmark-circle" size={42} color="#16A34A" />
            </View>
            <Text style={styles.acceptanceModalTitle}>Request Accepted! 🎉</Text>
            <Text style={styles.acceptanceModalText}>
              Your request has been accepted by {acceptanceModalData?.doctor_name || "a doctor"}.{"\n"}
              Please proceed to payment to confirm your consultation.
            </Text>
            <TouchableOpacity
              style={styles.acceptanceModalPrimaryBtn}
              // onPress={() => { setAcceptanceModalVisible(false); setActiveTab("urgent"); setUrgentFilter("upcoming"); }}
            // AFTER
onPress={() => setAcceptanceModalVisible(false)}
            >
              <Text style={styles.acceptanceModalPrimaryBtnText}>View My Appointment</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Chat Modal */}
      <Modal visible={chatVisible} animationType="slide" onRequestClose={() => setChatVisible(false)}>
        {activeChatConsultation && userId && (
          <ConsultationChat
            consultationId={activeChatConsultation.consultation_id}
            userId={userId}
            userEmail={userEmail || ""}
            userType="patient"
            userName={userName || activeChatConsultation.patient_name}
            durationMinutes={activeChatConsultation.duration_minutes}
            scheduledDate={activeChatConsultation.scheduled_date}
            onClose={() => setChatVisible(false)}
          />
        )}
      </Modal>

      {/* Video Modal */}
      <Modal visible={meetingVisible} animationType="slide" onRequestClose={() => setMeetingVisible(false)}>
        {activeChatConsultation && (
          <ConsultationMeeting
            consultationId={activeChatConsultation.consultation_id}
            userType="patient"
            durationMinutes={activeChatConsultation.duration_minutes}
            scheduledDate={activeChatConsultation.scheduled_date}
            onClose={() => setMeetingVisible(false)}
          />
        )}
      </Modal>
    </SafeAreaView>
  );
};

export default Consultations;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
   safeArea: { flex: 1, backgroundColor: "#fff" },

  container: { flex: 1, paddingHorizontal: 18 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 15, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  header: { paddingTop: 4, paddingBottom: 2 },
  headerTitle: { fontSize: 16, fontFamily: fonts.poppinsBold, color: "#060708d1" },
  headerSub: { fontSize: 14, fontFamily: fonts.poppinsMedium, color: "rgb(156, 163, 175)", marginTop: 2, marginBottom: 8 },
  mainTabsRow: { flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 14, padding: 4, marginBottom: 14, gap: 4, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  mainTab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 11, borderRadius: 11, position: "relative" },
  mainTabActive: { backgroundColor: colors.primary, shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 6, elevation: 4 },
  mainTabText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: colors.primary },
  mainTabTextActive: { color: "#FFFFFF" },
  mainTabBadge: { position: "absolute", top: 4, right: 4, backgroundColor: "#EF4444", borderRadius: 8, minWidth: 16, height: 16, alignItems: "center", justifyContent: "center" },
  mainTabBadgeText: { fontSize: 9, fontFamily: fonts.poppinsBold, color: "#FFFFFF" },
  subTabsRow: { flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 12, padding: 4, marginBottom: 14, gap: 4 },
  subTab: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 10 },
  subTabActive: { backgroundColor: colors.primary },
  subTabText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#9CA3AF" },
  subTabTextActive: { color: "#FFFFFF", fontFamily: fonts.poppinsSemiBold },
  searchBar: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 12, paddingHorizontal: 14, height: 46, marginBottom: 14, gap: 10, borderWidth: 1, borderColor: "#E5E7EB" },
  searchInput: { flex: 1, fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text },
  errorBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#FEE2E2", padding: 12, borderRadius: 10, marginBottom: 12 },
  errorText: { flex: 1, fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#EF4444" },
  doctorCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  doctorCardInner: { flexDirection: "row", gap: 14, marginBottom: 14 },
  doctorAvatar: { width: 68, height: 68, borderRadius: 34, justifyContent: "center", alignItems: "center" },
  doctorInfo: { flex: 1 },
  doctorName: { fontSize: 17, fontFamily: fonts.poppinsBold, color: colors.text, marginBottom: 5 },
  specialityBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#EFF6FF", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: "flex-start", marginBottom: 6 },
  specialityText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: colors.primary },
  doctorDetailRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 4 },
  doctorDetailText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  bookBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 12, shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 6, elevation: 4 },
  bookBtnText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
  consultCard: { backgroundColor: "#FFFFFF", borderRadius: 16, marginBottom: 14, flexDirection: "row", overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3, borderLeftWidth: 4, borderLeftColor: colors.primary },
  urgentConsultCard: { borderLeftColor: "#DC2626" },
  consultCardLeft: { padding: 14, paddingRight: 0 },
  consultIcon: { width: 50, height: 50, borderRadius: 25, justifyContent: "center", alignItems: "center" },
  consultCardRight: { flex: 1, padding: 14 },
  consultHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 5 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusLabel: { fontSize: 12, fontFamily: fonts.poppinsBold },
  typePill: { backgroundColor: "#F3F4F6", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typePillText: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  doctorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  consultDoctorName: { fontSize: 15, fontFamily: fonts.poppinsBold, color: colors.text },
  consultDetailRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 },
  consultDetailText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  paymentSummaryRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 8, marginTop: 6, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  paymentSummaryText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, flex: 1 },
  amountText: { fontSize: 14, fontFamily: fonts.poppinsBold, color: colors.text },
  waitingBox: { backgroundColor: "#FFFBEB", borderRadius: 10, padding: 10, marginTop: 8, borderWidth: 1, borderColor: "#FDE68A" },
  waitingBoxRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  waitingBoxTitle: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#D97706" },
  waitingBoxSub: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#92400E" },
  payNowBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 12, borderRadius: 10, marginTop: 10, shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 6, elevation: 4 },
  payNowBtnText: { fontSize: 14, fontFamily: fonts.poppinsBold, color: "#FFFFFF" },
  accessBtnsRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  accessBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10 },
  chatAccessBtn: { backgroundColor: "#16A34A" },
  videoAccessBtn: { backgroundColor: "#15803D" },
  accessBtnText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
  symptomsBox: { backgroundColor: "#FEF3C7", borderRadius: 8, padding: 8, marginTop: 8, flexDirection: "row", gap: 4 },
  symptomsLabel: { fontSize: 11, fontFamily: fonts.poppinsBold, color: "#92400E" },
  symptomsText: { flex: 1, fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#78350F" },
  resultsBox: { backgroundColor: "#ECFDF5", borderRadius: 8, padding: 10, marginTop: 8, borderLeftWidth: 3, borderLeftColor: "#059669" },
  notesBox: { backgroundColor: "#EFF6FF", borderRadius: 8, padding: 10, marginTop: 8, borderLeftWidth: 3, borderLeftColor: "#3B82F6" },
  resultsHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  resultsTitle: { fontSize: 12, fontFamily: fonts.poppinsBold, color: "#065F46" },
  resultsText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#047857", lineHeight: 17 },
  notesTitle: { fontSize: 12, fontFamily: fonts.poppinsBold, color: "#1E40AF" },
  notesText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#1E3A8A", lineHeight: 17 },
  emptyContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF", marginTop: 14 },
  emptySub: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", marginTop: 6, textAlign: "center", paddingHorizontal: 40, lineHeight: 20 },
  scheduleUrgentBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: "#DC2626", paddingVertical: 14, paddingHorizontal: 24,
    borderRadius: 12, gap: 10, marginBottom: 14,
    shadowColor: "#DC2626", shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 5,
  },
  scheduleUrgentBtnText: { color: "#fff", fontSize: 16, fontFamily: fonts.poppinsSemiBold },
  acceptanceModalOverlay: { flex: 1, backgroundColor: "rgba(17,24,39,0.55)", justifyContent: "center", alignItems: "center", paddingHorizontal: 24 },
  acceptanceModalCard: { width: "100%", maxWidth: 360, backgroundColor: "#FFFFFF", borderRadius: 20, paddingHorizontal: 24, paddingVertical: 28, alignItems: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 20, elevation: 10 },
  acceptanceModalIconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#DCFCE7", justifyContent: "center", alignItems: "center", marginBottom: 14 },
  acceptanceModalTitle: { fontSize: 22, fontFamily: fonts.poppinsBold, color: colors.text, textAlign: "center" },
  acceptanceModalText: { marginTop: 10, marginBottom: 22, fontSize: 14, lineHeight: 22, textAlign: "center", fontFamily: fonts.poppinsMedium, color: "#4B5563" },
  acceptanceModalPrimaryBtn: { width: "100%", paddingVertical: 14, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 6, elevation: 4 },
  acceptanceModalPrimaryBtnText: { fontSize: 15, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
});