// components/ConsultationMeeting.tsx
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  ActivityIndicator,
  TextInput,
  Platform,
  Clipboard,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../supabase";
import { colors, fonts } from "@/constants/colors";

interface ConsultationMeetingProps {
  consultationId: string;
  userType: "doctor" | "patient";
  durationMinutes: number;
  scheduledDate: string;
  onClose: () => void;
  onConsultationEnd?: () => void;
}

const ConsultationMeeting: React.FC<ConsultationMeetingProps> = ({
  consultationId,
  userType,
  durationMinutes,
  scheduledDate,
  onClose,
  onConsultationEnd,
}) => {
  const [meetingLink, setMeetingLink] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inputLink, setInputLink] = useState<string>("");
  const [consultationEnded, setConsultationEnded] = useState(false);

  // ── Timer ─────────────────────────────────────────────────────────────────
  const [remainingSeconds, setRemainingSeconds] = useState(durationMinutes * 60);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // TIME VALIDATION - Uncomment for production:
    // const now = Date.now();
    // const start = new Date(scheduledDate).getTime();
    // const end = start + durationMinutes * 60 * 1000;
    // const remaining = Math.max(0, Math.floor((end - now) / 1000));
    // setRemainingSeconds(remaining);

    // For testing: use full duration
    setRemainingSeconds(durationMinutes * 60);

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleAutoEnd();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const handleAutoEnd = async () => {
    await markCompleted();
    Alert.alert("Session Complete", "The consultation duration has ended.", [
      { text: "OK", onPress: onConsultationEnd || onClose },
    ]);
  };

  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const getTimerColor = () => {
    if (remainingSeconds <= 60) return "#EF4444";
    if (remainingSeconds <= 300) return "#F59E0B";
    return "#10B981";
  };

  const getTimerBg = () => {
    if (remainingSeconds <= 60) return "#FEE2E2";
    if (remainingSeconds <= 300) return "#FEF3C7";
    return "#D1FAE5";
  };
  // ────────────────────────────────────────────────────────────────────────────

  const markCompleted = async () => {
    try {
      if (timerRef.current) clearInterval(timerRef.current);
      setConsultationEnded(true);
      await supabase
        .from("consultations")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("consultation_id", consultationId);
    } catch (err) {
      console.error("Error ending consultation:", err);
    }
  };

  const handleEndConsultation = () => {
    Alert.alert("End Consultation", "Are you sure you want to end this video consultation?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "End Now",
        style: "destructive",
        onPress: async () => {
          await markCompleted();
          Alert.alert("Ended", "Consultation ended successfully.", [
            { text: "OK", onPress: onConsultationEnd || onClose },
          ]);
        },
      },
    ]);
  };

  useEffect(() => {
    fetchMeetingLink();
  }, []);

  const fetchMeetingLink = async () => {
    try {
      setLoading(true);
      const { data: consultation, error } = await supabase
        .from("consultations")
        .select("meeting_link")
        .eq("consultation_id", consultationId)
        .single();

      if (error && error.code !== "42703") console.error(error);
      if (consultation?.meeting_link) {
        setMeetingLink(consultation.meeting_link);
        setInputLink(consultation.meeting_link);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const saveMeetingLink = async (link: string) => {
    try {
      setSaving(true);
      if (!link.includes("meet.google.com")) {
        Alert.alert("Invalid Link", "Please enter a valid Google Meet link.");
        return;
      }
      await supabase
        .from("consultations")
        .update({ meeting_link: link, updated_at: new Date().toISOString() })
        .eq("consultation_id", consultationId);

      setMeetingLink(link);
      Alert.alert("Saved", "Meeting link saved. Patient can now join.");
    } catch (err: any) {
      Alert.alert("Error", "Failed to save meeting link");
    } finally {
      setSaving(false);
    }
  };

  const joinMeeting = async () => {
    if (!meetingLink) { Alert.alert("No Link", "Meeting link not available yet."); return; }
    try {
      const ok = await Linking.canOpenURL(meetingLink);
      if (ok) await Linking.openURL(meetingLink);
      else Alert.alert("Error", "Cannot open meeting link");
    } catch (err) {
      Alert.alert("Error", "Failed to open meeting");
    }
  };

  const copyLink = () => {
    if (meetingLink) {
      try { Clipboard.setString(meetingLink); Alert.alert("Copied!", "Link copied to clipboard."); }
      catch { Alert.alert("Link", meetingLink); }
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading meeting...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Video Consultation</Text>
          <Text style={styles.headerSub}>Google Meet · {durationMinutes} min session</Text>
        </View>
        <View style={[styles.timerBadge, { backgroundColor: getTimerBg() }]}>
          <Ionicons name="timer-outline" size={13} color={getTimerColor()} />
          <Text style={[styles.timerText, { color: getTimerColor() }]}>
            {formatTimer(remainingSeconds)}
          </Text>
        </View>
      </View>

      {/* Doctor end button bar */}
      {userType === "doctor" && !consultationEnded && (
        <View style={styles.controlBar}>
          <View style={styles.liveChip}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Session Active</Text>
          </View>
          <TouchableOpacity style={styles.endSessionBtn} onPress={handleEndConsultation}>
            <Ionicons name="stop-circle" size={16} color="#FFFFFF" />
            <Text style={styles.endSessionText}>End Session</Text>
          </TouchableOpacity>
        </View>
      )}

      {consultationEnded && (
        <View style={styles.endedBanner}>
          <Ionicons name="checkmark-done-circle" size={18} color="#10B981" />
          <Text style={styles.endedBannerText}>Consultation session ended</Text>
        </View>
      )}

      {/* Content */}
      <View style={styles.content}>
        {/* Patient: no link yet */}
        {!meetingLink && userType === "patient" && (
          <View style={styles.centeredSection}>
            <View style={styles.waitingIcon}>
              <Ionicons name="videocam-off" size={52} color="#9CA3AF" />
            </View>
            <Text style={styles.sectionTitle}>Waiting for Doctor</Text>
            <Text style={styles.sectionSubtext}>
              The doctor will create a Google Meet link. Please check back in a moment.
            </Text>
            <TouchableOpacity style={styles.refreshButton} onPress={fetchMeetingLink}>
              <Ionicons name="refresh" size={18} color={colors.primary} />
              <Text style={styles.refreshText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Doctor: no link yet */}
        {!meetingLink && userType === "doctor" && (
          <View style={styles.centeredSection}>
            <View style={styles.googleIconWrap}>
              <Ionicons name="logo-google" size={52} color="#4285F4" />
            </View>
            <Text style={styles.sectionTitle}>Set Up Google Meet</Text>
            <Text style={styles.sectionSubtext}>
              Create a Google Meet and paste the link below. Your patient will be able to join using the same link.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Google Meet Link</Text>
              <TextInput
                style={styles.linkInput}
                placeholder="https://meet.google.com/xxx-xxxx-xxx"
                value={inputLink}
                onChangeText={setInputLink}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, (saving || !inputLink.trim()) && styles.primaryBtnDisabled]}
              onPress={() => saveMeetingLink(inputLink)}
              disabled={saving || !inputLink.trim()}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Save & Share Link</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.helpBtn}
              onPress={() => Alert.alert(
                "Create Google Meet",
                "1. Open Google Meet (meet.google.com)\n2. Click 'New Meeting'\n3. Copy the meeting link\n4. Paste it above",
                [
                  { text: "Open Google Meet", onPress: () => Linking.openURL("https://meet.google.com") },
                  { text: "OK", style: "cancel" },
                ]
              )}
            >
              <Ionicons name="help-circle-outline" size={18} color={colors.primary} />
              <Text style={styles.helpBtnText}>How to create a meeting?</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Link available → join UI */}
        {meetingLink && (
          <View style={styles.joinSection}>
            <View style={styles.googleMeetBadge}>
              <Ionicons name="logo-google" size={72} color="#FFFFFF" />
            </View>
            <Text style={styles.meetingReadyTitle}>Meeting Ready</Text>
            <Text style={styles.meetingReadySub}>
              {userType === "doctor"
                ? "Your patient can join using the link below."
                : "Your doctor has set up the meeting. Tap below to join."}
            </Text>

            {/* Link row */}
            <View style={styles.linkRow}>
              <View style={styles.linkBox}>
                <Ionicons name="link-outline" size={15} color="#6B7280" />
                <Text style={styles.linkText} numberOfLines={1}>{meetingLink}</Text>
              </View>
              <TouchableOpacity style={styles.copyIconBtn} onPress={copyLink}>
                <Ionicons name="copy-outline" size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.joinBtn} onPress={joinMeeting} disabled={consultationEnded}>
              <Ionicons name="logo-google" size={20} color="#FFFFFF" />
              <Text style={styles.joinBtnText}>Join Google Meet</Text>
            </TouchableOpacity>

            <View style={styles.infoBox}>
              <Ionicons name="information-circle-outline" size={18} color="#3B82F6" />
              <Text style={styles.infoBoxText}>
                Opens in your browser or the Google Meet app. Make sure you're signed in to your Google account.
              </Text>
            </View>

            {userType === "doctor" && !consultationEnded && (
              <TouchableOpacity
                style={styles.updateLinkBtn}
                onPress={() => { setMeetingLink(""); setInputLink(""); }}
              >
                <Ionicons name="create-outline" size={16} color={colors.primary} />
                <Text style={styles.updateLinkText}>Update Meeting Link</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

export default ConsultationMeeting;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0F4F8" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, fontSize: 14, fontFamily: fonts.poppinsMedium, color: "#6B7280" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "ios" ? 54 : 20,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: 16, fontFamily: fonts.poppinsBold, color: colors.text },
  headerSub: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#9CA3AF", marginTop: 1 },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  timerText: { fontSize: 13, fontFamily: fonts.poppinsBold },

  controlBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#F9FAFB",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  liveChip: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#10B981" },
  liveText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#065F46" },
  endSessionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EF4444",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  endSessionText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },

  endedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#A7F3D0",
  },
  endedBannerText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#065F46" },

  content: { flex: 1, padding: 20 },

  centeredSection: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 10 },
  waitingIcon: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  googleIconWrap: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  sectionTitle: { fontSize: 20, fontFamily: fonts.poppinsBold, color: colors.text, textAlign: "center", marginBottom: 10 },
  sectionSubtext: { fontSize: 14, fontFamily: fonts.poppinsMedium, color: "#6B7280", textAlign: "center", lineHeight: 22, marginBottom: 24 },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  refreshText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.primary },

  inputGroup: { width: "100%", marginBottom: 16 },
  inputLabel: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text, marginBottom: 8 },
  linkInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    width: "100%",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 28,
    backgroundColor: colors.primary,
    borderRadius: 12,
    width: "100%",
    marginBottom: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnDisabled: { backgroundColor: "#D1D5DB", shadowOpacity: 0 },
  primaryBtnText: { fontSize: 15, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
  helpBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  helpBtnText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary },

  // Join section
  joinSection: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  googleMeetBadge: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: "#4285F4",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
    shadowColor: "#4285F4",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  meetingReadyTitle: { fontSize: 22, fontFamily: fonts.poppinsBold, color: colors.text, marginBottom: 8 },
  meetingReadySub: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280", textAlign: "center", lineHeight: 20, marginBottom: 20 },

  linkRow: { flexDirection: "row", alignItems: "center", width: "100%", gap: 8, marginBottom: 20 },
  linkBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  linkText: { flex: 1, fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  copyIconBtn: {
    padding: 11,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  joinBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 36,
    backgroundColor: "#4285F4",
    borderRadius: 14,
    marginBottom: 20,
    shadowColor: "#4285F4",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  joinBtnText: { fontSize: 16, fontFamily: fonts.poppinsBold, color: "#FFFFFF" },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    padding: 14,
    width: "100%",
    marginBottom: 14,
  },
  infoBoxText: { flex: 1, fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#1E40AF", lineHeight: 18 },
  updateLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  updateLinkText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary },
});
