import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  FlatList,
  ScrollView,
  Alert,
  ActivityIndicator,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { supabase } from "../../supabase";
import { colors, fonts } from "@/constants/colors";
import CustomButton from "@/components/CustomButton";
import CustomInput from "@/components/CustomInput";

const { height: H } = Dimensions.get("window");

// ── Constants ─────────────────────────────────────────────────────────────────
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SLOT_DURATIONS = [15, 20, 30, 45, 60];

// ── Time helpers ──────────────────────────────────────────────────────────────
/** "09:00 AM" → "09:00:00" */
const to24hDB = (timeStr: string): string => {
  if (!timeStr) return "";
  const match = timeStr.match(/^(\d{1,2}):(\d{2})\s?(AM|PM)$/i);
  if (!match) return timeStr;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const period = match[3].toUpperCase();
  if (period === "AM" && h === 12) h = 0;
  if (period === "PM" && h !== 12) h += 12;
  return `${h.toString().padStart(2, "0")}:${m}:00`;
};

/** "HH:MM:SS" or "HH:MM" → "9:00 AM" */
const to12hDisplay = (t: string): string => {
  if (!t) return "";
  const parts = t.split(":");
  const h = parseInt(parts[0], 10);
  const m = parts[1] ?? "00";
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${m} ${period}`;
};


const generateTimeOptions = (stepMinutes = 30): string[] => {
  const options: string[] = [];

  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += stepMinutes) {
      const period = h >= 12 ? "PM" : "AM";
      const displayH = h % 12 === 0 ? 12 : h % 12;

      const time = `${displayH.toString().padStart(2, "0")}:${m
        .toString()
        .padStart(2, "0")} ${period}`;

      options.push(time);
    }
  }

  return options;
};
const TIME_OPTIONS = generateTimeOptions();

interface AvailabilitySchedule {
  dbId?: string;        
  dayOfWeek: number;
  startTime: string;    // "09:00 AM"
  endTime: string;      // "05:00 PM"
  slotDuration: number;
}

const AvailabilityBuilder = ({
  schedules,
  onChange,
}: {
  schedules: AvailabilitySchedule[];
  onChange: (s: AvailabilitySchedule[]) => void;
}) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [showTimeModal, setShowTimeModal] = useState<{ field: "start" | "end"; index: number } | null>(null);

  const addSchedule = () => {
    const usedDays = schedules.map((s) => s.dayOfWeek);
    const nextDay = [1, 2, 3, 4, 5, 0, 6].find((d) => !usedDays.includes(d)) ?? 1;
    onChange([
      ...schedules,
      { dayOfWeek: nextDay, startTime: "09:00 AM", endTime: "05:00 PM", slotDuration: 30 },
    ]);
    setEditingIndex(schedules.length);
  };

  const removeSchedule = (index: number) => {
    onChange(schedules.filter((_, i) => i !== index));
    if (editingIndex === index) setEditingIndex(null);
  };

  const updateSchedule = (index: number, patch: Partial<AvailabilitySchedule>) => {
    onChange(schedules.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const ITEM_HEIGHT = 50;

  return (
    <View>
      {/* Day overview pills */}
      <View style={ab.dayOverview}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => {
          const scheduled = schedules.find((s) => s.dayOfWeek === d);
          return (
            <View key={d} style={[ab.dayPill, scheduled ? ab.dayPillActive : ab.dayPillOff]}>
              <Text style={[ab.dayPillText, scheduled && ab.dayPillTextActive]}>{DAY_NAMES[d]}</Text>
            </View>
          );
        })}
      </View>

      {/* Schedule cards */}
      {schedules.map((schedule, index) => (
        <View key={index} style={ab.card}>
          <View style={ab.cardHeader}>
            <TouchableOpacity
              onPress={() => setEditingIndex(editingIndex === index ? null : index)}
              style={ab.cardHeaderLeft}
              activeOpacity={0.7}
            >
              <View style={ab.cardDot} />
              <Text style={ab.cardTitle}>{FULL_DAY_NAMES[schedule.dayOfWeek]}</Text>
              <Text style={ab.cardSummary}>
                {to12hDisplay(schedule.startTime)} – {to12hDisplay(schedule.endTime)} · {schedule.slotDuration}m
              </Text>
            </TouchableOpacity>
            <View style={ab.cardActions}>
              <TouchableOpacity
                onPress={() => setEditingIndex(editingIndex === index ? null : index)}
                style={ab.editBtn}
              >
                <Ionicons name={editingIndex === index ? "chevron-up" : "chevron-down"} size={16} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => removeSchedule(index)} style={ab.deleteBtn}>
                <Ionicons name="trash-outline" size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
          </View>

          {editingIndex === index && (
            <View style={ab.editor}>
              {/* Day selector */}
              <Text style={ab.editorLabel}>Day of Week</Text>
              <View style={ab.dayRow}>
                {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                  const alreadyUsed = d !== schedule.dayOfWeek && schedules.some((s) => s.dayOfWeek === d);
                  const active = schedule.dayOfWeek === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[ab.dayBtn, active && ab.dayBtnActive, alreadyUsed && ab.dayBtnUsed]}
                      onPress={() => !alreadyUsed && updateSchedule(index, { dayOfWeek: d })}
                      disabled={alreadyUsed}
                    >
                      <Text style={[ab.dayBtnText, active && ab.dayBtnTextActive, alreadyUsed && ab.dayBtnTextUsed]}>
                        {DAY_NAMES[d]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Time range */}
              <View style={ab.timeRow}>
                <View style={{ flex: 1 }}>
                  <Text style={ab.editorLabel}>Start Time</Text>
                  <TouchableOpacity style={ab.timePicker} onPress={() => setShowTimeModal({ field: "start", index })}>
                    <Ionicons name="time-outline" size={16} color={colors.primary} />
                    <Text style={ab.timePickerText}>{schedule.startTime}</Text>
                    <Ionicons name="chevron-down" size={14} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
                <View style={ab.timeDash}><Text style={ab.timeDashText}>–</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={ab.editorLabel}>End Time</Text>
                  <TouchableOpacity style={ab.timePicker} onPress={() => setShowTimeModal({ field: "end", index })}>
                    <Ionicons name="time-outline" size={16} color={colors.primary} />
                    <Text style={ab.timePickerText}>{schedule.endTime}</Text>
                    <Ionicons name="chevron-down" size={14} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Slot duration */}
              <Text style={ab.editorLabel}>Appointment Slot Duration</Text>
              <View style={ab.slotRow}>
                {SLOT_DURATIONS.map((min) => (
                  <TouchableOpacity
                    key={min}
                    style={[ab.slotBtn, schedule.slotDuration === min && ab.slotBtnActive]}
                    onPress={() => updateSchedule(index, { slotDuration: min })}
                  >
                    <Text style={[ab.slotBtnText, schedule.slotDuration === min && ab.slotBtnTextActive]}>
                      {min}m
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Slot preview */}
              <View style={ab.preview}>
                <Ionicons name="information-circle-outline" size={14} color="#6B7280" />
                <Text style={ab.previewText}>
                  {(() => {
                    const s24 = to24hDB(schedule.startTime);
                    const e24 = to24hDB(schedule.endTime);
                    if (!s24 || !e24) return "Set times above";
                    const [sh, sm] = s24.split(":").map(Number);
                    const [eh, em] = e24.split(":").map(Number);
                    const total = (eh * 60 + em) - (sh * 60 + sm);
                    if (total <= 0) return "⚠️ End time must be after start time";
                    return `${Math.floor(total / schedule.slotDuration)} appointment slots per day`;
                  })()}
                </Text>
              </View>
            </View>
          )}
        </View>
      ))}

      {schedules.length < 7 && (
        <TouchableOpacity style={ab.addBtn} onPress={addSchedule} activeOpacity={0.7}>
          <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
          <Text style={ab.addBtnText}>Add Working Day</Text>
        </TouchableOpacity>
      )}

      {schedules.length === 0 && (
        <View style={ab.empty}>
          <Ionicons name="calendar-outline" size={28} color="#D1D5DB" />
          <Text style={ab.emptyText}>No working days set yet</Text>
          <Text style={ab.emptySub}>Tap "Add Working Day" to define your schedule</Text>
        </View>
      )}

      {/* Time picker modal */}
      <Modal
        visible={showTimeModal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTimeModal(null)}
      >
        <View style={ab.modalOverlay}>
          <View style={[ab.modalSheet, { maxHeight: H * 0.55 }]}>
            <View style={ab.modalHandle} />
            <View style={ab.modalHead}>
              <Text style={ab.modalTitle}>
                Select {showTimeModal?.field === "start" ? "Start" : "End"} Time
              </Text>
              <TouchableOpacity onPress={() => setShowTimeModal(null)} style={ab.modalClose}>
                <Ionicons name="close" size={22} color="#374151" />
              </TouchableOpacity>
            </View>
            {(() => {
              const currentVal = showTimeModal
                ? (showTimeModal.field === "start"
                  ? schedules[showTimeModal.index]?.startTime
                  : schedules[showTimeModal.index]?.endTime)
                : "";
              const currentIndex = TIME_OPTIONS.indexOf(currentVal ?? "");
              const scrollIndex = Math.max(0, currentIndex === -1 ? 0 : currentIndex);
              return (
                <FlatList
                  data={TIME_OPTIONS}
                  keyExtractor={(t) => t}
                  initialScrollIndex={scrollIndex}
                  getItemLayout={(_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })}
                  renderItem={({ item }) => {
                    const isSelected = item === currentVal;
                    return (
                      <TouchableOpacity
                        style={[ab.listItem, { height: ITEM_HEIGHT }, isSelected && ab.listItemSelected]}
                        onPress={() => {
                          if (showTimeModal) {
                            updateSchedule(showTimeModal.index, {
                              [showTimeModal.field === "start" ? "startTime" : "endTime"]: item,
                            });
                            setShowTimeModal(null);
                          }
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={[ab.listItemText, isSelected && { color: colors.primary, fontFamily: fonts.poppinsSemiBold }]}>
                          {item}
                        </Text>
                        {isSelected && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                      </TouchableOpacity>
                    );
                  }}
                />
              );
            })()}
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ── Main Screen ───────────────────────────────────────────────────────────────
const EditPersonalInfo = () => {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [doctorId, setDoctorId] = useState<string>("");

  const [form, setForm] = useState({
    name: "", email: "", mobile_number: "", city: "", area: "",
    clinic_name: "", speciality: "", pmdcnumber: "", gender: "",
  });

  const [schedules, setSchedules] = useState<AvailabilitySchedule[]>([]);

  // ── Load data ──────────────────────────────────────────────────────────────
  const loadDoctorData = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) { Alert.alert("Error", "Please login again"); router.replace("/sign-in"); return; }

      // Fetch doctor profile
      const { data: byIdData, error: byIdError } = await supabase
        .from("doctors").select("*").eq("id", user.id).single();

      const needsEmailFallback = byIdError?.code === "PGRST116";
      const { data, error } = needsEmailFallback
        ? await supabase.from("doctors").select("*").eq("email", user.email).single()
        : { data: byIdData, error: byIdError };

      if (error || !data) { Alert.alert("Error", "Unable to load your profile"); return; }

      setDoctorId(String(data.id));
      setForm({
        name: data.name || "",
        email: data.email || user.email || "",
        mobile_number: data.mobile_number || "",
        city: data.city || "",
        area: data.area || "",
        clinic_name: data.clinic_name || "",
        speciality: data.speciality || "",
        pmdcnumber: data.pmdcnumber || "",
        gender: data.gender || "",
      });

      // Fetch doctor_availability rows
      const { data: avData, error: avError } = await supabase
        .from("doctor_availability")
        .select("id, day_of_week, start_time, end_time, slot_duration, is_active")
        .eq("doctor_id", data.id)
        .eq("is_active", true)
        .order("day_of_week", { ascending: true });

      if (!avError && avData && avData.length > 0) {
        // Convert DB rows → AvailabilitySchedule (12h display format)
        setSchedules(
          avData.map((r: any) => ({
            dbId: r.id,
            dayOfWeek: Number(r.day_of_week),
            startTime: to12hDisplay(r.start_time),   // "09:00:00" → "9:00 AM"
            endTime: to12hDisplay(r.end_time),
            slotDuration: Number(r.slot_duration),
          }))
        );
      } else {
        // Fall back to working_hours JSONB if no availability rows
        const wh = data.working_hours;
        if (wh && typeof wh === "object" && !Array.isArray(wh)) {
          const fromJsonb: AvailabilitySchedule[] = Object.entries(wh)
            .map(([dayKey, val]: [string, any]) => {
              const dow = DAY_NAMES.findIndex((d) => d.toLowerCase() === dayKey.toLowerCase());
              if (dow === -1 || !val?.start_time || !val?.end_time) return null;
              return {
                dayOfWeek: dow,
                startTime: val.start_time.includes(":") && val.start_time.length <= 8
                  ? to12hDisplay(val.start_time)
                  : val.start_time,
                endTime: val.end_time.includes(":") && val.end_time.length <= 8
                  ? to12hDisplay(val.end_time)
                  : val.end_time,
                slotDuration: Number(val.slot_duration) || 30,
              };
            })
            .filter(Boolean) as AvailabilitySchedule[];
          setSchedules(fromJsonb.sort((a, b) => a.dayOfWeek - b.dayOfWeek));
        }
      }
    } catch (err) {
      console.error("Failed to load doctor profile:", err);
      Alert.alert("Error", "Something went wrong while loading your profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadDoctorData(); }, []);

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    const { name, email, mobile_number, city, area, clinic_name, speciality, pmdcnumber, gender } = form;
    if (!name.trim() || !email.trim() || !mobile_number.trim() || !city.trim() ||
        !area.trim() || !clinic_name.trim() || !speciality.trim() || !pmdcnumber.trim() || !gender.trim()) {
      Alert.alert("Error", "Please fill all fields before saving."); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Error", "Please enter a valid email address"); return;
    }
    if (schedules.length === 0) {
      Alert.alert("Error", "Please add at least one working day."); return;
    }

    // Validate schedule time ranges
    for (const s of schedules) {
      const s24 = to24hDB(s.startTime);
      const e24 = to24hDB(s.endTime);
      if (!s24 || !e24) { Alert.alert("Error", `Invalid times for ${FULL_DAY_NAMES[s.dayOfWeek]}.`); return; }
      const [sh, sm] = s24.split(":").map(Number);
      const [eh, em] = e24.split(":").map(Number);
      if ((eh * 60 + em) <= (sh * 60 + sm)) {
        Alert.alert("Error", `End time must be after start time for ${FULL_DAY_NAMES[s.dayOfWeek]}.`); return;
      }
    }

    if (!doctorId) { Alert.alert("Error", "Doctor profile ID not found."); return; }

    setUpdating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { Alert.alert("Error", "Session expired. Please login again."); router.replace("/sign-in"); return; }

      const normalizedEmail = email.trim().toLowerCase();
      const isEmailChanged = normalizedEmail !== (user.email || "").toLowerCase();

      // 1. Update auth user metadata
      const { error: authUpdateError } = await supabase.auth.updateUser(
        isEmailChanged
          ? { email: normalizedEmail, data: { name: name.trim(), gender: gender.trim(), role: "doctor" } }
          : { data: { name: name.trim(), gender: gender.trim(), role: "doctor" } }
      );
      if (authUpdateError) { Alert.alert("Error", authUpdateError.message || "Failed to update auth profile"); return; }

      // 2. Build working_hours JSONB (all days)
      const workingHours = schedules.reduce((acc, s) => {
        acc[DAY_NAMES[s.dayOfWeek].toLowerCase()] = {
          start_time: s.startTime,
          end_time: s.endTime,
          slot_duration: s.slotDuration,
        };
        return acc;
      }, {} as Record<string, any>);

      // 3. Update doctors table
      const { error: updateError } = await supabase
        .from("doctors")
        .update({
          name: name.trim(),
          email: normalizedEmail,
          mobile_number: mobile_number.trim(),
          city: city.trim(),
          area: area.trim(),
          clinic_name: clinic_name.trim(),
          speciality: speciality.trim(),
          pmdcnumber: pmdcnumber.trim(),
          gender: gender.trim(),
          working_hours: workingHours,
          updated_at: new Date().toISOString(),
        })
        .eq("id", doctorId);

      if (updateError) { Alert.alert("Error", updateError.message || "Failed to update doctor profile"); return; }

      // 4. Sync doctor_availability table
      //    Strategy: delete all existing rows for this doctor, re-insert fresh
      const { error: deleteError } = await supabase
        .from("doctor_availability")
        .delete()
        .eq("doctor_id", doctorId);

      if (deleteError) {
        console.warn("Could not clear old availability rows:", deleteError.message);
      }

      const availabilityRows = schedules
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
        .map((s) => ({
          doctor_id: doctorId,
          day_of_week: s.dayOfWeek,
          start_time: to24hDB(s.startTime),
          end_time: to24hDB(s.endTime),
          slot_duration: s.slotDuration,
          is_active: true,
        }));

      const { error: insertError } = await supabase
        .from("doctor_availability")
        .insert(availabilityRows);

      if (insertError) {
        console.warn("Availability insert error:", insertError.message);
        Alert.alert(
          "Partial Save",
          "Profile info saved but schedule could not be updated. Please try again."
        );
        return;
      }

      Alert.alert(
        "Success ✓",
        isEmailChanged
          ? "Profile updated. Please verify your new email address from your inbox."
          : "Profile and schedule updated successfully.",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (err: any) {
      console.error("Failed to update doctor profile:", err);
      Alert.alert("Error", "Something went wrong while saving");
    } finally {
      setUpdating(false);
    }
  };

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading personal info...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Edit Personal Info</Text>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {/* ── Personal fields ── */}
          <CustomInput label="Full Name" placeholder="Enter your name"
            value={form.name} onChangeText={(t) => setForm((p) => ({ ...p, name: t }))} />

          <CustomInput label="Email" placeholder="Enter your email"
            value={form.email} onChangeText={(t) => setForm((p) => ({ ...p, email: t }))}
            keyboardType="email-address" />

          <CustomInput label="Mobile Number" placeholder="Enter mobile number"
            value={form.mobile_number} onChangeText={(t) => setForm((p) => ({ ...p, mobile_number: t }))}
            keyboardType="phone-pad" />

          <CustomInput label="City" placeholder="Enter city"
            value={form.city} onChangeText={(t) => setForm((p) => ({ ...p, city: t }))} />

          <CustomInput label="Area" placeholder="Enter area"
            value={form.area} onChangeText={(t) => setForm((p) => ({ ...p, area: t }))} />

          <CustomInput label="Clinic Name" placeholder="Enter clinic name"
            value={form.clinic_name} onChangeText={(t) => setForm((p) => ({ ...p, clinic_name: t }))} />

          <CustomInput label="Speciality" placeholder="Enter speciality"
            value={form.speciality} onChangeText={(t) => setForm((p) => ({ ...p, speciality: t }))} />

          <CustomInput label="PMDC Number" placeholder="Enter PMDC number"
            value={form.pmdcnumber} onChangeText={(t) => setForm((p) => ({ ...p, pmdcnumber: t }))} />

          {/* Gender */}
          <Text style={styles.inputLabel}>Gender</Text>
          <View style={styles.genderContainer}>
            {(["Male", "Female", "Other"] as const).map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.genderButton, form.gender === option && styles.genderButtonSelected]}
                onPress={() => setForm((p) => ({ ...p, gender: option }))}
              >
                <Text style={[styles.genderText, form.gender === option && styles.genderTextSelected]}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Weekly Schedule ── */}
          <View style={styles.scheduleSection}>
            <View style={styles.scheduleSectionHeader}>
              <View style={styles.scheduleSectionIconWrap}>
                <Ionicons name="calendar-outline" size={16} color={colors.primary} />
              </View>
              <Text style={styles.scheduleSectionTitle}>WEEKLY SCHEDULE</Text>
              <View style={styles.scheduleSectionLine} />
            </View>
            <Text style={styles.scheduleHint}>
              Set your working days, hours, and slot duration. Changes will immediately update your booking availability.
            </Text>
            <AvailabilityBuilder schedules={schedules} onChange={setSchedules} />
          </View>

          {/* ── Actions ── */}
          <View style={styles.actionsRow}>
            <View style={styles.actionCol}>
              <CustomButton title="Cancel" onPress={() => router.back()} variant="red" />
            </View>
            <View style={styles.actionCol}>
              <CustomButton title="Save" onPress={handleSave} isLoading={updating} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default EditPersonalInfo;

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background_gradient },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 15, color: colors.text, fontFamily: fonts.poppinsMedium },
  keyboardContainer: { flex: 1 },
  headerRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: "#E5E7EB",
  },
  backButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  headerSpacer: { width: 34, height: 34 },
  title: { fontSize: 18, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  content: { padding: 18, paddingBottom: 120 },

  inputLabel: { fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text, marginBottom: 8, marginTop: 10 },
  genderContainer: { flexDirection: "row", gap: 12, marginBottom: 16 },
  genderButton: { flex: 1, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", alignItems: "center", backgroundColor: colors.white },
  genderButtonSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  genderText: { fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text },
  genderTextSelected: { color: colors.white },

  scheduleSection: { marginTop: 8 },
  scheduleSectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, marginBottom: 10 },
  scheduleSectionIconWrap: { width: 28, height: 28, borderRadius: 8, backgroundColor: "#F0FDF4", alignItems: "center", justifyContent: "center" },
  scheduleSectionTitle: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#374151", letterSpacing: 0.8 },
  scheduleSectionLine: { flex: 1, height: 1, backgroundColor: "#E5E7EB" },
  scheduleHint: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginBottom: 14, lineHeight: 19 },

  actionsRow: { flexDirection: "row", gap: 12, marginTop: 20 },
  actionCol: { flex: 1 },
});

// ── AvailabilityBuilder styles ─────────────────────────────────────────────
const ab = StyleSheet.create({
  dayOverview: { flexDirection: "row", gap: 6, marginBottom: 14, flexWrap: "wrap" },
  dayPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayPillOff: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
  dayPillText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  dayPillTextActive: { color: "#fff" },

  card: { borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 14, marginBottom: 10, backgroundColor: "#FAFAFA", overflow: "hidden" },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 14 },
  cardHeaderLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  cardDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  cardTitle: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  cardSummary: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280", flex: 1 },
  cardActions: { flexDirection: "row", gap: 4 },
  editBtn: { padding: 8, borderRadius: 8, backgroundColor: "#F0FDF4" },
  deleteBtn: { padding: 8, borderRadius: 8, backgroundColor: "#FEF2F2" },

  editor: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#E5E7EB", backgroundColor: "#fff" },
  editorLabel: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#374151", marginBottom: 8, marginTop: 12 },

  dayRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  dayBtn: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1.5, borderColor: "#E5E7EB", backgroundColor: "#F9FAFB" },
  dayBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayBtnUsed: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB", opacity: 0.4 },
  dayBtnText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#374151" },
  dayBtnTextActive: { color: "#fff" },
  dayBtnTextUsed: { color: "#9CA3AF" },

  timeRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  timeDash: { paddingBottom: 12, alignItems: "center" },
  timeDashText: { fontSize: 18, color: "#9CA3AF", fontFamily: fonts.poppinsMedium },
  timePicker: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: "#FAFAFA" },
  timePickerText: { flex: 1, fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#111827" },

  slotRow: { flexDirection: "row", gap: 8 },
  slotBtn: { flex: 1, paddingVertical: 10, borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 8, alignItems: "center", backgroundColor: "#FAFAFA" },
  slotBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotBtnText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#374151" },
  slotBtnTextActive: { color: "#fff" },

  preview: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, backgroundColor: "#F0FDF4", padding: 10, borderRadius: 8 },
  previewText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280", flex: 1 },

  addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.5, borderColor: colors.primary, borderRadius: 12, borderStyle: "dashed", paddingVertical: 14, marginBottom: 8, backgroundColor: "#F0FDF4" },
  addBtnText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.primary },

  empty: { alignItems: "center", paddingVertical: 20, gap: 6 },
  emptyText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  emptySub: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", textAlign: "center" },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 24 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", alignSelf: "center", marginVertical: 10 },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  modalTitle: { fontSize: 17, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  modalClose: { padding: 4 },
  listItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: "#F9FAFB" },
  listItemSelected: { backgroundColor: "#F0FDF4" },
  listItemText: { fontSize: 15, fontFamily: fonts.poppins, color: "#374151" },
});