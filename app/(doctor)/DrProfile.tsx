import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../supabase";
import { colors, fonts } from "@/constants/colors";
import CustomButton from "@/components/CustomButton";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";

// ── Types ─────────────────────────────────────────────────────────────────────
interface DoctorData {
  id: string;
  name: string;
  email: string;
  mobile_number: string;
  city: string;
  area?: string;
  clinic_name?: string;
  speciality: string;
  pmdcnumber: string;
  gender: string;
  created_at: string;
  working_hours?: Record<string, { start_time: string; end_time: string; slot_duration?: number }> | null;
}

interface AvailabilityRow {
  id: string;
  day_of_week: number;
  start_time: string;   
  end_time: string;
  slot_duration: number;
  is_active: boolean;
}


const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];


const to12h = (t: string): string => {
  if (!t) return "—";
  const parts = t.split(":");
  const h = parseInt(parts[0], 10);
  const m = parts[1] ?? "00";
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${m} ${period}`;
};

const slotsPerDay = (start: string, end: string, duration: number): number => {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const total = (eh * 60 + em) - (sh * 60 + sm);
  return total > 0 ? Math.floor(total / duration) : 0;
};

// ── Component ─────────────────────────────────────────────────────────────────
const DrProfile = () => {
  const [doctorData, setDoctorData] = useState<DoctorData | null>(null);
  const [availability, setAvailability] = useState<AvailabilityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDoctorProfile = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        Alert.alert("Error", "Please login again");
        router.replace("/sign-in");
        return;
      }

      // Fetch doctor profile
      const { data: byIdData, error: byIdError } = await supabase
        .from("doctors")
        .select("*")
        .eq("id", user.id)
        .single();

      const needsEmailFallback = byIdError?.code === "PGRST116";
      const { data, error } = needsEmailFallback
        ? await supabase.from("doctors").select("*").eq("email", user.email).single()
        : { data: byIdData, error: byIdError };

      if (error || !data) {
        Alert.alert("Error", "Failed to load profile data");
        return;
      }

      setDoctorData(data as DoctorData);

      const { data: avData, error: avError } = await supabase
        .from("doctor_availability")
        .select("id, day_of_week, start_time, end_time, slot_duration, is_active")
        .eq("doctor_id", data.id)
        .eq("is_active", true)
        .order("day_of_week", { ascending: true });

      if (!avError && avData) {
        setAvailability(
          avData.map((r: any) => ({
            ...r,
            day_of_week: Number(r.day_of_week),
            slot_duration: Number(r.slot_duration),
          }))
        );
      }
    } catch (err) {
      console.error("Unexpected error:", err);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchDoctorProfile(); }, []);
  useFocusEffect(React.useCallback(() => { fetchDoctorProfile(); }, []));

  const onRefresh = () => { setRefreshing(true); fetchDoctorProfile(); };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading Profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!doctorData) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.primary} />
          <Text style={styles.errorText}>No profile data found</Text>
          <CustomButton title="Retry" onPress={fetchDoctorProfile} />
        </View>
      </SafeAreaView>
    );
  }

  const activeDays = availability.filter((r) => r.is_active);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={48} color={colors.white} />
            </View>
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={24} color="#047857" />
            </View>
          </View>
          <Text style={styles.doctorName}>Dr. {doctorData.name}</Text>
          <Text style={styles.speciality}>{doctorData.speciality}</Text>
          <View style={styles.pmdcContainer}>
            <Ionicons name="shield-checkmark" size={16} color="#047857" />
            <Text style={styles.pmdcText}>PMDC: {doctorData.pmdcnumber}</Text>
          </View>
        </View>

        <View style={styles.cardsContainer}>
          {/* ── Contact Info ── */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="mail-outline" size={24} color={colors.primary} />
              <Text style={styles.cardTitle}>Contact Information</Text>
            </View>
            <View style={styles.cardContent}>
              <InfoRow icon="mail" label="Email" value={doctorData.email} />
              <InfoRow icon="call" label="Mobile" value={doctorData.mobile_number} />
              <InfoRow icon="location" label="City" value={doctorData.city} />
              <InfoRow icon="map" label="Area" value={doctorData.area || "—"} />
              <InfoRow icon="business" label="Clinic" value={doctorData.clinic_name || "—"} />
            </View>
          </View>

          {/* ── Personal Info ── */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="person-outline" size={24} color={colors.primary} />
              <Text style={styles.cardTitle}>Personal Information</Text>
            </View>
            <View style={styles.cardContent}>
              <InfoRow icon="male-female" label="Gender" value={doctorData.gender} />
              <InfoRow icon="shield-checkmark" label="PMDC Number" value={doctorData.pmdcnumber || "—"} />
              <InfoRow
                icon="calendar"
                label="Member Since"
                value={new Date(doctorData.created_at).toLocaleDateString("en-US", {
                  year: "numeric", month: "long", day: "numeric",
                })}
              />
            </View>
          </View>

          {/* ── Weekly Schedule ── */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="calendar-outline" size={24} color={colors.primary} />
              <Text style={styles.cardTitle}>Weekly Schedule</Text>
            </View>

            {/* Day overview pills */}
            <View style={styles.dayPillRow}>
              {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                const active = activeDays.some((r) => r.day_of_week === d);
                return (
                  <View
                    key={d}
                    style={[styles.dayPill, active ? styles.dayPillActive : styles.dayPillOff]}
                  >
                    <Text style={[styles.dayPillText, active && styles.dayPillTextActive]}>
                      {DAY_NAMES[d]}
                    </Text>
                  </View>
                );
              })}
            </View>

            {activeDays.length === 0 ? (
              <View style={styles.noSchedule}>
                <Ionicons name="time-outline" size={28} color="#D1D5DB" />
                <Text style={styles.noScheduleText}>No schedule set yet</Text>
                <Text style={styles.noScheduleSub}>Tap "Edit Info" to add your working days</Text>
              </View>
            ) : (
              <View style={styles.scheduleList}>
                {activeDays
                  .sort((a, b) => a.day_of_week - b.day_of_week)
                  .map((row) => (
                    <View key={row.id} style={styles.scheduleRow}>
                      {/* Day label */}
                      <View style={styles.scheduleRowLeft}>
                        <View style={styles.scheduleDayBadge}>
                          <Text style={styles.scheduleDayText}>{DAY_NAMES[row.day_of_week]}</Text>
                        </View>
                        <Text style={styles.scheduleFullDay}>{FULL_DAY_NAMES[row.day_of_week]}</Text>
                      </View>
                      {/* Time + slots */}
                      <View style={styles.scheduleRowRight}>
                        <Text style={styles.scheduleTime}>
                          {to12h(row.start_time)} – {to12h(row.end_time)}
                        </Text>
                        <View style={styles.slotBadge}>
                          <Text style={styles.slotBadgeText}>
                            {slotsPerDay(row.start_time, row.end_time, row.slot_duration)} slots · {row.slot_duration} min
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
              </View>
            )}
          </View>
        </View>

        {/* ── Actions ── */}
        <View style={styles.actionsContainer}>
          <View style={styles.buttonWrapper}>
            <CustomButton title="Edit Info" onPress={() => router.push("/(doctor)/EditPersonalInfo")} />
          </View>
          <View style={styles.buttonWrapper}>
            <CustomButton
              title="Sign Out"
              variant="red"
              onPress={() =>
                Alert.alert("Sign Out", "Are you sure you want to sign out?", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Sign Out",
                    style: "destructive",
                    onPress: async () => {
                      await supabase.auth.signOut();
                      router.replace("/sign-in");
                    },
                  },
                ])
              }
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};


const InfoRow = ({ icon, label, value }: { icon: any; label: string; value: string }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLeft}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);


const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background_gradient },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 100 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 15, fontSize: 16, color: colors.text, fontFamily: fonts.poppinsMedium },
  errorContainer: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  errorText: { marginTop: 15, marginBottom: 20, fontSize: 18, color: colors.text, fontFamily: fonts.poppinsMedium },

  header: {
    alignItems: "center", paddingVertical: 30, paddingHorizontal: 20,
    backgroundColor: colors.white, borderBottomLeftRadius: 30, borderBottomRightRadius: 30,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5,
  },
  avatarContainer: { position: "relative", marginBottom: 15 },
  avatar: {
    width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primary,
    justifyContent: "center", alignItems: "center",
    borderWidth: 4, borderColor: colors.white,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 8,
  },
  verifiedBadge: { position: "absolute", bottom: 0, right: 0, backgroundColor: colors.white, borderRadius: 12, padding: 2 },
  doctorName: { fontSize: 26, fontFamily: fonts.poppinsBold, color: colors.text, marginBottom: 5 },
  speciality: { fontSize: 16, fontFamily: fonts.poppinsMedium, color: colors.primary, marginBottom: 10 },
  pmdcContainer: { flexDirection: "row", alignItems: "center", backgroundColor: "#F0FDF4", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6 },
  pmdcText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#047857" },

  cardsContainer: { paddingHorizontal: 20, paddingTop: 20, gap: 15 },
  card: {
    backgroundColor: colors.white, borderRadius: 16, marginTop: 4, padding: 20,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 15, gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  cardTitle: { fontSize: 18, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  cardContent: { gap: 12 },

  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
  infoLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  infoLabel: { fontSize: 14, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  infoValue: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.text, textAlign: "right", flex: 1 },

  // Day pills
  dayPillRow: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginBottom: 16 },
  dayPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayPillOff: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
  dayPillText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  dayPillTextActive: { color: "#fff" },

  // Schedule list
  noSchedule: { alignItems: "center", paddingVertical: 20, gap: 6 },
  noScheduleText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  noScheduleSub: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", textAlign: "center" },

  scheduleList: { gap: 10 },
  scheduleRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 12, paddingHorizontal: 14,
    backgroundColor: "#F9FAFB", borderRadius: 12, borderWidth: 1, borderColor: "#E5E7EB",
  },
  scheduleRowLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  scheduleDayBadge: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },
  scheduleDayText: { fontSize: 12, fontFamily: fonts.poppinsBold, color: "#fff" },
  scheduleFullDay: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  scheduleRowRight: { alignItems: "flex-end", gap: 4 },
  scheduleTime: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  slotBadge: { backgroundColor: "#EFF6FF", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  slotBadgeText: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#3B82F6" },

  actionsContainer: { flexDirection: "row", paddingHorizontal: 20, paddingTop: 24, gap: 15, marginBottom: 10 },
  buttonWrapper: { flex: 1 },
});

export default DrProfile;