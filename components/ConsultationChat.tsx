// components/ConsultationChat.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  AppState,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../supabase";
import { colors, fonts } from "@/constants/colors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface Message {
  id: string;
  consultation_id: string;
  sender_id: string;
  sender_type: "doctor" | "patient";
  message: string;
  created_at: string;
  sender_name: string;
  is_read: boolean;
}

interface ConsultationChatProps {
  consultationId: string;
  userId: string;
  userEmail?: string;
  userType: "doctor" | "patient";
  userName: string;
  durationMinutes: number;
  scheduledDate: string;
  onClose: () => void;
  onConsultationEnd?: () => void;
}

const ConsultationChat: React.FC<ConsultationChatProps> = ({
  consultationId,
  userId,
  userType,
  userName,
  durationMinutes,
  scheduledDate,
  onClose,
  onConsultationEnd,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [consultationEnded, setConsultationEnded] = useState(false);

  // ── Timer state ─────────────────────────────────────────────────────────────
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [timerStarted, setTimerStarted] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // ────────────────────────────────────────────────────────────────────────────

  const flatListRef = useRef<FlatList>(null);
  const channelRef = useRef<any>(null);

  // ── Compute remaining duration from scheduledDate + durationMinutes ──────────
  const initTimer = useCallback(() => {
    // TIME VALIDATION - Uncomment for production:
    // const now = Date.now();
    // const start = new Date(scheduledDate).getTime();
    // const end = start + durationMinutes * 60 * 1000;
    // const remaining = Math.max(0, Math.floor((end - now) / 1000));
    // setRemainingSeconds(remaining);

    // For testing: always start with full duration
    setRemainingSeconds(durationMinutes * 60);
    setTimerStarted(true);
  }, [scheduledDate, durationMinutes]);

  useEffect(() => {
    initTimer();
  }, [initTimer]);

  useEffect(() => {
    if (!timerStarted) return;
    if (consultationEnded) return;

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleTimerExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerStarted, consultationEnded]);

  const handleTimerExpired = async () => {
    await markConsultationCompleted("Duration complete. Consultation ended automatically.");
  };

  const formatTimer = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const getTimerColor = () => {
    if (remainingSeconds <= 60) return "#EF4444";
    if (remainingSeconds <= 300) return "#F59E0B";
    return "#10B981";
  };

  const getTimerBgColor = () => {
    if (remainingSeconds <= 60) return "#FEE2E2";
    if (remainingSeconds <= 300) return "#FEF3C7";
    return "#D1FAE5";
  };
  // ────────────────────────────────────────────────────────────────────────────

  const markConsultationCompleted = async (reason?: string) => {
    try {
      if (timerRef.current) clearInterval(timerRef.current);
      setConsultationEnded(true);
      // Mark status as "completed" in DB
      await supabase
        .from("consultations")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("consultation_id", consultationId);

      if (reason) {
        // Send system message
        await supabase.from("individual_consultations").insert({
          consultation_id: consultationId,
          sender_id: userId,
          sender_type: userType,
          sender_name: "System",
          message: reason,
          is_read: false,
          is_deleted: false,
        });
      }
    } catch (err) {
      console.error("Error ending consultation:", err);
    }
  };

  const handleEndConsultation = () => {
    Alert.alert(
      "End Consultation",
      "Are you sure you want to end this consultation?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "End Now",
          style: "destructive",
          onPress: async () => {
            await markConsultationCompleted("Doctor ended the consultation.");
            Alert.alert("Consultation Ended", "The consultation has been completed.", [
              { text: "OK", onPress: onConsultationEnd || onClose },
            ]);
          },
        },
      ]
    );
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 80);
  };

  const fetchMessages = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("individual_consultations")
        .select("*")
        .eq("consultation_id", consultationId)
        .eq("is_deleted", false)
        .order("created_at", { ascending: true });

      if (error) throw error;
      setMessages(data || []);
      scrollToBottom();
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  }, [consultationId]);

  const subscribe = useCallback(() => {
    if (channelRef.current) supabase.removeChannel(channelRef.current);

    const channel = supabase
      .channel(`chat-${consultationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "individual_consultations",
          filter: `consultation_id=eq.${consultationId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setMessages((prev) => [...prev, payload.new as Message]);
            scrollToBottom();
          }
          if (payload.eventType === "UPDATE") {
            setMessages((prev) =>
              prev.map((m) => (m.id === payload.new.id ? (payload.new as Message) : m))
            );
          }
        }
      )
      .subscribe((status) => {
        setIsConnected(status === "SUBSCRIBED");
        if (status !== "SUBSCRIBED") {
          setTimeout(() => { subscribe(); fetchMessages(); }, 2000);
        }
      });

    channelRef.current = channel;
  }, [consultationId]);

  const sendMessage = async () => {
    if (!newMessage.trim() || consultationEnded) return;

    const tempId = `temp_${Date.now()}`;
    const optimistic: Message = {
      id: tempId,
      consultation_id: consultationId,
      sender_id: userId,
      sender_type: userType,
      sender_name: userName,
      message: newMessage,
      created_at: new Date().toISOString(),
      is_read: false,
    };

    setMessages((prev) => [...prev, optimistic]);
    setNewMessage("");
    scrollToBottom();

    try {
      setSending(true);
      const { data, error } = await supabase
        .from("individual_consultations")
        .insert({
          consultation_id: consultationId,
          sender_id: userId,
          sender_type: userType,
          sender_name: userName,
          message: optimistic.message,
          is_read: false,
          is_deleted: false,
        })
        .select()
        .single();

      if (error) throw error;
      setMessages((prev) => prev.map((m) => (m.id === tempId ? data : m)));
    } catch {
      Alert.alert("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    fetchMessages();
    subscribe();
    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, []);

  useEffect(() => {
    const i = setInterval(fetchMessages, 4000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") { fetchMessages(); subscribe(); }
    });
    return () => sub.remove();
  }, []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading chat...</Text>
      </View>
    );
  }

  const renderMessage = ({ item }: { item: Message }) => {
    const isOwn = item.sender_id === userId;
    const isSystem = item.sender_name === "System";
    const isTemp = item.id.startsWith("temp_");

    if (isSystem) {
      return (
        <View style={styles.systemMessageContainer}>
          <View style={styles.systemMessageBubble}>
            <Ionicons name="information-circle" size={14} color="#6B7280" />
            <Text style={styles.systemMessageText}>{item.message}</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.messageContainer, isOwn ? styles.ownMessage : styles.otherMessage]}>
        {!isOwn && <Text style={styles.senderName}>{item.sender_name}</Text>}
        <View style={[styles.messageBubble, isOwn ? styles.ownBubble : styles.otherBubble, isTemp && styles.tempBubble]}>
          <Text style={[styles.messageText, isOwn ? styles.ownMessageText : styles.otherMessageText]}>
            {item.message}
          </Text>
        </View>
        <Text style={[styles.timeText, isOwn && { textAlign: "right" }]}>
          {new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          {isTemp && " · Sending..."}
        </Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Consultation Chat</Text>
          <View style={styles.connectionRow}>
            <View style={[styles.onlineDot, { backgroundColor: isConnected ? "#10B981" : "#F59E0B" }]} />
            <Text style={styles.connectionText}>{isConnected ? "Live" : "Connecting…"}</Text>
          </View>
        </View>

        {/* Timer */}
        <View style={[styles.timerBadge, { backgroundColor: getTimerBgColor() }]}>
          <Ionicons name="timer-outline" size={14} color={getTimerColor()} />
          <Text style={[styles.timerText, { color: getTimerColor() }]}>
            {formatTimer(remainingSeconds)}
          </Text>
        </View>
      </View>

      {/* Duration info bar */}
      <View style={styles.durationBar}>
        <Ionicons name="hourglass-outline" size={13} color="#6B7280" />
        <Text style={styles.durationBarText}>
          {durationMinutes} min session · {consultationEnded ? "Ended" : "In Progress"}
        </Text>
        {userType === "doctor" && !consultationEnded && (
          <TouchableOpacity style={styles.endBtn} onPress={handleEndConsultation}>
            <Ionicons name="stop-circle" size={14} color="#EF4444" />
            <Text style={styles.endBtnText}>End</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Messages */}
      {consultationEnded ? (
        <View style={styles.endedBanner}>
          <Ionicons name="checkmark-done-circle" size={20} color="#10B981" />
          <Text style={styles.endedBannerText}>Consultation has ended</Text>
        </View>
      ) : null}

      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={scrollToBottom}
        showsVerticalScrollIndicator={false}
      />

      {/* Input */}
      {!consultationEnded ? (
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Type a message…"
            placeholderTextColor="#9CA3AF"
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            onPress={sendMessage}
            style={[styles.sendButton, (!newMessage.trim() || sending) && styles.sendButtonDisabled]}
            disabled={!newMessage.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="send" size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.closedInputBar}>
          <Text style={styles.closedInputText}>Chat closed — consultation ended</Text>
          <TouchableOpacity style={styles.closeSessionBtn} onPress={onClose}>
            <Text style={styles.closeSessionBtnText}>Close</Text>
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

export default ConsultationChat;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0F4F8" },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F0F4F8" },
  loadingText: { marginTop: 12, fontSize: 14, color: "#6B7280", fontFamily: fonts.poppinsMedium },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    marginTop: 40,
    paddingTop: Platform.OS === "ios" ? 54 : 10,
    paddingBottom: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    gap: 10,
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
  connectionRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  onlineDot: { width: 7, height: 7, borderRadius: 4 },
  connectionText: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  timerText: { fontSize: 13, fontFamily: fonts.poppinsBold },

  durationBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  durationBarText: { flex: 1, fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  endBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "#FEE2E2",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  endBtnText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: "#EF4444" },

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

  messagesList: { padding: 16, paddingBottom: 8, flexGrow: 1 },

  systemMessageContainer: { alignItems: "center", marginVertical: 8 },
  systemMessageBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  systemMessageText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#6B7280" },

  messageContainer: { marginBottom: 24, maxWidth: SCREEN_WIDTH * 0.75 },
  ownMessage: { alignSelf: "flex-end", alignItems: "flex-end" },
  otherMessage: { alignSelf: "flex-start", alignItems: "flex-start" },
  senderName: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF", marginBottom: 3, marginLeft: 4 },
  messageBubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, marginBottom: 3 },
  ownBubble: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  otherBubble: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  tempBubble: { opacity: 0.6 },
  messageText: { fontSize: 14, fontFamily: fonts.poppinsMedium, lineHeight: 20 },
  ownMessageText: { color: "#FFFFFF" },
  otherMessageText: { color: colors.text },
  timeText: { fontSize: 10, fontFamily: fonts.poppinsMedium, color: "#9CA3AF" },

  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    paddingBottom: Platform.OS === "ios" ? 28 : 64,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  sendButtonDisabled: { backgroundColor: "#D1D5DB", shadowOpacity: 0 },

  closedInputBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingBottom: Platform.OS === "ios" ? 28 : 14,
    backgroundColor: "#F9FAFB",
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  closedInputText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  closeSessionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  closeSessionBtnText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: "#FFFFFF" },
});
