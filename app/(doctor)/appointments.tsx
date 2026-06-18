// app/(doctor)/appointments.tsx
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  Platform,
  Vibration,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../supabase";
import { colors, fonts } from "@/constants/colors";
import ConsultationChat from "@/components/ConsultationChat";
import ConsultationMeeting from "@/components/ConsultationMeeting";
import Header from "@/components/Header";
import { TAB_BAR_HEIGHT } from "@/constants/layout";


interface Consultation {
  consultation_id: string;
  patient_name: string;
  patient_id: string;
  patient_email: string;
  patient_age: number | null;
  patient_gender: string | null;
  scheduled_date: string;
  created_at?: string;
  consultation_type: string;
  status: string;
  payment_status: string;
  symptoms: string;
  medical_notes: string | null;
  medical_history: MedicalHistory | null;
  duration_minutes: number;
  amount: number;
  diagnosis: string | null;
  doctor_notes: string | null;
  is_urgent?: boolean | null;
}

interface MedicalHistory {
  age?: number;
  weight?: number;
  gender?: string;
  diseases?: string[];
  disease_medicines?: Record<string, string>;
  saved_at?: string;
}

type TabType = "upcoming" | "completed" | "cancelled";

const consultationType = (type: string) => {
  const t = (type || "").toLowerCase();
  const mode = t.includes("video")
    ? "video"
    : t.includes("chat") || t.includes("online")
    ? "chat"
    : t.includes("person") || t.includes("clinic") || t.includes("visit")
    ? "in_person"
    : "unknown";

  return {
    mode,
    isVideo: mode === "video",
    isChat: mode === "chat",
    isInPerson: mode === "in_person",
  };
};

const Appointments = () => {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [filteredConsultations, setFilteredConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("upcoming");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Detail modal
  const [selectedConsultation, setSelectedConsultation] = useState<Consultation | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [doctorName, setDoctorName] = useState("");
  const [doctorId, setDoctorId] = useState<string>("");

  // Chat & Meeting
  const [chatModalVisible, setChatModalVisible] = useState(false);
  const [meetingModalVisible, setMeetingModalVisible] = useState(false);
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);

  // Realtime urgent toast
  const urgentChannelRef = useRef<any>(null);
  const urgentRequestsRef = useRef<any>(null);
  const consultationsChannelRef = useRef<any>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const [urgentToastVisible, setUrgentToastVisible] = useState(false);
  const [urgentToastData, setUrgentToastData] = useState<{
    patient_name?: string;
    consultation_type?: string;
    amount?: number;
    consultation_id?: string;
  } | null>(null);
  const urgentToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const urgentNotifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    fetchConsultations();
    return () => {
      if (urgentChannelRef.current) supabase.removeChannel(urgentChannelRef.current);
      if (urgentRequestsRef.current) supabase.removeChannel(urgentRequestsRef.current);
      if (consultationsChannelRef.current) supabase.removeChannel(consultationsChannelRef.current);
      if (soundRef.current) soundRef.current.unloadAsync();
      if (urgentToastTimer.current) clearTimeout(urgentToastTimer.current);
    };
  }, []);

  useEffect(() => { filterConsultations(); }, [activeTab, consultations]);

  useEffect(() => {
    if (!doctorId) return;
    subscribeToUrgentRequests(doctorId);
    subscribeToUrgentRequestBroadcasts(doctorId);
    subscribeToConsultationUpdates(doctorId);
    return () => {
      if (urgentChannelRef.current) supabase.removeChannel(urgentChannelRef.current);
      if (urgentRequestsRef.current) supabase.removeChannel(urgentRequestsRef.current);
      if (consultationsChannelRef.current) supabase.removeChannel(consultationsChannelRef.current);
    };
  }, [doctorId]);

  const playNotificationSound = async () => {
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync(
        require("../../assets/sounds/notification.mp3"),
        { shouldPlay: true, volume: 0.6 }
      );
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) sound.unloadAsync();
      });
    } catch {
      Vibration.vibrate([0, 200, 100, 200]);
    }
  };

  const showUrgentToast = async (data: any) => {
    setUrgentToastData(data);
    setUrgentToastVisible(true);
    await playNotificationSound();
    if (urgentToastTimer.current) clearTimeout(urgentToastTimer.current);
    urgentToastTimer.current = setTimeout(() => {
      setUrgentToastVisible(false);
      setUrgentToastData(null);
    }, 8000);
  };

  const upsertRealtimeConsultation = async (raw: any) => {
    if (!raw?.consultation_id) return;

    let patient_name = "Unknown Patient";
    let patient_email = "No email";
    let patient_age: number | null = null;
    let patient_gender: string | null = null;
    let medical_history: MedicalHistory | null = null;

    if (raw.patient_id) {
      try {
        const { data: user } = await supabase
          .from("users")
          .select("name, email, age, gender, medical_history")
          .eq("user_id", raw.patient_id)
          .single();

        patient_name = user?.name || patient_name;
        patient_email = user?.email || patient_email;
        patient_age = user?.age ?? null;
        patient_gender = user?.gender ?? null;
        medical_history = user?.medical_history ?? null;
      } catch {}
    }

    const incoming: Consultation = {
      consultation_id: raw.consultation_id,
      patient_name,
      patient_id: raw.patient_id,
      patient_email,
      patient_age,
      patient_gender,
      scheduled_date: raw.scheduled_date,
      created_at: raw.created_at,
      consultation_type: raw.consultation_type,
      status: raw.status,
      payment_status: raw.payment_status || "pending",
      symptoms: raw.symptoms || "Not specified",
      medical_notes: raw.medical_notes || null,
      medical_history,
      duration_minutes: raw.duration_minutes,
      amount: raw.amount,
      diagnosis: raw.diagnosis || null,
      doctor_notes: raw.doctor_notes || null,
      is_urgent: raw.is_urgent || false,
    };

    setConsultations((prev) => {
      const idx = prev.findIndex((x) => x.consultation_id === incoming.consultation_id);
      if (idx === -1) return [incoming, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...incoming };
      return next;
    });

    if (
      incoming.is_urgent &&
      !urgentNotifiedIdsRef.current.has(incoming.consultation_id) &&
      incoming.status === "pending"
    ) {
      urgentNotifiedIdsRef.current.add(incoming.consultation_id);
      await showUrgentToast({
        patient_name,
        consultation_type: incoming.consultation_type,
        amount: incoming.amount,
        consultation_id: incoming.consultation_id,
      });
    }
  };

  // Real-time listener for new urgent requests assigned to this doctor
  const subscribeToUrgentRequests = (docId: string) => {
    if (urgentChannelRef.current) supabase.removeChannel(urgentChannelRef.current);

    const channel = supabase
      .channel(`urgent-requests-doctor-${docId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "consultations" },
        async (payload) => {
          const c = payload.new as any;
          if (!c?.doctor_id || String(c.doctor_id) !== String(docId)) return;
          await upsertRealtimeConsultation(c);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "consultations" },
        async (payload) => {
          const c = payload.new as any;
          if (!c?.doctor_id || String(c.doctor_id) !== String(docId)) return;
          if (c?.is_urgent) {
            await upsertRealtimeConsultation(c);
          }
        }
      )
      .subscribe();

    urgentChannelRef.current = channel;
  };

  // Fallback realtime trigger for urgent flow broadcast table.
  // Urgent requests are emitted here first, so we sync appointments instantly.
  const subscribeToUrgentRequestBroadcasts = (docId: string) => {
    if (urgentRequestsRef.current) supabase.removeChannel(urgentRequestsRef.current);

    const channel = supabase
      .channel(`urgent-requests-broadcast-doctor-${docId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "consultation_requests" },
        async (payload) => {
          const req = payload.new as any;
          if (!req?.doctor_id || String(req.doctor_id) !== String(docId)) return;
          await fetchConsultations();
        }
      )
      .subscribe();

    urgentRequestsRef.current = channel;
  };

  // Real-time listener for any consultation update (status, payment) for this doctor
  const subscribeToConsultationUpdates = (docId: string) => {
    if (consultationsChannelRef.current) supabase.removeChannel(consultationsChannelRef.current);

    const channel = supabase
      .channel(`consultations-updates-doctor-${docId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "consultations" },
        async (payload) => {
          const inserted = payload.new as any;
          if (!inserted?.doctor_id || String(inserted.doctor_id) !== String(docId)) return;
          await upsertRealtimeConsultation(inserted);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "consultations" },
        async (payload) => {
          const updated = payload.new as any;
          if (!updated?.doctor_id || String(updated.doctor_id) !== String(docId)) return;
          const exists = consultations.some((c) => c.consultation_id === updated.consultation_id);
          if (!exists) {
            await upsertRealtimeConsultation(updated);
            return;
          }
          setConsultations((prev) => {
            return prev.map((c) => {
              if (c.consultation_id !== updated.consultation_id) return c;
              return {
                ...c,
                status: updated.status,
                payment_status: updated.payment_status,
                diagnosis: updated.diagnosis,
                doctor_notes: updated.doctor_notes,
                is_urgent: updated.is_urgent ?? c.is_urgent,
              };
            });
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "consultations" },
        (payload) => {
          const deleted = payload.old as any;
          if (!deleted?.doctor_id || String(deleted.doctor_id) !== String(docId)) return;
          if (!deleted?.consultation_id) return;
          setConsultations((prev) => prev.filter((c) => c.consultation_id !== deleted.consultation_id));
        }
      )
      .subscribe();

    consultationsChannelRef.current = channel;
  };

  const fetchConsultations = async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.email) { Alert.alert("Error", "You must be logged in"); return; }

      const { data: doctor, error: doctorError } = await supabase
        .from("doctors").select("id, name").eq("email", session.user.email).single();
      if (doctorError || !doctor) { Alert.alert("Error", "Doctor profile not found"); return; }

      setDoctorName(doctor.name);
      setDoctorId(doctor.id);

      const { data: consultationsData, error: consultationsError } = await supabase
        .from("consultations").select("*").eq("doctor_id", doctor.id)
        .order("scheduled_date", { ascending: false });
      if (consultationsError) throw consultationsError;
      if (!consultationsData || consultationsData.length === 0) { setConsultations([]); return; }

      const patientIds = [...new Set(consultationsData.map((c) => c.patient_id))];
      const { data: usersData } = await supabase
        .from("users").select("user_id, name, email, age, gender, medical_history")
        .in("user_id", patientIds);

      const usersMap = new Map();
      if (usersData) usersData.forEach((u) => usersMap.set(u.user_id, u));

      const formatted: Consultation[] = consultationsData.map((c: any) => {
        const u = usersMap.get(c.patient_id);
        return {
          consultation_id: c.consultation_id,
          patient_name: u?.name || "Unknown Patient",
          patient_email: u?.email || "No email",
          patient_age: u?.age || null,
          patient_gender: u?.gender || null,
          patient_id: c.patient_id,
          scheduled_date: c.scheduled_date,
          created_at: c.created_at,
          consultation_type: c.consultation_type,
          status: c.status,
          payment_status: c.payment_status || "pending",
          symptoms: c.symptoms || "Not specified",
          medical_notes: c.medical_notes || null,
          medical_history: u?.medical_history || null,
          duration_minutes: c.duration_minutes,
          amount: c.amount,
          diagnosis: c.diagnosis || null,
          doctor_notes: c.doctor_notes || null,
          is_urgent: c.is_urgent || false,
        };
      });

      setConsultations(formatted);
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to load appointments");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filterConsultations = () => {
    const now = new Date();
    let filtered: Consultation[] = [];
    switch (activeTab) {
      case "upcoming":
        filtered = consultations.filter(
          (c) => {
            if (c.status !== "pending" && c.status !== "confirmed") return false;
            // Keep urgent pending requests visible even if scheduled time drifts slightly behind now.
            if (c.is_urgent && c.status === "pending") return true;
            return new Date(c.scheduled_date) >= now;
          }
        );
        filtered.sort((a, b) => {
          if (a.is_urgent && !b.is_urgent) return -1;
          if (!a.is_urgent && b.is_urgent) return 1;
          return new Date(b.created_at || b.scheduled_date).getTime() - new Date(a.created_at || a.scheduled_date).getTime();
        });
        break;
      case "completed":
        filtered = consultations.filter((c) => c.status === "completed");
        filtered.sort((a, b) => new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime());
        break;
      case "cancelled":
        filtered = consultations.filter((c) => c.status === "cancelled");
        filtered.sort((a, b) => new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime());
        break;
    }
    setFilteredConsultations(filtered);
  };

  const onRefresh = () => { setRefreshing(true); fetchConsultations(); };

  const toggleSelection = (consultationId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(consultationId)) next.delete(consultationId);
      else next.add(consultationId);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const deleteSelectedLocal = () => {
    if (selectedIds.size === 0) {
      Alert.alert("No Selection", "Select at least one appointment to delete.");
      return;
    }

    Alert.alert(
      "Delete Selected",
      `Delete ${selectedIds.size} selected appointment(s) from this view?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            setConsultations((prev) => prev.filter((c) => !selectedIds.has(c.consultation_id)));
            clearSelection();
          },
        },
      ]
    );
  };

  const handleConsultationPress = (consultation: Consultation) => {
    setSelectedConsultation(consultation);
    setDiagnosis(consultation.diagnosis || "");
    setNotes(consultation.doctor_notes || "");
    setModalVisible(true);
  };

  const updateConsultationStatus = async (consultationId: string, newStatus: string) => {
    if (!selectedConsultation) return;
    try {
      setActionLoading(true);
      const { error } = await supabase
        .from("consultations")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("consultation_id", consultationId);
      if (error) throw error;

      // Cancel other pending urgent requests for same patient+time
      if (newStatus === "confirmed" && selectedConsultation.is_urgent) {
        await supabase
          .from("consultations")
          .update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("patient_id", selectedConsultation.patient_id)
          .eq("scheduled_date", selectedConsultation.scheduled_date)
          .eq("status", "pending").eq("is_urgent", true)
          .neq("consultation_id", consultationId);
      }

      Alert.alert("Success", newStatus === "confirmed"
        ? "Consultation confirmed. Patient can now complete payment."
        : "Consultation cancelled.");
      setModalVisible(false);
      fetchConsultations();
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update status");
    } finally {
      setActionLoading(false);
    }
  };

  const completeConsultation = async () => {
    if (!selectedConsultation) return;
    if (!diagnosis.trim()) { Alert.alert("Required", "Please enter a diagnosis before completing."); return; }
    if (selectedConsultation.payment_status !== "paid") {
      Alert.alert("Payment Required", "Patient must complete payment before marking as completed.");
      return;
    }
    try {
      setActionLoading(true);
      const { error } = await supabase
        .from("consultations")
        .update({
          status: "completed",
          diagnosis: diagnosis.trim(),
          doctor_notes: notes.trim() || null,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("consultation_id", selectedConsultation.consultation_id);
      if (error) throw error;
      Alert.alert("Success", "Consultation completed.", [
        { text: "OK", onPress: () => { setModalVisible(false); setDiagnosis(""); setNotes(""); fetchConsultations(); } },
      ]);
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to complete consultation");
    } finally {
      setActionLoading(false);
    }
  };

  // Access gate — time validation commented out for testing
  const isConsultationActive = (consultation: Consultation): boolean => {
    if (consultation.status !== "confirmed" || consultation.payment_status !== "paid") return false;

    // TIME VALIDATION — Uncomment for production:
    // const now = new Date();
    // const scheduledTime = new Date(consultation.scheduled_date);
    // const endTime = new Date(scheduledTime.getTime() + consultation.duration_minutes * 60000);
    // const accessStartTime = new Date(scheduledTime.getTime() - 5 * 60000);
    // return now >= accessStartTime && now <= endTime;

    return true;
  };

  const handleChatPress = (consultation: Consultation) => {
    if (!isConsultationActive(consultation)) {
      Alert.alert("Not Available", "Chat is available during the consultation window (5 min before to end).");
      return;
    }
    setActiveConsultation(consultation);
    setChatModalVisible(true);
  };

  const handleVideoPress = (consultation: Consultation) => {
    if (!isConsultationActive(consultation)) {
      Alert.alert("Not Available", "Video is available during the consultation window.");
      return;
    }
    setActiveConsultation(consultation);
    setMeetingModalVisible(true);
  };

  const handleAcceptUrgent = async (consultationId: string) => {
    try {
      const { error } = await supabase
        .from("consultations")
        .update({ status: "confirmed", updated_at: new Date().toISOString() })
        .eq("consultation_id", consultationId);
      if (error) throw error;
      setUrgentToastVisible(false);
      setUrgentToastData(null);
      Alert.alert("Accepted", "Urgent request accepted. Patient has been notified.");
      fetchConsultations();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to accept request");
    }
  };

  const formatDate = (d: string) => {
    const date = new Date(d);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow";
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const formatTime = (d: string) =>
    new Date(d).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  const getStatusColor = (status: string, isUrgent?: boolean | null) => {
    switch (status) {
      case "pending": return isUrgent ? "#DC2626" : "#F59E0B";
      case "confirmed": return "#3B82F6";
      case "completed": return "#10B981";
      case "cancelled": return "#EF4444";
      default: return "#6B7280";
    }
  };

  const getPaymentColor = (s: string) => {
    switch (s) { case "paid": return "#10B981"; case "pending": return "#F59E0B"; default: return "#EF4444"; }
  };

  const getStatusLabel = (status: string, isUrgent?: boolean | null) => {
    switch (status) {
      case "pending": return isUrgent ? "Urgent Pending" : "Pending";
      case "confirmed": return "Confirmed";
      case "completed": return "Completed";
      case "cancelled": return "Cancelled";
      default: return status;
    }
  };

  const formatMedicalHistory = (history: MedicalHistory | null) => {
    if (!history) return null;
    const parts: string[] = [];
    if (typeof history.age === "number") parts.push(`Age: ${history.age}`);
    if (typeof history.weight === "number") parts.push(`Weight: ${history.weight} kg`);
    if (history.gender) parts.push(`Gender: ${history.gender}`);
    if (Array.isArray(history.diseases) && history.diseases.length > 0)
      parts.push(`Conditions: ${history.diseases.join(", ")}`);
    if (history.disease_medicines && Object.keys(history.disease_medicines).length > 0) {
      const meds = Object.entries(history.disease_medicines).map(([c, m]) => `${c}: ${m}`).join("; ");
      parts.push(`Medicines: ${meds}`);
    }
    return parts.length > 0 ? parts.join("\n") : null;
  };

  const getTypeIcon = (type: string): keyof typeof Ionicons.glyphMap => {
    const { isVideo, isChat, isInPerson } = consultationType(type);
    if (isVideo) return "videocam";
    if (isChat) return "chatbubbles";
    if (isInPerson) return "location";
    return "medical";
  };

  const renderConsultationCard = ({ item }: { item: Consultation }) => {
    const isActive = isConsultationActive(item);
    const shouldShowAccess = item.status === "confirmed" && item.payment_status === "paid";
    const { isVideo, isChat, isInPerson } = consultationType(item.consultation_type);
    const isSelected = selectedIds.has(item.consultation_id);

    return (
      <TouchableOpacity
        style={[
          styles.appointmentCard,
          item.is_urgent && styles.urgentCard,
          selectionMode && isSelected && styles.selectedAppointmentCard,
        ]}
        onPress={() => {
          if (selectionMode) toggleSelection(item.consultation_id);
          else handleConsultationPress(item);
        }}
        activeOpacity={0.75}
      >
        {/* Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.patientInfo}>
            <View style={[styles.avatar, { backgroundColor: item.is_urgent ? "#DC2626" : colors.primary }]}>
              <Ionicons name={item.is_urgent ? "alert" : "person"} size={22} color="#FFFFFF" />
            </View>
            <View style={styles.patientDetails}>
              <Text style={styles.patientName}>{item.patient_name}</Text>
              <View style={styles.dateRow}>
                <Ionicons name="calendar-outline" size={13} color="#9CA3AF" />
                <Text style={styles.dateText}>{formatDate(item.scheduled_date)}</Text>
                <Text style={styles.dateSep}>·</Text>
                <Text style={styles.dateText}>{formatTime(item.scheduled_date)}</Text>
              </View>
            </View>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status, item.is_urgent) + "18" }]}>
            <Text style={[styles.statusText, { color: getStatusColor(item.status, item.is_urgent) }]}>
              {getStatusLabel(item.status, item.is_urgent)}
            </Text>
          </View>
        </View>

        {selectionMode && (
          <TouchableOpacity
            style={[styles.selectionCheck, isSelected && styles.selectionCheckSelected]}
            onPress={() => toggleSelection(item.consultation_id)}
          >
            {isSelected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
          </TouchableOpacity>
        )}

        {/* Urgent banner */}
        {item.is_urgent && (
          <View style={styles.urgentBanner}>
            <Ionicons name="alert-circle" size={15} color="#DC2626" />
            <Text style={styles.urgentBannerText}>URGENT REQUEST</Text>
          </View>
        )}

        {/* Info chips */}
        <View style={styles.infoChips}>
          <View style={styles.chip}>
            <Ionicons name={getTypeIcon(item.consultation_type)} size={13} color={colors.primary} />
            <Text style={styles.chipText}>{item.consultation_type}</Text>
          </View>
          <View style={styles.chip}>
            <Ionicons name="hourglass-outline" size={13} color="#6B7280" />
            <Text style={styles.chipText}>{item.duration_minutes} min</Text>
          </View>
          {item.amount ? (
            <View style={styles.chip}>
              <Ionicons name="cash-outline" size={13} color="#6B7280" />
              <Text style={styles.chipText}>PKR {item.amount}</Text>
            </View>
          ) : null}
        </View>

        {/* Payment badge */}
        {(item.status === "pending" || item.status === "confirmed") && (
          <View style={styles.paymentRow}>
            <View style={[styles.paymentBadge, { backgroundColor: getPaymentColor(item.payment_status) + "18" }]}>
              <Ionicons
                name={item.payment_status === "paid" ? "checkmark-circle" : "time-outline"}
                size={13} color={getPaymentColor(item.payment_status)}
              />
              <Text style={[styles.paymentText, { color: getPaymentColor(item.payment_status) }]}>
                Payment: {item.payment_status}
              </Text>
            </View>
          </View>
        )}

        {/* Access buttons — shown only when confirmed + paid */}
        {shouldShowAccess && !selectionMode && (
          <View style={styles.accessSection}>
            {isActive && (
              <View style={styles.activePill}>
                <View style={styles.activeDot} />
                <Text style={styles.activeText}>Session Active</Text>
              </View>
            )}

            <View style={styles.actionBtns}>
              {/* Chat — only for chat/online consultations */}
              {isChat && !isVideo && (
                <TouchableOpacity
                  style={[styles.actionBtn, styles.chatBtn, !isActive && styles.actionBtnDisabled]}
                  onPress={() => handleChatPress(item)}
                  disabled={!isActive}
                >
                  <Ionicons name="chatbubbles" size={15} color={isActive ? "#FFFFFF" : "#9CA3AF"} />
                  <Text style={[styles.actionBtnText, !isActive && styles.actionBtnTextDisabled]}>Chat</Text>
                </TouchableOpacity>
              )}

              {/* Video — ONLY for Video type */}
              {isVideo && (
                <TouchableOpacity
                  style={[styles.actionBtn, styles.videoBtn, !isActive && styles.actionBtnDisabled]}
                  onPress={() => handleVideoPress(item)}
                  disabled={!isActive}
                >
                  <Ionicons name="videocam" size={15} color={isActive ? "#FFFFFF" : "#9CA3AF"} />
                  <Text style={[styles.actionBtnText, !isActive && styles.actionBtnTextDisabled]}>Video</Text>
                </TouchableOpacity>
              )}

              {/* In-person — no digital buttons */}
              {isInPerson && (
                <View style={styles.inPersonNote}>
                  <Ionicons name="location-outline" size={14} color="#6B7280" />
                  <Text style={styles.inPersonNoteText}>In-person visit — no digital access needed</Text>
                </View>
              )}
            </View>

            {!isActive && !isInPerson && (
              <Text style={styles.notActiveHint}>Buttons enabled once session time is reached</Text>
            )}
          </View>
        )}

        {/* Symptoms */}
        {item.symptoms && (
          <View style={styles.symptomsBox}>
            <Text style={styles.symptomsLabel}>Health Concerns</Text>
            <Text style={styles.symptomsText} numberOfLines={2}>{item.symptoms}</Text>
          </View>
        )}

        {/* Footer */}
        {!selectionMode && (
          <View style={styles.cardFooter}>
            <TouchableOpacity style={styles.detailsBtn} onPress={() => handleConsultationPress(item)}>
              <Text style={styles.detailsBtnText}>View Details</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading && consultations.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading Appointments...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
     <SafeAreaView style={[styles.container, { paddingBottom: TAB_BAR_HEIGHT }]} edges={['top']}>
    <StatusBar barStyle="dark-content" backgroundColor="#ffff" />
      <View style={styles.container}>

        {/* Urgent Toast — real-time notification */}
        {urgentToastVisible && urgentToastData && (
          <TouchableOpacity
            style={styles.urgentToast}
            activeOpacity={0.92}
            onPress={() => {
              setUrgentToastVisible(false);
              if (urgentToastData.consultation_id) handleAcceptUrgent(urgentToastData.consultation_id);
            }}
          >
            <View style={styles.urgentToastIcon}>
              <Ionicons name="alert-circle" size={24} color="#FFFFFF" />
            </View>
            <View style={styles.urgentToastContent}>
              <Text style={styles.urgentToastTitle}>🚨 Urgent Request</Text>
              <Text style={styles.urgentToastBody}>
                {urgentToastData.patient_name} · {urgentToastData.consultation_type}
              </Text>
              <Text style={styles.urgentToastSub}>Tap to accept · PKR {urgentToastData.amount}</Text>
            </View>
            <TouchableOpacity
              style={styles.urgentToastDismiss}
              onPress={() => { setUrgentToastVisible(false); setUrgentToastData(null); }}
            >
              <Ionicons name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </TouchableOpacity>
        )}

        {/* Header */}
        <Header/>    
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Appointments</Text>
            <Text style={styles.headerSub}>
              {filteredConsultations.length} {activeTab} consultation{filteredConsultations.length !== 1 ? "s" : ""}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {/* <TouchableOpacity
              style={[styles.selectBtn, selectionMode && styles.selectBtnActive]}
              onPress={() => {
                if (selectionMode) clearSelection();
                else setSelectionMode(true);
              }}
            > */}
              {/* <Ionicons name="checkbox-outline" size={16} color={selectionMode ? "#FFFFFF" : colors.primary} /> */}
              {/* <Text style={[styles.selectBtnText, selectionMode && styles.selectBtnTextActive]}>
                {selectionMode ? "Cancel" : "Select to delete"}
              </Text> */}
            {/* </TouchableOpacity> */}
            {/* <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh} disabled={refreshing}>
              <Ionicons name="refresh" size={19} color={refreshing ? "#D1D5DB" : colors.primary} />
            </TouchableOpacity> */}
          </View>
        </View>

        {selectionMode && (
          <View style={styles.selectionBar}>
            <Text style={styles.selectionCount}>{selectedIds.size} selected</Text>
            <TouchableOpacity style={styles.deleteSelectedBtn} onPress={deleteSelectedLocal}>
              <Ionicons name="trash-outline" size={15} color="#FFFFFF" />
              <Text style={styles.deleteSelectedBtnText}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          {(["upcoming", "completed", "cancelled"] as TabType[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.activeTab]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {filteredConsultations.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={60} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No {activeTab} appointments</Text>
            <Text style={styles.emptySub}>
              {activeTab === "upcoming" ? "New appointments will appear here" : `No ${activeTab} consultations yet`}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredConsultations}
            renderItem={renderConsultationCard}
            keyExtractor={(item) => item.consultation_id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          />
        )}

        {/* Details Modal — for BOTH regular and urgent */}
        <Modal animationType="slide" transparent visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleRow}>
                  {selectedConsultation?.is_urgent && (
                    <View style={styles.urgentModalBadge}>
                      <Ionicons name="alert-circle" size={14} color="#DC2626" />
                      <Text style={styles.urgentModalBadgeText}>URGENT</Text>
                    </View>
                  )}
                  <Text style={styles.modalTitle}>Consultation Details</Text>
                </View>
                <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {selectedConsultation && (
                  <>
                    {/* Patient Info */}
                    <View style={styles.infoCard}>
                      <Text style={styles.cardTitle}>Patient Information</Text>
                      {[
                        ["Name", selectedConsultation.patient_name],
                        ["Email", selectedConsultation.patient_email],
                        selectedConsultation.patient_age ? ["Age", `${selectedConsultation.patient_age} yrs`] : null,
                        selectedConsultation.patient_gender ? ["Gender", selectedConsultation.patient_gender] : null,
                      ]
                        .filter((row): row is [string, string] => Boolean(row))
                        .map(([label, value]) => (
                        <View key={label as string} style={styles.infoRow}>
                          <Text style={styles.infoLabel}>{label}</Text>
                          <Text style={styles.infoValue}>{value}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Appointment Info */}
                    <View style={styles.infoCard}>
                      <Text style={styles.cardTitle}>Appointment Details</Text>
                      {[
                        ["Date", `${formatDate(selectedConsultation.scheduled_date)} at ${formatTime(selectedConsultation.scheduled_date)}`],
                        ["Type", selectedConsultation.consultation_type],
                        ["Duration", `${selectedConsultation.duration_minutes} minutes`],
                        ["Fee", `PKR ${selectedConsultation.amount}`],
                      ].map(([label, value]) => (
                        <View key={label as string} style={styles.infoRow}>
                          <Text style={styles.infoLabel}>{label}</Text>
                          <Text style={styles.infoValue}>{value}</Text>
                        </View>
                      ))}
                      <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Payment</Text>
                        <View style={[styles.paymentPill, { backgroundColor: getPaymentColor(selectedConsultation.payment_status) + "18" }]}>
                          <Text style={[styles.paymentPillText, { color: getPaymentColor(selectedConsultation.payment_status) }]}>
                            {selectedConsultation.payment_status}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Health Concerns */}
                    <View style={styles.infoCard}>
                      <Text style={styles.cardTitle}>Health Concerns</Text>
                      <Text style={styles.detailText}>{selectedConsultation.symptoms}</Text>
                    </View>

                    {selectedConsultation.medical_notes && (
                      <View style={styles.infoCard}>
                        <Text style={styles.cardTitle}>Medical Notes</Text>
                        <Text style={styles.detailText}>{selectedConsultation.medical_notes}</Text>
                      </View>
                    )}

                    {formatMedicalHistory(selectedConsultation.medical_history) && (
                      <View style={styles.infoCard}>
                        <Text style={styles.cardTitle}>Medical History</Text>
                        <Text style={styles.detailText}>{formatMedicalHistory(selectedConsultation.medical_history)}</Text>
                      </View>
                    )}

                    {/* Actions for pending/confirmed — works for BOTH regular & urgent */}
                    {(selectedConsultation.status === "pending" || selectedConsultation.status === "confirmed") && (
                      <>
                        <View style={styles.inputSection}>
                          <Text style={styles.inputLabel}>Diagnosis *</Text>
                          <TextInput
                            style={styles.textArea}
                            placeholder="Enter diagnosis..."
                            value={diagnosis}
                            onChangeText={setDiagnosis}
                            multiline
                            numberOfLines={4}
                            placeholderTextColor="#9CA3AF"
                          />
                        </View>
                        <View style={styles.inputSection}>
                          <Text style={styles.inputLabel}>Doctor's Notes (optional)</Text>
                          <TextInput
                            style={styles.textArea}
                            placeholder="Additional notes..."
                            value={notes}
                            onChangeText={setNotes}
                            multiline
                            numberOfLines={3}
                            placeholderTextColor="#9CA3AF"
                          />
                        </View>

                        {selectedConsultation.payment_status !== "paid" && (
                          <View style={styles.warningBox}>
                            <Ionicons name="warning-outline" size={17} color="#F59E0B" />
                            <Text style={styles.warningText}>
                              Patient must complete payment before the consultation can be marked as completed.
                            </Text>
                          </View>
                        )}

                        <View style={styles.modalActions}>
                          {selectedConsultation.status === "pending" && (
                            <TouchableOpacity
                              style={[styles.modalActionBtn, styles.confirmModalBtn, actionLoading && styles.disabledBtn]}
                              onPress={() => updateConsultationStatus(selectedConsultation.consultation_id, "confirmed")}
                              disabled={actionLoading}
                            >
                              {actionLoading ? <ActivityIndicator size="small" color="#fff" /> : (
                                <>
                                  <Ionicons name="checkmark-circle" size={18} color="#fff" />
                                  <Text style={styles.modalActionBtnText}>Confirm</Text>
                                </>
                              )}
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={[
                              styles.modalActionBtn, styles.completeModalBtn,
                              (actionLoading || selectedConsultation.payment_status !== "paid") && styles.disabledBtn,
                            ]}
                            onPress={completeConsultation}
                            disabled={actionLoading || selectedConsultation.payment_status !== "paid"}
                          >
                            {actionLoading ? <ActivityIndicator size="small" color="#fff" /> : (
                              <>
                                <Ionicons name="checkmark-done" size={18} color="#fff" />
                                <Text style={styles.modalActionBtnText}>Complete</Text>
                              </>
                            )}
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.modalActionBtn, styles.cancelModalBtn, actionLoading && styles.disabledBtn]}
                            onPress={() =>
                              Alert.alert("Cancel Consultation", "Are you sure?", [
                                { text: "No", style: "cancel" },
                                { text: "Yes, Cancel", style: "destructive", onPress: () => updateConsultationStatus(selectedConsultation.consultation_id, "cancelled") },
                              ])
                            }
                            disabled={actionLoading}
                          >
                            {actionLoading ? <ActivityIndicator size="small" color="#fff" /> : (
                              <>
                                <Ionicons name="close-circle" size={18} color="#fff" />
                                <Text style={styles.modalActionBtnText}>Cancel</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      </>
                    )}

                    {/* Completed state */}
                    {selectedConsultation.status === "completed" && (
                      <>
                        {selectedConsultation.diagnosis && (
                          <View style={styles.infoCard}>
                            <Text style={styles.cardTitle}>Diagnosis</Text>
                            <Text style={styles.detailText}>{selectedConsultation.diagnosis}</Text>
                          </View>
                        )}
                        {selectedConsultation.doctor_notes && (
                          <View style={styles.infoCard}>
                            <Text style={styles.cardTitle}>Doctor's Notes</Text>
                            <Text style={styles.detailText}>{selectedConsultation.doctor_notes}</Text>
                          </View>
                        )}
                      </>
                    )}
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Chat Modal */}
        <Modal visible={chatModalVisible} animationType="slide" onRequestClose={() => setChatModalVisible(false)}>
          {activeConsultation && (
            <ConsultationChat
              consultationId={activeConsultation.consultation_id}
              userId={doctorId}
              userEmail={activeConsultation.patient_email}
              userType="doctor"
              userName={doctorName}
              durationMinutes={activeConsultation.duration_minutes}
              scheduledDate={activeConsultation.scheduled_date}
              onClose={() => setChatModalVisible(false)}
            />
          )}
        </Modal>

        {/* Video Modal */}
        <Modal visible={meetingModalVisible} animationType="slide" onRequestClose={() => setMeetingModalVisible(false)}>
          {activeConsultation && (
            <ConsultationMeeting
              consultationId={activeConsultation.consultation_id}
              userType="doctor"
              durationMinutes={activeConsultation.duration_minutes}
              scheduledDate={activeConsultation.scheduled_date}
              onClose={() => setMeetingModalVisible(false)}
            />
          )}
        </Modal>
      </View>
    </SafeAreaView>
  );
};

export default Appointments;

const styles = StyleSheet.create({
   safeArea: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1,backgroundColor: '#fff' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 15, fontFamily: fonts.poppinsMedium, color: "#6B7280" },

  urgentToast: {
    position: "absolute",
    top: Platform.OS === "ios" ? 10 : 8,
    left: 16, right: 16, zIndex: 999,
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#DC2626", borderRadius: 14,
    padding: 14, gap: 12,
    shadowColor: "#DC2626", shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35, shadowRadius: 12, elevation: 12,
  },
  urgentToastIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center", alignItems: "center",
  },
  urgentToastContent: { flex: 1 },
  urgentToastTitle: { fontSize: 14, fontFamily: fonts.poppinsBold, color: "#FFFFFF" },
  urgentToastBody: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "rgba(255,255,255,0.9)", marginTop: 2 },
  urgentToastSub: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "rgba(255,255,255,0.7)", marginTop: 2 },
  urgentToastDismiss: { padding: 4 },

  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 5, paddingBottom: 10, paddingHorizontal: 22 },
  headerTitle: { fontSize: 18, fontFamily: fonts.poppinsBold, color: "#0c0c0d" },
  headerSub: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#0c0c0d", marginTop: 2 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8, marginleft: 8 },
  selectBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, height: 38, borderRadius: 19,
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB",
  },
  selectBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  selectBtnText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: colors.primary },
  selectBtnTextActive: { color: "#FFFFFF" },
  refreshBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
  },
  selectionBar: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: "#FFFFFF", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
    borderWidth: 1, borderColor: "#E5E7EB",
  },
  selectionCount: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  deleteSelectedBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#DC2626", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  deleteSelectedBtnText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },

  tabsContainer: {
    flexDirection: "row", backgroundColor: "#FFFFFF", borderRadius: 12, marginLeft: 16, marginRight: 16,    
    padding: 4, marginBottom: 18,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 10 },
  activeTab: { backgroundColor: colors.primary },
  tabText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  activeTabText: { color: "#FFFFFF" },
  listContent: { paddingBottom: 100 },

  appointmentCard: {
    backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, margin: 14,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  selectedAppointmentCard: { borderWidth: 2, borderColor: colors.primary },
  urgentCard: { borderWidth: 2, borderColor: "#EF4444", backgroundColor: "#FFFBFB" },
  selectionCheck: {
    position: "absolute", top: 10, right: 10, zIndex: 2,
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: "#9CA3AF", backgroundColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
  },
  selectionCheckSelected: { backgroundColor: colors.primary, borderColor: colors.primary },

  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 },
  patientInfo: { flexDirection: "row", alignItems: "center", flex: 1, gap: 10 },
  avatar: { width: 46, height: 46, borderRadius: 23, justifyContent: "center", alignItems: "center" },
  patientDetails: { flex: 1 },
  patientName: { fontSize: 15, fontFamily: fonts.poppinsBold, color: colors.text },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  dateText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#9CA3AF" },
  dateSep: { fontSize: 12, color: "#D1D5DB" },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  statusText: { fontSize: 11, fontFamily: fonts.poppinsBold },

  urgentBanner: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#FEE2E2", borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 10,
    borderLeftWidth: 3, borderLeftColor: "#DC2626",
  },
  urgentBannerText: { fontSize: 12, fontFamily: fonts.poppinsBold, color: "#DC2626", letterSpacing: 0.5 },

  infoChips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "#F3F4F6", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  chipText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280" },

  paymentRow: { marginBottom: 10 },
  paymentBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, alignSelf: "flex-start",
  },
  paymentText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold },

  accessSection: { marginBottom: 10 },
  activePill: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#10B981" },
  activeText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#065F46" },

  actionBtns: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10,
  },
  chatBtn: { backgroundColor: "#16A34A" },
  videoBtn: { backgroundColor: "#16A34A" },
  actionBtnDisabled: { backgroundColor: "#F3F4F6" },
  actionBtnText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
  actionBtnTextDisabled: { color: "#9CA3AF" },

  inPersonNote: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "#F3F4F6", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10,
  },
  inPersonNoteText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280", flex: 1 },
  notActiveHint: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#9CA3AF", marginTop: 6, textAlign: "center" },

  symptomsBox: { backgroundColor: "#F9FAFB", borderRadius: 8, padding: 10, marginBottom: 10 },
  symptomsLabel: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF", marginBottom: 3 },
  symptomsText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: colors.text },

  cardFooter: { borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 10 },
  detailsBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  detailsBtnText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary },

  emptyContainer: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF", marginTop: 16 },
  emptySub: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", marginTop: 6, textAlign: "center" },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: "92%",
    paddingBottom: Platform.OS === "ios" ? 36 : 20,
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  modalTitleRow: { flex: 1, gap: 6 },
  urgentModalBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#FEE2E2", paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, alignSelf: "flex-start", marginBottom: 4,
  },
  urgentModalBadgeText: { fontSize: 11, fontFamily: fonts.poppinsBold, color: "#DC2626" },
  modalTitle: { fontSize: 19, fontFamily: fonts.poppinsBold, color: colors.text },
  closeBtn: { padding: 4 },

  infoCard: { backgroundColor: "#F9FAFB", padding: 14, borderRadius: 12, marginBottom: 14, borderWidth: 1, borderColor: "#E5E7EB" },
  cardTitle: { fontSize: 13, fontFamily: fonts.poppinsBold, color: colors.text, marginBottom: 10 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 7 },
  infoLabel: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#9CA3AF", flex: 1 },
  infoValue: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text, flex: 2, textAlign: "right" },
  paymentPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  paymentPillText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold },
  detailText: { fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text, lineHeight: 21 },

  inputSection: { marginBottom: 14 },
  inputLabel: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text, marginBottom: 7 },
  textArea: {
    backgroundColor: "#F9FAFB", borderRadius: 12, padding: 12,
    fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text,
    textAlignVertical: "top", borderWidth: 1.5, borderColor: "#E5E7EB", minHeight: 90,
  },
  warningBox: {
    flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: "#FFFBEB", padding: 12, borderRadius: 10, marginBottom: 14,
    borderWidth: 1, borderColor: "#FCD34D",
  },
  warningText: { flex: 1, fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#92400E", lineHeight: 18 },

  modalActions: { flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 8 },
  modalActionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 5, paddingVertical: 13, borderRadius: 12,
    marginBottom: 44,
  },
  confirmModalBtn: { backgroundColor: "#3B82F6" },
  completeModalBtn: { backgroundColor: "#10B981" },
  cancelModalBtn: { backgroundColor: "#EF4444" },
  disabledBtn: { opacity: 0.45 },
  modalActionBtnText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
});