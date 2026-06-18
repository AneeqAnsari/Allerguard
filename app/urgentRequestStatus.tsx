import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Animated,
  Easing,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/supabase";
import { colors, fonts } from "@/constants/colors";
import PaymentModal from "@/components/PaymentModal";
import { RealtimeChannel } from "@supabase/supabase-js";

const REQUEST_TIMEOUT_MS = 2 * 60 * 1000;
const POLL_INTERVAL_MS = 5000;

interface ConsultationDetail {
  consultation_id: string;
  scheduled_date: string;
  consultation_type: string;
  duration_minutes: number;
  symptoms: string;
  status: string;
  amount: number;
  payment_status: string;
  doctor_name: string;
  doctor_speciality: string;
  doctor_city: string;
}

export default function UrgentRequestStatus() {
  const params = useLocalSearchParams<{
    scheduledDate?: string;
    consultationType?: string;
    durationMinutes?: string;
    amount?: string;
    requestCreatedAt?: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [remainingMs, setRemainingMs] = useState(REQUEST_TIMEOUT_MS);
  const [acceptedConsultation, setAcceptedConsultation] =
    useState<ConsultationDetail | null>(null);
  const [hasShownAcceptedAlert, setHasShownAcceptedAlert] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userArea, setUserArea] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const pollRef = useRef<number | null>(null);
  const realtimeRef = useRef<RealtimeChannel | null>(null);

  // Animated values for expanding circles
  const circle1Scale = useRef(new Animated.Value(0)).current;
  const circle2Scale = useRef(new Animated.Value(0)).current;
  const circle3Scale = useRef(new Animated.Value(0)).current;
  const circle1Opacity = useRef(new Animated.Value(1)).current;
  const circle2Opacity = useRef(new Animated.Value(1)).current;
  const circle3Opacity = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const scheduledDate = params.scheduledDate;
  const requestedType = params.consultationType || "urgent";
  const requestedDuration = Number(params.durationMinutes || "0");
  const requestedAmount = Number(params.amount || "0");

  const requestStart = useMemo(() => {
    if (params.requestCreatedAt) {
      const parsed = new Date(params.requestCreatedAt).getTime();
      if (!Number.isNaN(parsed)) return parsed;
    }
    return Date.now();
  }, [params.requestCreatedAt]);

  // Start expanding circle animations
  useEffect(() => {
    const createExpandAnimation = (
      scaleValue: Animated.Value,
      opacityValue: Animated.Value,
      delay: number
    ) => {
      return Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(scaleValue, {
              toValue: 2.5,
              duration: 3000,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(opacityValue, {
              toValue: 0,
              duration: 3000,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
        ])
      );
    };

    // Start all three circles with staggered delays
    const anim1 = createExpandAnimation(circle1Scale, circle1Opacity, 0);
    const anim2 = createExpandAnimation(circle2Scale, circle2Opacity, 1000);
    const anim3 = createExpandAnimation(circle3Scale, circle3Opacity, 2000);

    anim1.start();
    anim2.start();
    anim3.start();

    // Pulse animation for center icon
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    pulseAnimation.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
      pulseAnimation.stop();
    };
  }, []);

  useEffect(() => {
    if (!scheduledDate) {
      Alert.alert("Error", "Missing request details.", [
        { text: "OK", onPress: () => router.back() },
      ]);
      return;
    }

    let isActive = true;

    const init = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (!isActive) return;

      if (error || !user) {
        Alert.alert("Error", "Please log in to continue.");
        router.replace("/(auth)/sign-in");
        return;
      }

      setUserId(user.id);
      setUserEmail(user.email || null);

      // Fetch user's area
      try {
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("area")
          .eq("user_id", user.id)
          .single();

        if (!userError && userData?.area) {
          setUserArea(userData.area);
        }
      } catch (err) {
        console.error("Error fetching user area:", err);
      }

      startTimer();
      startPolling(user.id, scheduledDate);
      startRealtimeAcceptanceListener(user.id, scheduledDate);
    };

    init();

    return () => {
      isActive = false;
      if (timerRef.current) clearInterval(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
      if (realtimeRef.current) {
        supabase.removeChannel(realtimeRef.current);
        realtimeRef.current = null;
      }
    };
  }, [scheduledDate, requestStart]);

  const setAcceptedByConsultationId = async (consultationId: string, fallbackRow?: any) => {
    try {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      setRemainingMs(0);

      if (fallbackRow) {
        setAcceptedConsultation({
          consultation_id: consultationId,
          scheduled_date: fallbackRow.scheduled_date || scheduledDate || new Date().toISOString(),
          consultation_type: fallbackRow.consultation_type || requestedType,
          duration_minutes: Number(fallbackRow.duration_minutes || requestedDuration || 0),
          symptoms: "",
          status: fallbackRow.status || "confirmed",
          amount: Number(fallbackRow.amount || requestedAmount || 0),
          payment_status: fallbackRow.payment_status || "pending",
          doctor_name: "A doctor",
          doctor_speciality: "",
          doctor_city: "",
        } as ConsultationDetail);
      }

      const { data: details, error: detailsError } = await supabase
        .from("consultation_details")
        .select("*")
        .eq("consultation_id", consultationId)
        .single();

      if (detailsError) throw detailsError;

      setAcceptedConsultation(details as ConsultationDetail);
    } catch (err) {
      console.error("Urgent consultation details fetch error:", err);
    }
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      const remaining = requestStart + REQUEST_TIMEOUT_MS - Date.now();
      setRemainingMs(Math.max(0, remaining));
    }, 1000);
  };

  const startPolling = (patientId: string, requestDate: string) => {
    if (pollRef.current) clearInterval(pollRef.current);

    const matchesRequestedConsultation = (row: any) => {
      if (!row) return false;

      const rowTs = new Date(row.scheduled_date || "").getTime();
      const reqTs = new Date(requestDate || "").getTime();
      const scheduleMatches = !Number.isNaN(rowTs) && !Number.isNaN(reqTs)
        ? Math.abs(rowTs - reqTs) <= 60 * 1000
        : String(row.scheduled_date || "") === String(requestDate || "");

      const typeMatches =
        String(row.consultation_type || "").toLowerCase() ===
        String(requestedType || "").toLowerCase();
      const durationMatches = Number(row.duration_minutes || 0) === Number(requestedDuration || 0);
      const amountMatches = Number(row.amount || 0) === Number(requestedAmount || 0);

      return scheduleMatches && typeMatches && durationMatches && amountMatches;
    };

    const checkAcceptance = async () => {
      try {
        const { data: consultations, error } = await supabase
          .from("consultations")
          .select("consultation_id, scheduled_date, consultation_type, duration_minutes, amount, status, is_urgent")
          .eq("patient_id", patientId)
          .eq("status", "confirmed")
          .eq("is_urgent", true)
          .order("updated_at", { ascending: false })
          .limit(20);

        if (error) throw error;

        const matched = (consultations || []).find((row: any) => matchesRequestedConsultation(row));

        if (matched?.consultation_id) {
          await setAcceptedByConsultationId(matched.consultation_id, matched);
        }
      } catch (err) {
        console.error("Urgent acceptance check error:", err);
      } finally {
        setLoading(false);
      }
    };

    checkAcceptance();
    pollRef.current = setInterval(checkAcceptance, POLL_INTERVAL_MS);
  };

  const startRealtimeAcceptanceListener = (patientId: string, requestDate: string) => {
    if (realtimeRef.current) {
      supabase.removeChannel(realtimeRef.current);
      realtimeRef.current = null;
    }

    const isSameRequest = (row: {
      patient_id?: string;
      scheduled_date?: string;
      consultation_type?: string;
      duration_minutes?: number;
      amount?: number;
      status?: string;
      is_urgent?: boolean;
      consultation_id?: string;
    }) => {
      if (!row) return false;
      if (row.patient_id !== patientId) return false;
      if (!row.is_urgent) return false;
      if (row.status !== "confirmed") return false;

      const rowTs = new Date(row.scheduled_date || "").getTime();
      const reqTs = new Date(requestDate || "").getTime();
      const scheduleMatches = !Number.isNaN(rowTs) && !Number.isNaN(reqTs)
        ? Math.abs(rowTs - reqTs) <= 60 * 1000
        : String(row.scheduled_date || "") === String(requestDate || "");

      const typeMatches =
        String(row.consultation_type || "").toLowerCase() ===
        String(requestedType || "").toLowerCase();
      const durationMatches = Number(row.duration_minutes || 0) === Number(requestedDuration || 0);
      const amountMatches = Number(row.amount || 0) === Number(requestedAmount || 0);

      return scheduleMatches && typeMatches && durationMatches && amountMatches;
    };

    realtimeRef.current = supabase
      .channel(`urgent-status-${patientId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "consultations",
          filter: `patient_id=eq.${patientId}`,
        },
        async (payload) => {
          const row = payload.new as {
            patient_id?: string;
            scheduled_date?: string;
            consultation_type?: string;
            duration_minutes?: number;
            amount?: number;
            status?: string;
            is_urgent?: boolean;
            consultation_id?: string;
          };

          if (isSameRequest(row) && row.consultation_id) {
            await setAcceptedByConsultationId(String(row.consultation_id), row);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "consultations",
          filter: `patient_id=eq.${patientId}`,
        },
        async (payload) => {
          const row = payload.new as {
            patient_id?: string;
            scheduled_date?: string;
            consultation_type?: string;
            duration_minutes?: number;
            amount?: number;
            status?: string;
            is_urgent?: boolean;
            consultation_id?: string;
          };

          if (isSameRequest(row) && row.consultation_id) {
            await setAcceptedByConsultationId(String(row.consultation_id), row);
          }
        }
      )
      .subscribe();
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatRemaining = (ms: number) => {
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const handlePaymentSuccess = async (consultationId: string) => {
    try {
      const { error } = await supabase
        .from("consultations")
        .update({
          payment_status: "paid",
          updated_at: new Date().toISOString(),
        })
        .eq("consultation_id", consultationId);

      if (error) throw error;

      if (acceptedConsultation) {
        setAcceptedConsultation({
          ...acceptedConsultation,
          payment_status: "paid",
        });
      }

      Alert.alert("Success", "Payment processed successfully!");
      setPaymentModalVisible(false);
    } catch (error: any) {
      console.error("Payment status update error:", error);
      Alert.alert(
        "Error",
        "Payment succeeded but status update failed. Please contact support."
      );
    }
  };

 

  const goToConsultations = () => {
  router.replace({
    pathname: "/(tabs)/consultations",
    params: { openTab: "urgent" },
  });
};
  useEffect(() => {
    if (!acceptedConsultation || hasShownAcceptedAlert) return;

    setHasShownAcceptedAlert(true);
 
Alert.alert(
  "Request Accepted! 🎉",
  "A doctor accepted your urgent request.",
  [
    {
      text: "Open Appointment",
      onPress: goToConsultations,
    },
    { text: "Stay Here", style: "cancel" },
  ]
);
  }, [acceptedConsultation, hasShownAcceptedAlert]);

  const isAccepted = Boolean(acceptedConsultation);
  const isTimedOut = remainingMs === 0 && !isAccepted;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={goToConsultations} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Urgent Request</Text>
          <View style={styles.headerSpacer} />
        </View>

        {loading && !isAccepted ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Checking for doctor response...</Text>
          </View>
        ) : isAccepted && acceptedConsultation ? (
          <View style={styles.statusCard}>
            <View style={styles.acceptedNoticeCard}>
              <Ionicons name="checkmark-done-circle" size={20} color="#166534" />
              <Text style={styles.acceptedNoticeText}>
                Your urgent request has been accepted. Open the Consultations tab to view full details.
              </Text>
            </View>

            <View style={styles.statusHeader}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark-circle" size={32} color="#16A34A" />
              </View>
              <View style={styles.statusTextWrap}>
                <Text style={styles.statusTitle}>A Doctor accepted your request</Text>
                
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.cardTitle}>Doctor Details</Text>
              <Text style={styles.infoText}>Dr. {acceptedConsultation.doctor_name}</Text>
              <Text style={styles.infoSubtext}>
                {acceptedConsultation.doctor_speciality} • {acceptedConsultation.doctor_city}
              </Text>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.cardTitle}>Appointment Details</Text>
              <Text style={styles.infoRow}>Date & Time</Text>
              <Text style={styles.infoValue}>
                {formatDateTime(acceptedConsultation.scheduled_date)}
              </Text>
              <Text style={styles.infoRow}>Type</Text>
              <Text style={styles.infoValue}>{acceptedConsultation.consultation_type}</Text>
              <Text style={styles.infoRow}>Duration</Text>
              <Text style={styles.infoValue}>{acceptedConsultation.duration_minutes} minutes</Text>
              <Text style={styles.infoRow}>Fee</Text>
              <Text style={styles.infoValue}>PKR {acceptedConsultation.amount}</Text>
              <Text style={styles.infoRow}>Payment Status</Text>
              <Text style={styles.infoValue}>{acceptedConsultation.payment_status}</Text>
            </View>

            <TouchableOpacity
              style={styles.appointmentsButton}
              onPress={goToConsultations}
            >
              <Ionicons name="calendar" size={18} color="#fff" />
              <Text style={styles.appointmentsButtonText}>Go to Consultations Tab</Text>
            </TouchableOpacity>

            {acceptedConsultation.payment_status !== "paid" && (
              <TouchableOpacity
                style={styles.payButton}
                onPress={() => setPaymentModalVisible(true)}
              >
                <Ionicons name="card" size={18} color="#fff" />
                <Text style={styles.payButtonText}>Pay Now</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.statusCard}>
            {isTimedOut ? (
              <>
                <View style={styles.timeoutIcon}>
                  <Ionicons name="close-circle" size={32} color="#DC2626" />
                </View>
                <Text style={styles.timeoutTitle}>Request Timed Out</Text>
                <Text style={styles.timeoutSubtitle}>
                  Unfortunately, no doctor accepted your urgent request within the wait time.
                </Text>

                <View style={styles.infoCard}>
                  <Text style={styles.cardTitle}>What Happened?</Text>
                  <Text style={styles.waitingText}>
                    • All available doctors were busy during the requested time
                  </Text>
                  <Text style={styles.waitingText}>
                    • Try requesting at a different time
                  </Text>
                  <Text style={styles.waitingText}>
                    • Or check our regular booking options
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.tryAgainButton}
                  onPress={() => {
                    router.replace("/(tabs)/consultations");
                    setTimeout(() => {
                      // This triggers the urgent modal after navigating back
                    }, 100);
                  }}
                >
                  <Ionicons name="refresh" size={18} color="#fff" />
                  <Text style={styles.tryAgainButtonText}>Try Again</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.backButtonAlt}
                  onPress={goToConsultations}
                >
                  <Ionicons name="arrow-back" size={18} color={colors.primary} />
                  <Text style={styles.backButtonAltText}>Go Back to Consultations</Text>
                </TouchableOpacity>
              </>
            ) : (
              <ScrollView 
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
              >
                {/* Animated Expanding Circles Container */}
                <View style={styles.animationContainer}>
                  {/* Circle 1 */}
                  <Animated.View
                    style={[
                      styles.expandingCircle,
                      styles.circle1,
                      {
                        transform: [{ scale: circle1Scale }],
                        opacity: circle1Opacity,
                      },
                    ]}
                  />
                  {/* Circle 2 */}
                  <Animated.View
                    style={[
                      styles.expandingCircle,
                      styles.circle2,
                      {
                        transform: [{ scale: circle2Scale }],
                        opacity: circle2Opacity,
                      },
                    ]}
                  />
                  {/* Circle 3 */}
                  <Animated.View
                    style={[
                      styles.expandingCircle,
                      styles.circle3,
                      {
                        transform: [{ scale: circle3Scale }],
                        opacity: circle3Opacity,
                      },
                    ]}
                  />
                  
                  {/* Center Content */}
                  <Animated.View
                    style={[
                      styles.centerContent,
                      { transform: [{ scale: pulseAnim }] },
                    ]}
                  >
                    <View style={styles.centerIcon}>
                      <Ionicons name="medical" size={40} color={colors.primary} />
                    </View>
                    <Text style={styles.centerTimer}>{formatRemaining(remainingMs)}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={styles.pulseDot}></Text>
                    <Text style={[styles.centerLabel]}>Finding doctor...</Text>
                    </View>
                    
                    {userArea && (
                      
                      <Text style={[styles.areaLabel,]}>{userArea}</Text>
                    )}
                  </Animated.View>
                </View>

                <View style={styles.detailsSection}>
                  <View style={styles.statusBadge}>
                    <View  />
                    <Text style={styles.statusBadgeText}>Please wait for some time</Text>
                   
                  </View>

                  <View style={styles.requestInfoCard}>
                    <View style={styles.requestInfoRow}>
                      <View style={styles.requestInfoItem}>
                        <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                        <View style={styles.requestInfoTextContainer}>
                          <Text style={styles.requestInfoLabel}>Scheduled</Text>
                          {scheduledDate && (
                            <Text style={styles.requestInfoValue}>
                              {formatDateTime(scheduledDate)}
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>

                    <View style={styles.requestInfoDivider} />

                    <View style={styles.requestInfoRow}>
                      <View style={styles.requestInfoItem}>
                        <Ionicons name="fitness-outline" size={20} color={colors.primary} />
                        <View style={styles.requestInfoTextContainer}>
                          <Text style={styles.requestInfoLabel}>Type</Text>
                          <Text style={styles.requestInfoValue}>{requestedType}</Text>
                        </View>
                      </View>

                      <View style={styles.requestInfoItem}>
                        <Ionicons name="time-outline" size={20} color={colors.primary} />
                        <View style={styles.requestInfoTextContainer}>
                          <Text style={styles.requestInfoLabel}>Duration</Text>
                          <Text style={styles.requestInfoValue}>{requestedDuration} min</Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.requestInfoDivider} />

                    <View style={styles.requestInfoRow}>
                      <View style={styles.requestInfoItem}>
                        <Ionicons name="cash-outline" size={20} color={colors.primary} />
                        <View style={styles.requestInfoTextContainer}>
                          <Text style={styles.requestInfoLabel}>Consultation Fee</Text>
                          <Text style={[styles.requestInfoValue, styles.feeValue]}>
                            PKR {requestedAmount}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={styles.waitingInfoBox}>
                    <Ionicons name="information-circle" size={22} color="#3B82F6" />
                    <View style={styles.waitingInfoTextContainer}>
                      <Text style={styles.waitingInfoText}>
                        Your urgent request has been sent to all available doctors.
                      </Text>
                      <Text style={styles.waitingInfoSubtext}>
                        You will be notified immediately when a doctor accepts.
                      </Text>
                    </View>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
        )}
      </View>

      {acceptedConsultation && (
        <PaymentModal
          visible={paymentModalVisible}
          onClose={() => setPaymentModalVisible(false)}
          amount={acceptedConsultation.amount}
          consultationId={acceptedConsultation.consultation_id}
          userEmail={userEmail || undefined}
          onSuccess={() => handlePaymentSuccess(acceptedConsultation.consultation_id)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSpacer: {
    width: 36,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  statusCard: {
    marginTop: 35,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  successIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },
  statusTextWrap: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 18,
    fontFamily: fonts.poppinsBold,
    color: "#14532D",
  },
  statusSubtitle: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: "#4B5563",
    marginTop: 4,
  },
  acceptedNoticeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  acceptedNoticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: "#166534",
    fontFamily: fonts.poppinsSemiBold,
  },
  // Animated Circle Styles
  scrollContent: {
    paddingBottom: 30,
  },
  animationContainer: {
    height: 240,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginTop: 10,
    marginBottom: 20,
  },
  expandingCircle: {
    position: "absolute",
    width: 130,
    height: 130,
    borderRadius: 65,
  },
  circle1: {
    backgroundColor: colors.primary,
  },
  circle2: {
    backgroundColor: "#60A5FA",
  },
  circle3: {
    backgroundColor: "#93C5FD",
  },
  centerContent: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  centerIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  centerTimer: {
    fontSize: 32,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
    marginBottom: 4,
  },
  centerLabel: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  areaLabel: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: colors.primary,
    marginTop: 6,
  },
  detailsSection: {
    gap: 12,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#EFF6FF",
    borderRadius: 20,
    alignSelf: "center",
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  statusBadgeText: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.primary,
  },
  statusBadgeArea: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.primary,
  },
  requestInfoCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  requestInfoRow: {
    flexDirection: "row",
    gap: 16,
  },
  requestInfoItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  requestInfoTextContainer: {
    flex: 1,
  },
  requestInfoLabel: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
    marginBottom: 4,
  },
  requestInfoValue: {
    fontSize: 14,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
  },
  feeValue: {
    fontSize: 16,
    color: colors.primary,
  },
  requestInfoDivider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 12,
  },
  waitingInfoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  waitingInfoTextContainer: {
    flex: 1,
  },
  waitingInfoText: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: "#1E40AF",
    marginBottom: 4,
    lineHeight: 18,
  },
  waitingInfoSubtext: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#3B82F6",
    lineHeight: 16,
  },
  timerCard: {
    alignItems: "center",
    paddingVertical: 14,
    gap: 6,
  },
  timerText: {
    fontSize: 28,
    fontFamily: fonts.poppinsBold,
    color: "#DC2626",
  },
  timerLabel: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  infoCard: {
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardTitle: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: "#374151",
    marginBottom: 8,
  },
  infoText: {
    fontSize: 15,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
  },
  infoSubtext: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
    marginTop: 4,
  },
  infoRow: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  infoValue: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
  },
  waitingBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  waitingText: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: "#991B1B",
    marginTop: 6,
  },
  waitingSubtext: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
    marginTop: 6,
    lineHeight: 18,
  },
  payButton: {
    marginTop: 12,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  payButtonText: {
    fontSize: 15,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.white,
  },
  appointmentsButton: {
    marginTop: 20,
    backgroundColor: "#16A34A",
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  appointmentsButtonText: {
    fontSize: 15,
    fontFamily: fonts.poppinsSemiBold,
    color: "#fff",
  },
  // Timeout UI Styles
  timeoutIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 12,
  },
  timeoutTitle: {
    fontSize: 23,
    fontFamily: fonts.poppinsBold,
    color: "#DC2626",
    textAlign: "center",
    marginBottom: 20,
  },
  timeoutSubtitle: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 16,
  },
  tryAgainButton: {
    marginTop: 50,
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  tryAgainButtonText: {
    fontSize: 15,
    fontFamily: fonts.poppinsSemiBold,
    color: "#fff",
  },
  backButtonAlt: {
    marginTop: 12,
    marginBottom: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#F9FAFB",
  },
  backButtonAltText: {
    fontSize: 15,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.primary,
  },
});