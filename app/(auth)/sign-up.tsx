
import {
  View, Text, Alert, TouchableOpacity, Modal, FlatList,
  TextInput, StyleSheet, KeyboardAvoidingView, ScrollView,
  Platform, Dimensions, Animated, Easing,
} from "react-native";
import { Link, router } from "expo-router";
import { useState, useRef, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import CustomInput from "@/components/CustomInput";
import CustomButton from "@/components/CustomButton";
import Header from "@/components/Header";
import { colors, fonts } from "@/constants/colors";
import { supabase } from "@/supabase";

const { width: W, height: H } = Dimensions.get("window");


const PAKISTAN_CITIES = [
  "Karachi","Lahore","Faisalabad","Rawalpindi","Multan","Hyderabad",
  "Islamabad","Peshawar","Quetta","Gujranwala","Sialkot","Sargodha",
  "Bahawalpur","Mardan","Sukkur","Mirpur Khas",
];
const PAKISTAN_AREAS_BY_CITY: Record<string, string[]> = {
  Karachi:   ["Clifton","DHA","Gulshan-e-Iqbal","North Nazimabad","Saddar","Malir","Korangi","Landhi","Gulistan-e-Johar","PECHS","Bahria Town Karachi","Scheme 33","Nazimabad","Federal B Area"],
  Lahore:    ["Gulberg","DHA Lahore","Johar Town","Model Town","Iqbal Town","Faisal Town","Bahria Town Lahore","Cantt","Garden Town","Wapda Town","Allama Iqbal Town","Township","Shadman","Anarkali"],
  Islamabad: ["F-6","F-7","F-8","F-10","F-11","G-6","G-7","G-8","G-9","G-10","G-11","G-13","I-8","I-9","I-10","Blue Area","Bahria Town Islamabad"],
  Rawalpindi:["Satellite Town","Saddar Rawalpindi","Chaklala","Westridge","Bahria Town Rawalpindi","PWD","Commercial Market"],
  Faisalabad:["People's Colony","Gulberg Faisalabad","D Ground","Samanabad","Madina Town","Amin Town","Susan Road"],
  Multan:    ["Cantt Multan","Gulgasht Colony","Bosan Road","New Multan","Shah Rukn-e-Alam Colony"],
  Hyderabad: ["Latifabad","Qasimabad","Civil Lines Hyderabad"],
  Peshawar:  ["Peshawar Cantt","University Town Peshawar","Hayatabad"],
  Quetta:    ["Quetta Cantt","Jinnah Town Quetta"],
  Gujranwala:["Satellite Town Gujranwala","Civil Lines"],
  Sialkot:   ["Model Town Sialkot"],
  Sargodha:  ["Sargodha Cantt"],
  Bahawalpur:["Bahawalpur Cantt"],
  Mardan:    ["Mardan Cantt"],
  Sukkur:    ["Sukkur City"],
  "Mirpur Khas":["Mirpur Khas City"],
};

const COUNTRY_CODE = "+92"; const COUNTRY_FLAG = "🇵🇰"; const PHONE_DIGITS = 10;
const sanitizePhone  = (v: string) => v.replace(/\D/g, "").slice(0, PHONE_DIGITS);
const formatPhone    = (d: string) => `${COUNTRY_CODE}${d}`;
const sanitizePmdc   = (v: string) => v.replace(/[^a-zA-Z0-9-]/g, "");

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SLOT_DURATIONS = [15, 20, 30, 45, 60];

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
const TIME_OPTIONS_24 = generateTimeOptions();

interface AvailabilitySchedule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDuration: number;
}

// ── Field Label ───────────────────────────────────────────────────────────────
const FieldLabel = ({ text }: { text: string }) => (
  <Text style={styles.fieldLabel}>{text}</Text>
);

// ── Section Header ────────────────────────────────────────────────────────────
const SectionHeader = ({ icon, title }: { icon: string; title: string }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 400, useNativeDriver: true, easing: Easing.out(Easing.cubic) }).start();
  }, []);
  return (
    <Animated.View style={[styles.sectionHeader, {
      opacity: anim,
      transform: [{ translateX: anim.interpolate({ inputRange: [0,1], outputRange: [-16, 0] }) }]
    }]}>
      <View style={styles.sectionIconWrap}>
        <Ionicons name={icon as any} size={14} color={colors.primary} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionLine} />
    </Animated.View>
  );
};

// ── Selector Button ───────────────────────────────────────────────────────────
const SelectorBtn = ({ label, placeholder, onPress }: { label?: string; placeholder: string; onPress: () => void }) => (
  <TouchableOpacity style={styles.selectorBtn} onPress={onPress} activeOpacity={0.7}>
    <Text style={[styles.selectorTxt, !label && styles.selectorPlaceholder]}>
      {label || placeholder}
    </Text>
    <View style={styles.selectorChevron}>
      <Ionicons name="chevron-down" size={15} color={colors.primary} />
    </View>
  </TouchableOpacity>
);

// ── List Modal ────────────────────────────────────────────────────────────────
const ListModal = ({
  visible, title, data, selected, onSelect, onClose, searchable,
}: {
  visible: boolean; title: string; data: string[]; selected: string;
  onSelect: (v: string) => void; onClose: () => void; searchable?: boolean;
}) => {
  const [q, setQ] = useState("");
  const slideAnim = useRef(new Animated.Value(H)).current;
  const filtered = searchable ? data.filter((i) => i.toLowerCase().includes(q.toLowerCase())) : data;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 65, friction: 11 }).start();
    } else {
      Animated.timing(slideAnim, { toValue: H, duration: 250, useNativeDriver: true }).start();
    }
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Animated.View style={[styles.modalSheet, { transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalClose}>
              <Ionicons name="close" size={20} color="#374151" />
            </TouchableOpacity>
          </View>
          {searchable && (
            <View style={styles.searchRow}>
              <Ionicons name="search-outline" size={15} color="#9CA3AF" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search…"
                placeholderTextColor="#9CA3AF"
                value={q}
                onChangeText={setQ}
              />
            </View>
          )}
          <FlatList
            data={filtered}
            keyExtractor={(i) => i}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.listItem}
                onPress={() => { onSelect(item); onClose(); setQ(""); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.listItemTxt, selected === item && { color: colors.primary, fontFamily: fonts.poppinsSemiBold }]}>
                  {item}
                </Text>
                {selected === item && (
                  <View style={styles.checkCircle}>
                    <Ionicons name="checkmark" size={12} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={styles.emptyTxt}>No results found</Text>}
          />
        </Animated.View>
      </View>
    </Modal>
  );
};

// ── Availability Builder ──────────────────────────────────────────────────────
const AvailabilityBuilder = ({
  schedules, onChange,
}: {
  schedules: AvailabilitySchedule[];
  onChange: (s: AvailabilitySchedule[]) => void;
}) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [showTimeModal, setShowTimeModal] = useState<{ field: "start" | "end"; index: number } | null>(null);

  const addSchedule = () => {
    const usedDays = schedules.map((s) => s.dayOfWeek);
    const nextDay = [1, 2, 3, 4, 5, 0, 6].find((d) => !usedDays.includes(d)) ?? 1;
    onChange([...schedules, { dayOfWeek: nextDay, startTime: "09:00 AM", endTime: "05:00 PM", slotDuration: 30 }]);
    setEditingIndex(schedules.length);
  };

  const removeSchedule = (index: number) => {
    onChange(schedules.filter((_, i) => i !== index));
    if (editingIndex === index) setEditingIndex(null);
  };

  const updateSchedule = (index: number, patch: Partial<AvailabilitySchedule>) => {
    onChange(schedules.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  return (
    <View>
      {/* Day overview pills */}
      <View style={styles.dayOverview}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => {
          const scheduled = schedules.find((s) => s.dayOfWeek === d);
          return (
            <View key={d} style={[styles.dayOverviewPill, scheduled ? styles.dayOverviewPillActive : styles.dayOverviewPillOff]}>
              <Text style={[styles.dayOverviewText, scheduled && styles.dayOverviewTextActive]}>
                {DAY_NAMES[d]}
              </Text>
            </View>
          );
        })}
      </View>

      {schedules.map((schedule, index) => (
        <View key={index} style={styles.scheduleCard}>
          <TouchableOpacity
            onPress={() => setEditingIndex(editingIndex === index ? null : index)}
            style={styles.scheduleCardHeader}
            activeOpacity={0.7}
          >
            <LinearGradient colors={[colors.primary, "#16a34a"]} style={styles.scheduleCardDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.scheduleCardTitle}>{FULL_DAY_NAMES[schedule.dayOfWeek]}</Text>
              <Text style={styles.scheduleCardSummary}>
                {to12hDisplay(schedule.startTime)} – {to12hDisplay(schedule.endTime)} · {schedule.slotDuration} min slots
              </Text>
            </View>
            <View style={styles.scheduleCardActions}>
              <TouchableOpacity onPress={() => setEditingIndex(editingIndex === index ? null : index)} style={styles.scheduleEditBtn}>
                <Ionicons name={editingIndex === index ? "chevron-up" : "chevron-down"} size={15} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => removeSchedule(index)} style={styles.scheduleDeleteBtn}>
                <Ionicons name="trash-outline" size={15} color="#EF4444" />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {editingIndex === index && (
            <View style={styles.scheduleEditor}>
              <Text style={styles.editorLabel}>Day of Week</Text>
              <View style={styles.editorDayRow}>
                {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                  const alreadyUsed = d !== schedule.dayOfWeek && schedules.some((s) => s.dayOfWeek === d);
                  const active = schedule.dayOfWeek === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.editorDayBtn, active && styles.editorDayBtnActive, alreadyUsed && styles.editorDayBtnUsed]}
                      onPress={() => !alreadyUsed && updateSchedule(index, { dayOfWeek: d })}
                      disabled={alreadyUsed}
                    >
                      <Text style={[styles.editorDayText, active && styles.editorDayTextActive, alreadyUsed && styles.editorDayTextUsed]}>
                        {DAY_NAMES[d]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.editorTimeRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editorLabel}>Start Time</Text>
                  <TouchableOpacity style={styles.editorTimePicker} onPress={() => setShowTimeModal({ field: "start", index })}>
                    <Ionicons name="time-outline" size={15} color={colors.primary} />
                    <Text style={styles.editorTimeText}>{schedule.startTime}</Text>
                    <Ionicons name="chevron-down" size={13} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
                <View style={styles.editorTimeDash}><Text style={styles.editorTimeDashText}>–</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.editorLabel}>End Time</Text>
                  <TouchableOpacity style={styles.editorTimePicker} onPress={() => setShowTimeModal({ field: "end", index })}>
                    <Ionicons name="time-outline" size={15} color={colors.primary} />
                    <Text style={styles.editorTimeText}>{schedule.endTime}</Text>
                    <Ionicons name="chevron-down" size={13} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.editorLabel}>Appointment Slot Duration</Text>
              <View style={styles.editorSlotRow}>
                {SLOT_DURATIONS.map((min) => (
                  <TouchableOpacity
                    key={min}
                    style={[styles.editorSlotBtn, schedule.slotDuration === min && styles.editorSlotBtnActive]}
                    onPress={() => updateSchedule(index, { slotDuration: min })}
                  >
                    <Text style={[styles.editorSlotText, schedule.slotDuration === min && styles.editorSlotTextActive]}>{min}m</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.slotPreview}>
                <Ionicons name="information-circle-outline" size={13} color={colors.primary} />
                <Text style={styles.slotPreviewText}>
                  {(() => {
                    const s24 = to24hDB(schedule.startTime);
                    const e24 = to24hDB(schedule.endTime);
                    if (!s24 || !e24) return "Set times above";
                    const [sh, sm] = s24.split(":").map(Number);
                    const [eh, em] = e24.split(":").map(Number);
                    const totalMins = (eh * 60 + em) - (sh * 60 + sm);
                    if (totalMins <= 0) return "⚠️ End time must be after start time";
                    const count = Math.floor(totalMins / schedule.slotDuration);
                    return `${count} appointment slots per day`;
                  })()}
                </Text>
              </View>
            </View>
          )}
        </View>
      ))}

      {schedules.length < 7 && (
        <TouchableOpacity style={styles.addScheduleBtn} onPress={addSchedule} activeOpacity={0.7}>
          <View style={styles.addIconCircle}>
            <Ionicons name="add" size={17} color="#fff" />
          </View>
          <Text style={styles.addScheduleText}>Add Working Day</Text>
        </TouchableOpacity>
      )}

      {schedules.length === 0 && (
        <View style={styles.noScheduleHint}>
          <View style={styles.noScheduleIcon}>
            <Ionicons name="calendar-outline" size={28} color={colors.primary + "60"} />
          </View>
          <Text style={styles.noScheduleHintText}>No working days set yet</Text>
          <Text style={styles.noScheduleHintSub}>Tap "Add Working Day" to define your schedule</Text>
        </View>
      )}

      {/* Time Picker Modal */}
      <Modal visible={showTimeModal !== null} transparent animationType="slide" onRequestClose={() => setShowTimeModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: H * 0.55 }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                Select {showTimeModal?.field === "start" ? "Start" : "End"} Time
              </Text>
              <TouchableOpacity onPress={() => setShowTimeModal(null)} style={styles.modalClose}>
                <Ionicons name="close" size={20} color="#374151" />
              </TouchableOpacity>
            </View>
            {(() => {
              const currentVal = showTimeModal
                ? (showTimeModal.field === "start"
                  ? schedules[showTimeModal.index]?.startTime
                  : schedules[showTimeModal.index]?.endTime)
                : "";
              const currentIndex = TIME_OPTIONS_24.indexOf(currentVal);
              const scrollIndex = Math.max(0, currentIndex === -1 ? 0 : currentIndex);
              const ITEM_HEIGHT = 50;
              return (
                <FlatList
                  data={TIME_OPTIONS_24}
                  keyExtractor={(t) => t}
                  initialScrollIndex={scrollIndex}
                  getItemLayout={(_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })}
                  renderItem={({ item }) => {
                    const isSelected = item === currentVal;
                    return (
                      <TouchableOpacity
                        style={[styles.listItem, { height: ITEM_HEIGHT }, isSelected && styles.listItemSelected]}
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
                        <Text style={[styles.listItemTxt, isSelected && { color: colors.primary, fontFamily: fonts.poppinsSemiBold }]}>{item}</Text>
                        {isSelected && <View style={styles.checkCircle}><Ionicons name="checkmark" size={12} color="#fff" /></View>}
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

// ── Main Component ─────────────────────────────────────────────────────────────
const SignUp = () => {
  const [isSubmitting, setIsSubmitting]           = useState(false);
  const [role, setRole]                           = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const cardAnim    = useRef(new Animated.Value(40)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 500, delay: 100, useNativeDriver: true }),
      Animated.timing(cardAnim, { toValue: 0, duration: 500, delay: 100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);

  const [modals, setModals] = useState({
    userCity: false, userArea: false, doctorCity: false, doctorArea: false,
  });
  const openModal  = (k: keyof typeof modals) => setModals((p) => ({ ...p, [k]: true  }));
  const closeModal = (k: keyof typeof modals) => setModals((p) => ({ ...p, [k]: false }));

  const [userform, setuserform] = useState({
    name:"", email:"", password:"", city:"", area:"", phone_no:"",
  });
  const [doctorform, setdoctorform] = useState({
    name:"", email:"", password:"", mobileNumber:"", city:"", area:"",
    clinicName:"", speciality:"", pmdcnumber:"", gender:"",
  });
  const [availabilitySchedules, setAvailabilitySchedules] = useState<AvailabilitySchedule[]>([]);

  const submitForUser = async () => {
    const { name, email, password, city, area, phone_no } = userform;
    const digits = sanitizePhone(phone_no);
    if (!name.trim() || !email.trim() || !password || !city || !area || !digits) {
      Alert.alert("Error", "Please fill in all fields."); return;
    }
    if (digits.length !== PHONE_DIGITS) { Alert.alert("Error", "Please enter a valid 10-digit mobile number."); return; }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) { Alert.alert("Error", "Invalid email address."); return; }
    if (password.length < 6) { Alert.alert("Error", "Password must be at least 6 characters."); return; }
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password,
        options: { data: { name: name.trim(), city, phone_no: formatPhone(digits), role: "user" } },
      });
      if (error) { Alert.alert("Error", error.message); return; }
      if (data.user) {
        const { data: ex, error: fe } = await supabase.from("users").select("user_id").eq("user_id", data.user.id).single();
        if (fe && fe.code !== "PGRST116") { Alert.alert("Error", "Failed to check existing user."); return; }
        if (!ex) {
          const { error: ie } = await supabase.from("users").insert({
            user_id: data.user.id, name: name.trim(), email: email.trim(),
            city: city.trim(), area: area.trim(), phone_no: formatPhone(digits),
          });
          if (ie) { Alert.alert("Error", "Failed to save profile: " + ie.message); return; }
        } else {
          const { error: ue } = await supabase.from("users").update({
            city: city.trim(), area: area.trim(), phone_no: formatPhone(digits),
          }).eq("user_id", data.user.id);
          if (ue) { Alert.alert("Error", "Failed to update profile."); return; }
        }
      }
  if (data.user && data.session) {
  Alert.alert("Success", "Account created!", [
    { text: "OK", onPress: () => router.replace("/medicalHistory") },
  ]);
} else {
  Alert.alert("Verify Email", "Please confirm your email before logging in.", [
    { text: "OK", onPress: () => router.replace("/sign-in") },
  ]);
}
    } catch { Alert.alert("Error", "Something went wrong."); }
    finally { setIsSubmitting(false); }
  };

  const submitForDoctor = async () => {
    const { name, email, password, gender, city, area, clinicName, mobileNumber, speciality, pmdcnumber } = doctorform;
    const mobileDigits = sanitizePhone(mobileNumber);
    if (!name.trim()||!email.trim()||!password||!gender||!city||!area||!clinicName||!mobileDigits||!speciality||!pmdcnumber) {
      Alert.alert("Error", "Please fill in all required fields."); return;
    }
    if (availabilitySchedules.length === 0) {
      Alert.alert("Error", "Please add at least one working day to your schedule."); return;
    }
    for (const s of availabilitySchedules) {
      const s24 = to24hDB(s.startTime);
      const e24 = to24hDB(s.endTime);
      if (!s24 || !e24) { Alert.alert("Error", "Please set valid times for all working days."); return; }
      const [sh, sm] = s24.split(":").map(Number);
      const [eh, em] = e24.split(":").map(Number);
      if ((eh * 60 + em) <= (sh * 60 + sm)) {
        Alert.alert("Error", `End time must be after start time for ${FULL_DAY_NAMES[s.dayOfWeek]}.`); return;
      }
    }
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) { Alert.alert("Error", "Invalid email."); return; }
    if (password.length < 6) { Alert.alert("Error", "Password must be at least 6 characters."); return; }
    if (mobileDigits.length !== PHONE_DIGITS) { Alert.alert("Error", "Enter a valid 10-digit number."); return; }
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password,
        options: { data: { name: name.trim(), gender: gender.trim(), role: "doctor" } },
      });
      if (error) { Alert.alert("Error", error.message); return; }
      if (!data.user) { Alert.alert("Error", "Failed to create account."); return; }
      const doctorId = data.user.id;
      const { data: ex, error: ce } = await supabase.from("doctors").select("id").eq("user_id", doctorId).single();
      if (ce && ce.code !== "PGRST116") { Alert.alert("Error", "Failed to check account."); return; }
      if (!ex) {
        const workingHours = availabilitySchedules.reduce((acc, s) => {
          acc[DAY_NAMES[s.dayOfWeek].toLowerCase()] = {
            start_time: s.startTime, end_time: s.endTime, slot_duration: s.slotDuration,
          };
          return acc;
        }, {} as Record<string, any>);
        const { error: ie } = await supabase.from("doctors").insert({
          id: doctorId,
          user_id: doctorId,
          name: name.trim(),
          email: email.trim(),
          mobile_number: formatPhone(mobileDigits),
          city: city.trim(),
          area: area.trim(),
          clinic_name: clinicName.trim(),
          speciality: speciality.trim(),
          pmdcnumber: pmdcnumber.trim(),
          gender: gender.trim(),
          working_hours: workingHours,
          verification_status: "pending",
        });
        if (ie) { Alert.alert("Error", "Failed to save profile: " + ie.message); return; }
      }
      const availabilityRows = availabilitySchedules
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
        .map((s) => ({
          doctor_id: doctorId, day_of_week: s.dayOfWeek,
          start_time: to24hDB(s.startTime), end_time: to24hDB(s.endTime),
          slot_duration: s.slotDuration, is_active: true,
        }));
      const { error: avErr } = await supabase.from("doctor_availability").insert(availabilityRows);
      if (avErr) {
        Alert.alert("Warning", "Profile created but availability schedule could not be saved. You can update it later.");
      }
      if (data.user && data.session) {
        await supabase.auth.signOut();
      }
      Alert.alert(
        "Account Submitted",
        "Your doctor profile is now pending admin approval. Please wait until an admin approves your account before signing in.",
        [{ text: "OK", onPress: () => router.replace("/sign-in") }]
      );
    } catch (err: any) {
      Alert.alert("Error", err.message || "Something went wrong.");
    } finally { setIsSubmitting(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          <Header />

          <Animated.View style={[styles.card, { opacity: cardOpacity, transform: [{ translateY: cardAnim }] }]}>

            {/* Card heading */}
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Create Account</Text>
              <Text style={styles.cardSubtitle}>Join AllerGuard today</Text>
            </View>
            <View style={styles.divider} />

            {/* Role selector */}
            <View style={styles.roleRow}>
              {(["user", "doctor"] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleBtn, role === r && styles.roleBtnActive]}
                  onPress={() => setRole(r)}
                  activeOpacity={0.8}
                >
                  {role === r ? (
                    <LinearGradient colors={[colors.primary, "#16a34a"]} style={StyleSheet.absoluteFill} borderRadius={11} />
                  ) : null}
                  <Ionicons
                    name={r === "user" ? (role === r ? "person" : "person-outline") : (role === r ? "medical" : "medical-outline")}
                    size={17}
                    color={role === r ? "#fff" : colors.primary}
                  />
                  <Text style={[styles.roleTxt, role === r && styles.roleTxtActive]}>
                    {r === "user" ? "User" : "Doctor"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {!role && (
              <View style={styles.emptyRole}>
                <View style={styles.emptyRoleIconBg}>
                  <Ionicons name="hand-left-outline" size={28} color={colors.primary + "80"} />
                </View>
                <Text style={styles.emptyRoleTxt}>Select your role above to get started</Text>
              </View>
            )}

            {/* ══ USER FORM ══ */}
            {role === "user" && (
              <View style={styles.formContainer}>
                <SectionHeader icon="person-outline" title="Personal Info" />

                <CustomInput label="Full Name" placeholder="Enter your full name" value={userform.name}
                  onChangeText={(t) => setuserform((p) => ({ ...p, name: t }))} />

                <CustomInput label="Email Address" placeholder="Enter your email" value={userform.email}
                  onChangeText={(t) => setuserform((p) => ({ ...p, email: t }))} keyboardType="email-address" />

                <View style={styles.pwdRow}>
                  <View style={{ flex: 1 }}>
                    <CustomInput label="Password" placeholder="Min. 6 characters" value={userform.password}
                      onChangeText={(t) => setuserform((p) => ({ ...p, password: t }))} secureTextEntry={!isPasswordVisible} />
                  </View>
                  <TouchableOpacity onPress={() => setIsPasswordVisible(!isPasswordVisible)} style={styles.eyeBtn}>
                    <Ionicons name={isPasswordVisible ? "eye-off-outline" : "eye-outline"} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>

                <SectionHeader icon="location-outline" title="Location" />

                <FieldLabel text="Phone Number" />
                <View style={styles.phoneRow}>
                  <View style={styles.phonePrefix}>
                    <Text style={styles.phoneFlag}>{COUNTRY_FLAG}</Text>
                    <Text style={styles.phoneCode}>{COUNTRY_CODE}</Text>
                  </View>
                  <TextInput
                    style={styles.phoneInput}
                    value={userform.phone_no}
                    onChangeText={(t) => setuserform((p) => ({ ...p, phone_no: sanitizePhone(t) }))}
                    keyboardType="number-pad" placeholder="XXXXXXXXXX"
                    placeholderTextColor="#9CA3AF" maxLength={PHONE_DIGITS}
                  />
                </View>
                <Text style={styles.hint}>10 digits after {COUNTRY_CODE}</Text>

                <FieldLabel text="City" />
                <SelectorBtn label={userform.city} placeholder="Select your city" onPress={() => openModal("userCity")} />
                <ListModal visible={modals.userCity} title="Select City" data={PAKISTAN_CITIES} selected={userform.city}
                  onSelect={(v) => setuserform((p) => ({ ...p, city: v, area: "" }))} onClose={() => closeModal("userCity")} />

                <FieldLabel text="Area / Town" />
                <SelectorBtn label={userform.area} placeholder="Select area / town" onPress={() => openModal("userArea")} />
                <ListModal visible={modals.userArea} title="Select Area" data={PAKISTAN_AREAS_BY_CITY[userform.city] || []}
                  selected={userform.area} searchable onSelect={(v) => setuserform((p) => ({ ...p, area: v }))}
                  onClose={() => closeModal("userArea")} />

                <View style={styles.btnWrap}>
                  <CustomButton title="Create Account" isLoading={isSubmitting} onPress={submitForUser} />
                </View>
              </View>
            )}

            {/* ══ DOCTOR FORM ══ */}
            {role === "doctor" && (
              <View style={styles.formContainer}>
                <SectionHeader icon="person-outline" title="Personal Info" />

                <CustomInput label="Full Name" placeholder="Enter your full name" value={doctorform.name}
                  onChangeText={(t) => setdoctorform((p) => ({ ...p, name: t }))} />

                <CustomInput label="Email Address" placeholder="Enter your email" value={doctorform.email}
                  onChangeText={(t) => setdoctorform((p) => ({ ...p, email: t }))} keyboardType="email-address" />

                <View style={styles.pwdRow}>
                  <View style={{ flex: 1 }}>
                    <CustomInput label="Password" placeholder="Min. 6 characters" value={doctorform.password}
                      onChangeText={(t) => setdoctorform((p) => ({ ...p, password: t }))} secureTextEntry={!isPasswordVisible} />
                  </View>
                  <TouchableOpacity onPress={() => setIsPasswordVisible(!isPasswordVisible)} style={styles.eyeBtn}>
                    <Ionicons name={isPasswordVisible ? "eye-off-outline" : "eye-outline"} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>

                <FieldLabel text="Mobile Number" />
                <View style={styles.phoneRow}>
                  <View style={styles.phonePrefix}>
                    <Text style={styles.phoneFlag}>{COUNTRY_FLAG}</Text>
                    <Text style={styles.phoneCode}>{COUNTRY_CODE}</Text>
                  </View>
                  <TextInput
                    style={styles.phoneInput}
                    value={doctorform.mobileNumber}
                    onChangeText={(t) => setdoctorform((p) => ({ ...p, mobileNumber: sanitizePhone(t) }))}
                    keyboardType="number-pad" placeholder="XXXXXXXXXX"
                    placeholderTextColor="#9CA3AF" maxLength={PHONE_DIGITS}
                  />
                </View>
                <Text style={styles.hint}>10 digits after {COUNTRY_CODE}</Text>

                <FieldLabel text="Gender" />
                <View style={styles.genderRow}>
                  {["Male", "Female", "Prefer not to say"].map((g) => (
                    <TouchableOpacity
                      key={g} activeOpacity={0.7}
                      style={[styles.genderBtn, doctorform.gender === g && styles.genderBtnActive]}
                      onPress={() => setdoctorform((p) => ({ ...p, gender: g }))}
                    >
                      <Ionicons
                        name={g === "Male" ? "male-outline" : g === "Female" ? "female-outline" : "person-outline"}
                        size={13}
                        color={doctorform.gender === g ? "#fff" : colors.primary}
                      />
                      <Text style={[styles.genderTxt, doctorform.gender === g && styles.genderTxtActive]}>{g}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <SectionHeader icon="location-outline" title="Location" />

                <FieldLabel text="City" />
                <SelectorBtn label={doctorform.city} placeholder="Select your city" onPress={() => openModal("doctorCity")} />
                <ListModal visible={modals.doctorCity} title="Select City" data={PAKISTAN_CITIES}
                  selected={doctorform.city} onSelect={(v) => setdoctorform((p) => ({ ...p, city: v, area: "" }))}
                  onClose={() => closeModal("doctorCity")} />

                <FieldLabel text="Area / Town" />
                <SelectorBtn label={doctorform.area} placeholder="Select area / town" onPress={() => openModal("doctorArea")} />
                <ListModal visible={modals.doctorArea} title="Select Area"
                  data={PAKISTAN_AREAS_BY_CITY[doctorform.city] || []} selected={doctorform.area} searchable
                  onSelect={(v) => setdoctorform((p) => ({ ...p, area: v }))} onClose={() => closeModal("doctorArea")} />

                <SectionHeader icon="medical-outline" title="Professional Info" />

               <CustomInput label="Clinic / Hospital Name" placeholder="e.g. National Medical Center"
                  value={doctorform.clinicName} onChangeText={(t) => setdoctorform((p) => ({ ...p, clinicName: t }))} />

                <CustomInput label="Speciality" placeholder="e.g. Cardiologist, Dermatologist"
                  value={doctorform.speciality} onChangeText={(t) => setdoctorform((p) => ({ ...p, speciality: t }))} />

                <CustomInput label="PMDC Registration Number" placeholder="e.g. 12345-P"
                  value={doctorform.pmdcnumber} onChangeText={(t) => setdoctorform((p) => ({ ...p, pmdcnumber: sanitizePmdc(t) }))} />

                <SectionHeader icon="calendar-outline" title="Weekly Schedule" />
                <Text style={styles.scheduleHint}>
                  Set your working days, hours, and appointment slot duration. Patients will only be able to book within these windows.
                </Text>

                <AvailabilityBuilder schedules={availabilitySchedules} onChange={setAvailabilitySchedules} />

                <View style={styles.btnWrap}>
                  <CustomButton title="Create Account" isLoading={isSubmitting} onPress={submitForDoctor} />
                </View>
              </View>
            )}

            <View style={styles.footer}>
              <Text style={styles.footerTxt}>Already have an account? </Text>
              <Link href="/sign-in" asChild>
                <TouchableOpacity activeOpacity={0.7}>
                  <Text style={styles.footerLink}>Sign In</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SignUp;

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: "#F0FDF4" },
  scroll: { flexGrow: 1, paddingBottom: 48 },

  card: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 22,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 28,
    elevation: 10,
    borderWidth: 1,
    borderColor: "#E8F5EE",
  },

  cardHeading: { marginBottom: 14 },
  cardTitle: {
    fontSize: 24,
    fontFamily: fonts.poppinsSemiBold,
    color: "#0F172A",
    letterSpacing: 0.2,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: fonts.poppinsLight,
    color: "#6B7280",
    marginTop: 3,
  },
  divider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginBottom: 20,
  },

  roleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 22,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    padding: 4,
  },
  roleBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 12, borderRadius: 11, overflow: "hidden",
  },
  roleBtnActive: {
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25, shadowRadius: 6, elevation: 5,
  },
  roleTxt:       { fontSize: 13, fontFamily: fonts.poppinsMedium, color: colors.primary },
  roleTxtActive: { color: "#fff" },

  emptyRole:       { alignItems: "center", paddingVertical: 32, gap: 10 },
  emptyRoleIconBg: {
    width: 68, height: 68, borderRadius: 34,
    backgroundColor: colors.primary + "10",
    alignItems: "center", justifyContent: "center",
  },
  emptyRoleTxt: { fontSize: 13, fontFamily: fonts.poppins, color: "#9CA3AF", textAlign: "center" },

  sectionHeader: {
    flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, marginBottom: 16,
  },
  sectionIconWrap: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: colors.primary + "15",
    alignItems: "center", justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#374151",
    textTransform: "uppercase", letterSpacing: 1.2,
  },
  sectionLine: { flex: 1, height: 1, backgroundColor: "#E5E7EB" },

  formContainer: { marginTop: 2 },
  fieldLabel:    { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#374151", marginBottom: 7, marginTop: 2 },

  selectorBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: "#FAFAFA", marginBottom: 14,
  },
  selectorTxt:         { fontSize: 14, fontFamily: fonts.poppinsMedium, color: "#111827" },
  selectorPlaceholder: { color: "#9CA3AF" },
  selectorChevron: {
    width: 26, height: 26, borderRadius: 7,
    backgroundColor: colors.primary + "12",
    alignItems: "center", justifyContent: "center",
  },

  pwdRow: { flexDirection: "row", alignItems: "flex-end", position: "relative" },
  eyeBtn: { position: "absolute", right: 0, bottom: 26, padding: 10 },

  phoneRow: {
    flexDirection: "row", alignItems: "center",
    borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 11,
    backgroundColor: "#FAFAFA", gap: 12, marginBottom: 4,
  },
  phonePrefix: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingRight: 12, borderRightWidth: 1.5, borderRightColor: "#E5E7EB",
  },
  phoneFlag:  { fontSize: 18 },
  phoneCode:  { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#374151" },
  phoneInput: { flex: 1, fontSize: 14, fontFamily: fonts.poppinsMedium, color: "#111827", paddingVertical: 2 },
  hint:       { fontSize: 11, fontFamily: fonts.poppinsLight, color: "#9CA3AF", marginBottom: 14 },

  genderRow: { flexDirection: "row", gap: 7, flexWrap: "wrap", marginBottom: 14 },
  genderBtn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingVertical: 9, paddingHorizontal: 13, borderRadius: 10,
    borderWidth: 1.5, borderColor: "#E5E7EB", backgroundColor: "#FAFAFA",
  },
  genderBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  genderTxt:       { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#374151" },
  genderTxtActive: { color: "#fff" },

  btnWrap: { marginTop: 24, marginBottom: 6 },

  footer:     { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 16 },
  footerTxt:  { fontSize: 13, fontFamily: fonts.poppins, color: "#6B7280" },
  footerLink: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary, textDecorationLine: "underline" },

  // ── Modals ──
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet:   {
    backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28,
    maxHeight: H * 0.62, paddingBottom: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08, shadowRadius: 20, elevation: 16,
  },
  modalHandle:  { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", alignSelf: "center", marginVertical: 12 },
  modalHead:    {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: "#F3F4F6",
  },
  modalTitle:   { fontSize: 17, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  modalClose:   {
    width: 32, height: 32, borderRadius: 9,
    backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center",
  },
  searchRow: {
    flexDirection: "row", alignItems: "center",
    margin: 12, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: "#F9FAFB", borderRadius: 11, borderWidth: 1, borderColor: "#E5E7EB",
  },
  searchInput:  { flex: 1, fontSize: 14, fontFamily: fonts.poppinsMedium, color: "#111827" },
  listItem: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: "#F9FAFB",
  },
  listItemSelected: { backgroundColor: "#F0FDF4" },
  listItemTxt:  { fontSize: 14, fontFamily: fonts.poppins, color: "#374151" },
  checkCircle: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },
  emptyTxt: { textAlign: "center", paddingVertical: 28, fontSize: 14, color: "#9CA3AF", fontFamily: fonts.poppins },

  // ── Schedule ──
  scheduleHint: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginBottom: 14, lineHeight: 19 },

  dayOverview: { flexDirection: "row", gap: 5, marginBottom: 14, flexWrap: "wrap" },
  dayOverviewPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1.5 },
  dayOverviewPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayOverviewPillOff: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
  dayOverviewText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  dayOverviewTextActive: { color: "#fff" },

  scheduleCard: {
    borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 14, marginBottom: 8,
    backgroundColor: "#FAFAFA", overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03, shadowRadius: 4, elevation: 1,
  },
  scheduleCardHeader: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 14, paddingVertical: 13, gap: 10,
  },
  scheduleCardDot:     { width: 9, height: 9, borderRadius: 5 },
  scheduleCardTitle:   { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  scheduleCardSummary: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginTop: 1 },
  scheduleCardActions: { flexDirection: "row", gap: 5, marginLeft: "auto" },
  scheduleEditBtn:     { padding: 7, borderRadius: 7, backgroundColor: "#F0FDF4" },
  scheduleDeleteBtn:   { padding: 7, borderRadius: 7, backgroundColor: "#FEF2F2" },

  scheduleEditor: {
    paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4,
    borderTopWidth: 1, borderTopColor: "#E5E7EB", backgroundColor: "#fff",
  },
  editorLabel: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#374151", marginBottom: 7, marginTop: 12 },

  editorDayRow: { flexDirection: "row", gap: 5, flexWrap: "wrap" },
  editorDayBtn: { paddingHorizontal: 9, paddingVertical: 8, borderRadius: 8, borderWidth: 1.5, borderColor: "#E5E7EB", backgroundColor: "#F9FAFB" },
  editorDayBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  editorDayBtnUsed: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB", opacity: 0.4 },
  editorDayText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#374151" },
  editorDayTextActive: { color: "#fff" },
  editorDayTextUsed: { color: "#9CA3AF" },

  editorTimeRow: { flexDirection: "row", alignItems: "flex-end", gap: 7 },
  editorTimeDash: { paddingBottom: 11, alignItems: "center" },
  editorTimeDashText: { fontSize: 16, color: "#9CA3AF", fontFamily: fonts.poppinsMedium },
  editorTimePicker: {
    flexDirection: "row", alignItems: "center", gap: 7,
    borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 11,
    paddingHorizontal: 11, paddingVertical: 11, backgroundColor: "#FAFAFA",
  },
  editorTimeText: { flex: 1, fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#111827" },

  editorSlotRow: { flexDirection: "row", gap: 6 },
  editorSlotBtn: { flex: 1, paddingVertical: 10, borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 8, alignItems: "center", backgroundColor: "#FAFAFA" },
  editorSlotBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  editorSlotText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#374151" },
  editorSlotTextActive: { color: "#fff" },

  slotPreview: {
    flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12,
    backgroundColor: colors.primary + "08", padding: 10, borderRadius: 9,
    borderWidth: 1, borderColor: colors.primary + "18",
  },
  slotPreviewText: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#374151", flex: 1 },

  addScheduleBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 13, borderStyle: "dashed",
    paddingVertical: 14, marginBottom: 6, backgroundColor: colors.primary + "06",
  },
  addIconCircle: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },
  addScheduleText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary },

  noScheduleHint: { alignItems: "center", paddingVertical: 22, gap: 7 },
  noScheduleIcon: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: colors.primary + "10",
    alignItems: "center", justifyContent: "center", marginBottom: 2,
  },
  noScheduleHintText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  noScheduleHintSub:  { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", textAlign: "center" },
});