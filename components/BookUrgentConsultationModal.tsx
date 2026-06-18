import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../supabase";
import { colors, fonts } from "@/constants/colors";
import { router } from "expo-router";

interface BookUrgentConsultationModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (data: {
    scheduledDate: string;
    consultationType: string;
    durationMinutes: string;
    amount: string;
    requestCreatedAt: string;
  }) => void;
}

type ConsultationType = "in-person" | "chat" | "video";

const BASE_RATES: Record<ConsultationType, number> = {
  "in-person": 2000,
  chat: 800,
  video: 900,
};

const CONSULTATION_DURATIONS: Record<ConsultationType, number> = {
  "in-person": 30,
  chat: 15,
  video: 15,
};

interface TimeSlot {
  time: string;
  available: boolean;
}

interface DoctorRecord {
  id: string | number;
  name: string;
  speciality: string;
  city: string;
  area?: string | null;
  working_hours?:
    | {
        start_time?: string;
        end_time?: string;
      }
    | string
    | null;
}

interface DoctorAvailability {
  doctor: DoctorRecord;
  slots: TimeSlot[];
  nextAvailableTime?: string;
}

interface DailyAvailabilityRow {
  doctor_id: string | number;
  start_time: string;
  end_time: string;
}

const DAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

const normalizeLocation = (value?: string | null) =>
  String(value || "").trim().toLowerCase();

const normalizeDbTime = (value?: string | null) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const parts = raw.split(":");
  if (parts.length < 2) return raw;
  const hours = parts[0].padStart(2, "0");
  const minutes = parts[1].padStart(2, "0");
  return `${hours}:${minutes}`;
};

const BookUrgentConsultationModal: React.FC<BookUrgentConsultationModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const [consultationType, setConsultationType] = useState<ConsultationType>("in-person");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [symptoms, setSymptoms] = useState("");
  const [loading, setLoading] = useState(false);
  const [availableDoctors, setAvailableDoctors] = useState<DoctorAvailability[]>([]);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [slotAvailability, setSlotAvailability] = useState<Record<string, number>>({});
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(false);

  // Reset form and fetch slots when modal opens
  useEffect(() => {
    if (visible) {
      setSelectedTime("");
      setSymptoms("");
      setConsultationType("in-person");
      setAvailableSlots([]);
      setSlotAvailability({});
      fetchAvailableDoctorsForToday();
    }
  }, [visible]);

  const parseWorkingHours = (workingHours: DoctorRecord["working_hours"]) => {
    if (!workingHours) return null;

    const parsed =
      typeof workingHours === "string"
        ? (() => {
            try {
              return JSON.parse(workingHours) as Record<string, any>;
            } catch {
              return null;
            }
          })()
        : workingHours;

    if (!parsed) return null;

    const todayKey = DAY_KEYS[new Date().getDay()];
    const hasFlatHours =
      typeof parsed.start_time === "string" || typeof parsed.end_time === "string";

    let dayHours: { start_time?: string; end_time?: string } | null = null;
    if (hasFlatHours) {
      dayHours = parsed as { start_time?: string; end_time?: string };
    } else {
      const match = Object.entries(parsed).find(([key, value]) => {
        if (!value || typeof value !== "object") return false;
        return key.trim().toLowerCase() === todayKey;
      });
      dayHours = match ? (match[1] as { start_time?: string; end_time?: string }) : null;
    }

    const startRaw = dayHours?.start_time?.trim();
    const endRaw = dayHours?.end_time?.trim();
    if (!startRaw || !endRaw) return null;

    const today = new Date();
    const start = parseTimeToDate(today, startRaw);
    const end = parseTimeToDate(today, endRaw);

    if (!start || !end) return null;

    if (end <= start) {
      end.setDate(end.getDate() + 1);
    }

    return { start, end };
  };

  const toDateKey = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const parseTimeToDate = (baseDate: Date, timeValue: string) => {
    const clean = timeValue.trim().toUpperCase();
    const normalized = clean.replace(/\s*(AM|PM)$/, " $1");
    let hours = 0;
    let minutes = 0;

    if (normalized.includes("AM") || normalized.includes("PM")) {
      const [timePart, meridiem] = normalized.split(/\s+/);
      if (!timePart || !meridiem) return null;
      const [h, m = "00"] = timePart.split(":");
      if (!h) return null;
      hours = Number(h);
      minutes = Number(m);

      if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;

      const isPm = meridiem === "PM";
      if (hours === 12) hours = isPm ? 12 : 0;
      if (isPm && hours < 12) hours += 12;
    } else {
      const [h, m] = clean.split(":");
      if (!h || !m) return null;
      hours = Number(h);
      minutes = Number(m);
      if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    }

    const result = new Date(baseDate);
    result.setHours(hours, minutes, 0, 0);
    return result;
  };

  const roundUpToNextSlot = (date: Date) => {
    const result = new Date(date);
    const minutes = result.getMinutes();
    const remainder = minutes % 30;
    if (remainder !== 0 || result.getSeconds() !== 0 || result.getMilliseconds() !== 0) {
      const increment = 30 - remainder;
      result.setMinutes(minutes + increment, 0, 0);
    } else {
      result.setSeconds(0, 0);
    }
    return result;
  };

  const formatTimeForDisplay = (time24: string) => {
    const [hoursStr, minutesStr] = time24.split(":");
    if (!hoursStr || !minutesStr) return time24;
    const hours = Number(hoursStr);
    const minutes = Number(minutesStr);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return time24;
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    return `${displayHours}:${minutesStr} ${period}`;
  };

  const getTimePeriod = (time24: string) => {
    const [hoursStr] = time24.split(":");
    if (!hoursStr) return "morning";
    const hours = Number(hoursStr);
    if (Number.isNaN(hours)) return "morning";
    if (hours >= 5 && hours < 12) return "morning";
    if (hours >= 12 && hours < 17) return "afternoon";
    if (hours >= 17 && hours < 21) return "evening";
    return "night";
  };

  const groupSlotsByPeriod = (slots: TimeSlot[]) => {
    const groups: Record<"morning" | "afternoon" | "evening" | "night", TimeSlot[]> = {
      morning: [],
      afternoon: [],
      evening: [],
      night: [],
    };

    slots.forEach((slot) => {
      const period = getTimePeriod(slot.time);
      groups[period].push(slot);
    });

    return [
      { key: "morning", label: "Morning", slots: groups.morning },
      { key: "afternoon", label: "Afternoon", slots: groups.afternoon },
      { key: "evening", label: "Evening", slots: groups.evening },
      { key: "night", label: "Night", slots: groups.night },
    ];
  };

  const buildSlotsForDoctor = (
    doctor: DoctorRecord,
    bookedTimes: Set<string>,
  ): TimeSlot[] => {
    const hours = parseWorkingHours(doctor.working_hours || null);
    if (!hours) return [];

    const now = new Date();
    const crossesMidnight = hours.end.getDate() !== hours.start.getDate();
    if (crossesMidnight && now < hours.start) {
      const endMinusDay = new Date(hours.end);
      endMinusDay.setDate(endMinusDay.getDate() - 1);
      if (now <= endMinusDay) {
        hours.start.setDate(hours.start.getDate() - 1);
        hours.end.setDate(hours.end.getDate() - 1);
      }
    }

    if (now >= hours.end) {
      return [];
    }

    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const start = roundUpToNextSlot(now > hours.start ? now : hours.start);
    const end = hours.end < endOfToday ? hours.end : endOfToday;

    if (start > end) return [];

    const slots: TimeSlot[] = [];
    const cursor = new Date(start);

    while (cursor <= end) {
      const timeString = `${cursor.getHours().toString().padStart(2, "0")}:${cursor
        .getMinutes()
        .toString()
        .padStart(2, "0")}`;
      const dateKey = toDateKey(cursor);
      const slotKey = `${dateKey} ${timeString}`;
      slots.push({
        time: timeString,
        available: !bookedTimes.has(slotKey),
      });
      cursor.setMinutes(cursor.getMinutes() + 30);
    }

    return slots;
  };

  const fetchAvailableDoctorsForToday = async () => {
    try {
      setLoadingDoctors(true);
      setLoadingSlots(true);

      // Get current user's city
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert("Error", "Please log in to book a consultation");
        return;
      }

      // Fetch user's city and area from users table
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("city, area")
        .eq("user_id", user.id)
        .single();

      if (userError || !userData?.city || !userData?.area) {
        Alert.alert("Error", "Unable to fetch your location. Please update your profile with city and area.");
        return;
      }

      const userCity = userData.city;
      const userArea = userData.area;
      const userCityNormalized = normalizeLocation(userCity);
      const userAreaNormalized = normalizeLocation(userArea);
      console.log("User city:", userCity, "User area:", userArea);

      // Check if patient already has confirmed appointments today
      const { data: patientConfirmedSlots } = await supabase
        .from("consultations")
        .select("scheduled_date")
        .eq("patient_id", user.id)
        .gte("scheduled_date", new Date().toISOString().split('T')[0] + 'T00:00:00')
        .lt("scheduled_date", new Date().toISOString().split('T')[0] + 'T23:59:59')
        .in("status", ["confirmed"]);

      const patientBookedTimes = new Set<string>();
      (patientConfirmedSlots || []).forEach((booking) => {
        const bookedTime = new Date(booking.scheduled_date);
        const timeString = `${bookedTime.getHours().toString().padStart(2, '0')}:${bookedTime.getMinutes().toString().padStart(2, '0')}`;
        patientBookedTimes.add(timeString);
      });

      // Fetch doctors only from the same city and area as the user
      const { data: doctors, error } = await supabase
        .from("doctors")
        .select("id, name, speciality, city, area, working_hours")
        .order("id", { ascending: true });

      if (error) throw error;

      const doctorRows = ((doctors || []) as DoctorRecord[]).filter(
        (doctor) =>
          normalizeLocation(doctor.city) === userCityNormalized &&
          normalizeLocation(doctor.area) === userAreaNormalized
      );
      if (doctorRows.length === 0) {
        setAvailableDoctors([]);
        Alert.alert("No Doctors Available", `No doctors found in ${userCity}, ${userArea} at this time.`);
        return;
      }

      const rangeStart = new Date();
      rangeStart.setHours(0, 0, 0, 0);
      const rangeEnd = new Date(rangeStart);
      rangeEnd.setHours(23, 59, 59, 999);
      const doctorIds = doctorRows.map((doc) => String(doc.id));

      const todayDayIndex = new Date().getDay();
      const { data: todayAvailabilities, error: availabilityError } = await supabase
        .from("doctor_availability")
        .select("doctor_id, start_time, end_time")
        .in("doctor_id", doctorIds)
        .eq("day_of_week", todayDayIndex)
        .eq("is_active", true);

      if (availabilityError) throw availabilityError;

      const availabilityMap = new Map<string, { start_time: string; end_time: string }>();
      (todayAvailabilities as DailyAvailabilityRow[] | null)?.forEach((row) => {
        const doctorId = String(row.doctor_id);
        if (availabilityMap.has(doctorId)) return;
        availabilityMap.set(doctorId, {
          start_time: normalizeDbTime(row.start_time),
          end_time: normalizeDbTime(row.end_time),
        });
      });

      const { data: bookedSlots, error: bookedError } = await supabase
        .from("consultations")
        .select("doctor_id, scheduled_date")
        .in("doctor_id", doctorIds)
        .gte("scheduled_date", rangeStart.toISOString())
        .lt("scheduled_date", rangeEnd.toISOString())
        .in("status", ["confirmed"]);

      if (bookedError) throw bookedError;

      const bookedMap = new Map<string, Set<string>>();
      (bookedSlots || []).forEach((booking) => {
        const bookedTime = new Date(booking.scheduled_date);
        const timeString = `${bookedTime
          .getHours()
          .toString()
          .padStart(2, "0")}:${bookedTime
          .getMinutes()
          .toString()
          .padStart(2, "0")}`;
        const dateKey = toDateKey(bookedTime);
        const slotKey = `${dateKey} ${timeString}`;
        const doctorId = String(booking.doctor_id);
        if (!bookedMap.has(doctorId)) {
          bookedMap.set(doctorId, new Set());
        }
        bookedMap.get(doctorId)?.add(slotKey);
      });

      const availability: DoctorAvailability[] = doctorRows
        .map((doc) => {
          const doctorId = String(doc.id);
          const fallbackHours = availabilityMap.get(doctorId);
          const effectiveDoctor =
            parseWorkingHours(doc.working_hours || null) || !fallbackHours
              ? doc
              : {
                  ...doc,
                  working_hours: {
                    start_time: fallbackHours.start_time,
                    end_time: fallbackHours.end_time,
                  },
                };
          const bookedTimes = bookedMap.get(String(doc.id)) || new Set();
          const slots = buildSlotsForDoctor(effectiveDoctor, bookedTimes);
          const nextAvailable = slots.find((slot) => slot.available)?.time;
          return {
            doctor: effectiveDoctor,
            slots,
            nextAvailableTime: nextAvailable,
          };
        })
        .filter((entry) => entry.nextAvailableTime !== undefined); // Only show doctors with available slots

      setAvailableDoctors(availability);

      const slotCountMap: Record<string, number> = {};
      availability.forEach((entry) => {
        entry.slots.forEach((slot) => {
          if (!slot.available) return;
          slotCountMap[slot.time] = (slotCountMap[slot.time] || 0) + 1;
        });
      });

      const combinedSlots = Object.keys(slotCountMap)
        .sort((a, b) => {
          const [aH, aM] = a.split(":").map(Number);
          const [bH, bM] = b.split(":").map(Number);
          return aH * 60 + aM - (bH * 60 + bM);
        })
        .filter((time) => !patientBookedTimes.has(time)) // Hide slots where patient already has confirmed appointment
        .map((time) => ({ time, available: true }));

      // Filter slotCountMap too
      const filteredSlotCountMap: Record<string, number> = {};
      Object.keys(slotCountMap).forEach((time) => {
        if (!patientBookedTimes.has(time)) {
          filteredSlotCountMap[time] = slotCountMap[time];
        }
      });

      setSlotAvailability(filteredSlotCountMap);
      setAvailableSlots(combinedSlots);
      if (combinedSlots.length > 0) {
        setSelectedTime(combinedSlots[0].time);
      } else {
        setSelectedTime("");
      }

      if (availability.length === 0) {
        Alert.alert("No Doctors Available", `No doctors are available in ${userCity}, ${userArea} right now. Please try again later.`);
      }

      if (availability.length === 0) {
        setSelectedTime("");
      }
    } catch (error) {
      console.error("Error fetching doctors:", error);
      Alert.alert("Error", "Failed to load available doctors");
      setAvailableDoctors([]);
      setAvailableSlots([]);
      setSlotAvailability({});
      setSelectedTime("");
    } finally {
      setLoadingDoctors(false);
      setLoadingSlots(false);
    }
  };

  const getEligibleDoctorsForTime = (time: string) =>
    availableDoctors.filter((entry) =>
      entry.slots.some((slot) => slot.time === time && slot.available)
    );

  const calculateUrgentFee = () => {
    const base = BASE_RATES[consultationType] || 0;
    return base;
  };

  const handleBookUrgentConsultation = async () => {
    // Validation
    if (availableDoctors.length === 0) {
      Alert.alert("Required", "No doctors are available right now");
      return;
    }

    if (!selectedTime) {
      Alert.alert("Required", "Please select a time slot");
      return;
    }

    const eligibleDoctors = getEligibleDoctorsForTime(selectedTime);
    if (eligibleDoctors.length === 0) {
      Alert.alert(
        "Unavailable",
        "No doctors are available at this time. Please pick another slot."
      );
      return;
    }

    if (!symptoms.trim()) {
      Alert.alert("Required", "Please describe your urgent health concerns");
      return;
    }

    if (symptoms.trim().length < 15) {
      Alert.alert(
        "Required",
        "Please provide detailed description of your urgent symptoms (at least 15 characters)"
      );
      return;
    }

    // Get current user synchronously (needed for navigation params)
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      Alert.alert("Error", "You must be logged in");
      return;
    }

    // Get user ID synchronously (needed for navigation params)
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("user_id, area")
      .eq("email", session.user.email)
      .single();

    if (userError || !userData) {
      Alert.alert("Error", "User not found");
      return;
    }

    // Create scheduled datetime for TODAY
    const today = new Date();
    const [hours, minutes] = selectedTime.split(":").map(Number);
    const scheduledDateTime = new Date(today);
    scheduledDateTime.setHours(hours, minutes, 0, 0);

    const eligibleDoctorIds = eligibleDoctors.map((entry) => String(entry.doctor.id));

    // Check if patient already has a confirmed appointment at this time
    const { data: patientExisting } = await supabase
      .from("consultations")
      .select("consultation_id")
      .eq("patient_id", userData.user_id)
      .eq("scheduled_date", scheduledDateTime.toISOString())
      .in("status", ["confirmed"])
      .maybeSingle();

    if (patientExisting) {
      Alert.alert(
        "Already Booked",
        "You already have a confirmed appointment at this time."
      );
      fetchAvailableDoctorsForToday();
      return;
    }

    // Verify slot is still available for eligible doctors
    const { data: existingBookings, error: bookingError } = await supabase
      .from("consultations")
      .select("doctor_id")
      .in("doctor_id", eligibleDoctorIds)
      .eq("scheduled_date", scheduledDateTime.toISOString())
      .eq("status", "confirmed");

    if (bookingError) {
      Alert.alert("Error", bookingError.message || "Failed to verify slot availability");
      return;
    }

    const busyDoctorIds = new Set(
      (existingBookings || []).map((booking) => String(booking.doctor_id))
    );

    const finalDoctors = eligibleDoctors.filter(
      (entry) => !busyDoctorIds.has(String(entry.doctor.id))
    );

    const skippedDoctorsCount = eligibleDoctors.length - finalDoctors.length;

    if (finalDoctors.length === 0) {
      Alert.alert(
        "Unavailable",
        "This time slot is no longer available. Please select another."
      );
      fetchAvailableDoctorsForToday();
      return;
    }

    const amount = calculateUrgentFee();


    const createdAt = new Date().toISOString();

    // Close modal immediately (non-blocking)
    onClose();
    
    // Pass urgent request details to parent so it can show as overlay
    // This keeps tabs accessible
    onSuccess?.({
      scheduledDate: scheduledDateTime.toISOString(),
      consultationType,
      durationMinutes: String(CONSULTATION_DURATIONS[consultationType]),
      amount: String(amount),
      requestCreatedAt: createdAt,
    });

    if (skippedDoctorsCount > 0) {
      Alert.alert(
        "Limited Availability",
        "Some doctors were unavailable at this time; request sent to available doctors."
      );
    }

    // Submit the urgent request in the background (non-blocking)
    // This broadcasts to all available doctors
    // The consultations table will be populated once a doctor accepts
    const doctorIds = finalDoctors.map((entry) => entry.doctor.id);
    submitUrgentRequestInBackground(
      {
        patient_id: userData.user_id,
        symptoms: symptoms.trim(),
        consultation_type: consultationType,
        scheduled_date: scheduledDateTime.toISOString(),
        duration_minutes: CONSULTATION_DURATIONS[consultationType],
        amount,
      },
      doctorIds
    );
  };

  // Submit urgent request in the background without blocking the UI
  const submitUrgentRequestInBackground = async (
    requestData: {
      patient_id: string;
      symptoms: string;
      consultation_type: string;
      scheduled_date: string;
      duration_minutes: number;
      amount: number;
    },
    doctorIds: Array<string | number>
  ) => {
    try {
      if (!doctorIds.length) {
        return;
      }

      // Get user email for consultation request
      const { data: { session } } = await supabase.auth.getSession();
      const userEmail = session?.user?.email;

      const { data: userData } = await supabase
        .from("users")
        .select("full_name")
        .eq("email", userEmail)
        .single();

      const userName = userData?.full_name || "Patient";

      // Broadcast urgent consultation request to all available doctors
      // Doctors will see this and can accept it
      // Once a doctor accepts, consultations table will be populated with only that doctor
      try {
        const consultationRequests = doctorIds.map(doctorId => ({
          user_id: requestData.patient_id,
          doctor_id: doctorId,
          user_name: userName,
          user_email: userEmail,
          status: "pending",
          symptoms: requestData.symptoms ? [{ name: requestData.symptoms, severity: 'severe' }] : [],
          foods: [],
          prediction_result: null,
          medical_history: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));

        const { error: requestError } = await supabase
          .from("consultation_requests")
          .insert(consultationRequests);

        if (requestError) {
          console.error("Error broadcasting urgent request to doctors:", requestError.message);
        } else {
          console.log("Urgent consultation request broadcasted to all available doctors");
        }

        // Also insert into consultations table so doctors can see it in their appointments
        let insertedCount = 0;
        let skippedCount = 0;

        for (const doctorId of doctorIds) {
          const { error: consultationError } = await supabase
            .from("consultations")
            .insert({
              patient_id: requestData.patient_id,
              doctor_id: doctorId,
              scheduled_date: requestData.scheduled_date,
              consultation_type: requestData.consultation_type,
              duration_minutes: requestData.duration_minutes,
              amount: requestData.amount,
              status: "pending",
              payment_status: "pending",
              symptoms: requestData.symptoms,
              is_urgent: true,
              created_at: new Date().toISOString(),
            });

          if (consultationError) {
            const message = consultationError.message || "";
            if (/already has a consultation at this time/i.test(message)) {
              skippedCount += 1;
              continue;
            }
            console.error(
              `Error inserting urgent consultation for doctor ${String(doctorId)}:`,
              consultationError.message
            );
            continue;
          }

          insertedCount += 1;
        }

        if (skippedCount > 0) {
          Alert.alert(
            "Limited Availability",
            "Some doctors were unavailable at this time; request sent to available doctors."
          );
        }

        if (insertedCount === 0) {
          Alert.alert(
            "No Slots Available",
            "Doctors became unavailable at this time. Please try another urgent time slot."
          );
        } else {
          console.log(`Urgent consultations inserted for ${insertedCount} doctors`);
        }
      } catch (err) {
        console.error("Error creating urgent consultation request:", err);
      }
    } catch (err) {
      console.error("Background urgent request error:", err);
      // Error is logged but doesn't block UI
    }
  };

  const today = new Date();
  const todayStr = today.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const doctorsForSelectedTime = selectedTime
    ? slotAvailability[selectedTime] || 0
    : 0;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Urgent Header */}
          <View style={styles.urgentHeader}>
            <View style={styles.headerContent}>
              {/* <View style={styles.urgentBadge}>
                <Ionicons name="alert-circle" size={20} color="#fff" />
                <Text style={styles.urgentBadgeText}>URGENT REQUEST</Text>
              </View> */}
              <Text style={styles.title}>Emergency Appointment</Text>
              <Text style={styles.subtitle}>Request sent to all available doctors</Text>
              <Text style={styles.dateText}>Today - {todayStr}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>
            <View style={styles.urgencyNotice}>
              <Ionicons name="information-circle" size={18} color="#b91c1c" />
              <Text style={styles.urgencyNoticeText}>
                Urgent means same-day appointment. For next-day or later, use Regular Booking.
              </Text>
            </View>
            {/* Appointment Type */}
            <Text style={styles.label}>Appointment Type</Text>
            <View style={styles.typeRow}>
              <TouchableOpacity
                style={[
                  styles.typeOption,
                  consultationType === "in-person" && styles.typeOptionActive,
                ]}
                onPress={() => setConsultationType("in-person")}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="location"
                  size={24}
                  color={consultationType === "in-person" ? "#fff" : "#dc2626"}
                />
                <Text
                  style={[
                    styles.typeText,
                    consultationType === "in-person" && styles.typeTextActive,
                  ]}
                >
                  In-Person
                </Text>
                <Text
                  style={[
                    styles.typePrice,
                    consultationType === "in-person" && styles.typePriceActive,
                  ]}
                >
                  PKR {BASE_RATES["in-person"]}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typeOption,
                  consultationType === "chat" && styles.typeOptionActive,
                ]}
                onPress={() => setConsultationType("chat")}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="chatbubble"
                  size={24}
                  color={consultationType === "chat" ? "#fff" : "#dc2626"}
                />
                <Text
                  style={[
                    styles.typeText,
                    consultationType === "chat" && styles.typeTextActive,
                  ]}
                >
                  Chat
                </Text>
                <Text
                  style={[
                    styles.typePrice,
                    consultationType === "chat" && styles.typePriceActive,
                  ]}
                >
                  PKR {BASE_RATES.chat}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.typeOption,
                  consultationType === "video" && styles.typeOptionActive,
                ]}
                onPress={() => setConsultationType("video")}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="videocam"
                  size={24}
                  color={consultationType === "video" ? "#fff" : "#dc2626"}
                />
                <Text
                  style={[
                    styles.typeText,
                    consultationType === "video" && styles.typeTextActive,
                  ]}
                >
                  Video
                </Text>
                <Text
                  style={[
                    styles.typePrice,
                    consultationType === "video" && styles.typePriceActive,
                  ]}
                >
                  PKR {BASE_RATES.video}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.durationText}>
              Duration: {CONSULTATION_DURATIONS[consultationType]} min
            </Text>


            {/* Available Doctors Summary */}
            <Text style={styles.label}>Available Doctors (Today)</Text>
            {loadingDoctors ? (
              <View style={styles.loadingSlots}>
                <ActivityIndicator size="small" color="#dc2626" />
                <Text style={styles.loadingText}>Loading doctors...</Text>
              </View>
            ) : availableDoctors.length === 0 || availableSlots.length === 0 ? (
              <View style={styles.noSlots}>
                <Ionicons name="medkit" size={40} color="#d1d5db" />
                <Text style={styles.noSlotsText}>No doctors available for request</Text>
                <Text style={styles.noSlotsSubtext}>
                  Please try scheduling a regular appointment
                </Text>
              </View>
            ) : (
              <View style={styles.summaryCard}>
                <Ionicons name="people" size={20} color="#dc2626" />
                <Text style={styles.summaryText}>
                  {doctorsForSelectedTime} doctor
                  {doctorsForSelectedTime !== 1 ? "s" : ""} can receive your request
                  
                </Text>
              </View>
            )}

            {/* Time Selection */}
            <Text style={styles.label}>Select Time (Today)</Text>
            {loadingSlots ? (
              <View style={styles.loadingSlots}>
                <ActivityIndicator size="small" color="#dc2626" />
                <Text style={styles.loadingText}>Loading available slots...</Text>
              </View>
            ) : availableSlots.length === 0 ? (
              <View style={styles.noSlots}>
                <Ionicons name="time" size={40} color="#d1d5db" />
                <Text style={styles.noSlotsText}>No available slots today</Text>
                <Text style={styles.noSlotsSubtext}>
                  Please try scheduling a regular appointment
                </Text>
              </View>
            ) : (
              <View style={styles.timeGroups}>
                {groupSlotsByPeriod(availableSlots)
                  .filter((group) => group.slots.length > 0)
                  .map((group) => (
                    <View key={group.key} style={styles.timeGroup}>
                      <Text style={styles.timeGroupLabel}>{group.label}</Text>
                      <View style={styles.timeGrid}>
                        {group.slots.map((slot) => (
                          <TouchableOpacity
                            key={slot.time}
                            style={[
                              styles.timeOption,
                              !slot.available && styles.timeOptionDisabled,
                              selectedTime === slot.time &&
                                slot.available &&
                                styles.timeOptionActive,
                            ]}
                            onPress={() => slot.available && setSelectedTime(slot.time)}
                            disabled={!slot.available}
                          >
                            <Text
                              style={[
                                styles.timeText,
                                !slot.available && styles.timeTextDisabled,
                                selectedTime === slot.time &&
                                  slot.available &&
                                  styles.timeTextActive,
                              ]}
                            >
                              {formatTimeForDisplay(slot.time)}
                            </Text>
                            {!slot.available && (
                              <Text style={styles.bookedLabel}>Booked</Text>
                            )}
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  ))}
              </View>
            )}

            {selectedTime && slotAvailability[selectedTime] && (
              <View style={styles.slotCountRow}>
                <Ionicons name="people" size={16} color="#b91c1c" />
                <Text style={styles.slotCountText}>
                  {slotAvailability[selectedTime]} doctor
                  {slotAvailability[selectedTime] !== 1 ? "s" : ""} available at this time
                </Text>
              </View>
            )}

            {/* Health Concerns */}
             <Text style={styles.label}>Describe Your Urgent Symptoms *</Text>
            <TextInput
              style={styles.textArea}
              multiline
              numberOfLines={4}
              value={symptoms}
              onChangeText={setSymptoms}
              placeholder="Please describe your urgent symptoms or medical emergency..."
              placeholderTextColor="#9CA3AF"
           
            /> 

            {/* Fee Summary */}
            <View style={styles.feeSummary}>
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}> Appointment Fee:</Text>
                <Text style={styles.feeValue}>PKR {BASE_RATES[consultationType]}</Text>
              </View>
              {/* <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Total Urgent Fee:</Text>
                <Text style={styles.feeValue}>PKR {calculateUrgentFee()}</Text>
              </View> */}
           
            </View>

            {/* Book Button */}
            <TouchableOpacity
              style={[styles.bookBtn, loading && styles.bookBtnDisabled]}
              onPress={handleBookUrgentConsultation}
              disabled={loading || availableSlots.length === 0}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="alert-circle" size={20} color="#fff" />
                  <Text style={styles.bookText}>Request Urgent Appointment</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={{ height: 20 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    paddingTop: 0,
    marginBottom: 40,
  },
  scrollView: {
    paddingHorizontal: 20,
  },
  urgencyNotice: {
    marginTop: 16,
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  urgencyNoticeText: {
    flex: 1,
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#7f1d1d",
    lineHeight: 18,
  },

  // Urgent Header
  urgentHeader: {
    backgroundColor: "#dc2626",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  headerContent: {
    flex: 1,
  },
  urgentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  urgentBadgeText: {
    fontSize: 12,
    fontFamily: fonts.poppinsBold,
    color: "#fff",
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 22,
    fontFamily: fonts.poppinsBold,
    color: "#fff",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: "rgba(255, 255, 255, 0.9)",
  },
  dateText: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "rgba(255, 255, 255, 0.8)",
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  label: {
    marginTop: 20,
    marginBottom: 12,
    fontSize: 15,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
  },

  // Consultation Type
  typeRow: {
    flexDirection: "row",
    gap: 10,
    flexWrap: "wrap",
  },
  typeOption: {
    flex: 1,
    padding: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    alignItems: "center",
    gap: 8,
    minWidth: "30%",
  },
  typeOptionActive: {
    backgroundColor: "#dc2626",
    borderColor: "#dc2626",
  },
  typeText: {
    fontSize: 12,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
  },
  typeTextActive: {
    color: "#fff",
  },
  typePrice: {
    fontSize: 11,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  typePriceActive: {
    color: "#fff",
  },
  durationText: {
    marginTop: 10,
    fontSize: 16,
    textAlign: "center",
    fontFamily: fonts.poppinsSemiBold,
    color: "#6B7280",
  },

  // Doctor List
  doctorList: {
    gap: 10,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  summaryText: {
    flex: 1,
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: "#991B1B",
  },
  doctorCard: {
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    backgroundColor: "#fff",
  },
  doctorCardActive: {
    borderColor: "#dc2626",
    backgroundColor: "#FEF2F2",
  },
  doctorHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  doctorName: {
    fontSize: 15,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
  },
  doctorNameActive: {
    color: "#dc2626",
  },
  doctorMeta: {
    marginTop: 4,
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  doctorMetaActive: {
    color: "#9F1239",
  },
  doctorNext: {
    fontSize: 11,
    fontFamily: fonts.poppinsSemiBold,
    color: "#dc2626",
  },
  doctorNextActive: {
    color: "#991B1B",
  },

  // Time Selection
  timeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  timeGroups: {
    gap: 16,
  },
  timeGroup: {
    gap: 10,
  },
  timeGroupLabel: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: "#6B7280",
  },
  timeOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    minWidth: "30%",
    alignItems: "center",
  },
  timeOptionActive: {
    backgroundColor: "#dc2626",
    borderColor: "#dc2626",
  },
  timeOptionDisabled: {
    backgroundColor: "#F3F4F6",
    borderColor: "#E5E7EB",
  },
  timeText: {
    fontSize: 14,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
  },
  timeTextActive: {
    color: "#fff",
  },
  timeTextDisabled: {
    color: "#9CA3AF",
  },
  bookedLabel: {
    fontSize: 10,
    fontFamily: fonts.poppinsMedium,
    color: "#EF4444",
    marginTop: 2,
  },
  loadingSlots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  noSlots: {
    alignItems: "center",
    paddingVertical: 30,
  },
  noSlotsText: {
    fontSize: 15,
    fontFamily: fonts.poppinsSemiBold,
    color: "#6B7280",
    marginTop: 12,
  },
  noSlotsSubtext: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#9CA3AF",
    marginTop: 4,
  },
  slotCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  slotCountText: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#991B1B",
  },

  // Text Areas
  textArea: {
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
    textAlignVertical: "top",
    backgroundColor: "#F9FAFB",
  },

  // Fee Summary
  feeSummary: {
    backgroundColor: "#FEE2E2",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  feeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  feeLabel: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: "#7f1d1d",
  },
  feeValue: {
    fontSize: 13,
    fontFamily: fonts.poppinsBold,
    color: "#dc2626",
  },
  feeNote: {
    fontSize: 11,
    fontFamily: fonts.poppinsMedium,
    color: "#b91c1c",
    marginTop: 8,
  },

  // Book Button
  bookBtn: {
    backgroundColor: "#dc2626",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  bookBtnDisabled: {
    opacity: 0.6,
  },
  bookText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: fonts.poppinsBold,
  },
});

export default BookUrgentConsultationModal;