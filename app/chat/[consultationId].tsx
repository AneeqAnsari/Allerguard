
// app/chat/[consultationId].tsx

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
// @ts-ignore - colors.js doesn't have type declarations
import { colors, fonts } from '@/constants/colors';
import {
  getConsultationById,
  getMessages,
  sendMessage,
  subscribeToMessages,
  subscribeToConsultationStatus,
  markMessagesAsRead,
  updateConsultationStatus,
  getCurrentUserId,
  formatMessageTime,
  getSeverityColor,
  ChatMessage,
  ConsultationRequest,
  UserSymptom,
} from '@/services/chatService';

// ============================================
// TIMEOUT CONFIGURATION
// ============================================
const DOCTOR_RESPONSE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes in milliseconds

export default function ChatScreen() {
  const { consultationId } = useLocalSearchParams<{ consultationId: string }>();
  
  // State
  const [consultation, setConsultation] = useState<ConsultationRequest | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'user' | 'doctor'>('user');
  const [timeRemaining, setTimeRemaining] = useState<number>(DOCTOR_RESPONSE_TIMEOUT_MS);
  
  // Refs
  const flatListRef = useRef<FlatList>(null);
  const unsubscribeMessagesRef = useRef<(() => void) | null>(null);
  const unsubscribeStatusRef = useRef<(() => void) | null>(null);
  const statusPollRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const consultationStartTimeRef = useRef<number | null>(null);
  const doctorConnectedAlertShownRef = useRef<boolean>(false);

  // ============================================
  // INITIALIZATION
  // ============================================

  useEffect(() => {
    initializeChat();
    
    return () => {
      // Cleanup subscriptions on unmount
      if (unsubscribeMessagesRef.current) {
        unsubscribeMessagesRef.current();
      }
      if (unsubscribeStatusRef.current) {
        unsubscribeStatusRef.current();
      }
      if (statusPollRef.current) {
        clearInterval(statusPollRef.current);
      }
      if (timeoutTimerRef.current) {
        clearTimeout(timeoutTimerRef.current);
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [consultationId]);

  const initializeChat = async () => {
    if (!consultationId) {
      Alert.alert('Error', 'No consultation ID provided');
      router.back();
      return;
    }

    setLoading(true);

    // Get current user
    const userId = await getCurrentUserId();
    if (!userId) {
      Alert.alert('Error', 'Please log in to access chat');
      router.replace('/(auth)/sign-in');
      return;
    }
    setCurrentUserId(userId);

    // Fetch consultation details
    const { data: consultationData, error: consultationError } = await getConsultationById(consultationId);
    if (consultationError || !consultationData) {
      Alert.alert('Error', 'Could not load consultation');
      router.back();
      return;
    }
    
    // Check if consultation was cancelled before doctor could accept
    if (consultationData.status === 'cancelled') {
      Alert.alert(
        'Consultation Cancelled',
        'This consultation request has been cancelled by the user.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
      return;
    }
    
    setConsultation(consultationData);

    // Determine user role
    const isUser = consultationData.user_id === userId;
    setUserRole(isUser ? 'user' : 'doctor');

    // START TIMEOUT TIMER FOR USERS WAITING FOR DOCTOR
    if (isUser && consultationData.status === 'pending') {
      startTimeoutTimer(consultationData.created_at);
    }

    // Fetch existing messages
    const { data: messagesData } = await getMessages(consultationId);
    setMessages(messagesData);

    // Mark messages as read
    await markMessagesAsRead(consultationId, userId);

    // Subscribe to new messages
    unsubscribeMessagesRef.current = subscribeToMessages(consultationId, (newMsg) => {
      setMessages((prev: ChatMessage[]) => {
        // Avoid duplicates
        if (prev.some((m: ChatMessage) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      
      // Mark as read if not from current user
      if (newMsg.sender_id !== userId) {
        markMessagesAsRead(consultationId, userId);
      }
      
      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    // Subscribe to consultation status changes
    unsubscribeStatusRef.current = subscribeToConsultationStatus(consultationId, (updated) => {
      setConsultation(updated);
      
      if (updated.status === 'active' && isUser && !doctorConnectedAlertShownRef.current) {
        // Doctor accepted! Clear timeout timer
        clearTimeoutTimer();
        doctorConnectedAlertShownRef.current = true;
        Alert.alert('Doctor Connected', 'A doctor has joined your consultation.');
      }
      
      // Handle cancellation - notify doctor if user cancelled
      if (updated.status === 'cancelled' && !isUser) {
        Alert.alert(
          'Consultation Cancelled',
          'The user has cancelled this consultation request.',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
      
      // Handle completion - notify the other party when consultation ends
      if (updated.status === 'completed') {
        clearTimeoutTimer();
        if (!isUser) {
          Alert.alert(
            'Consultation Ended',
            'The user has ended this consultation.',
            [{ text: 'OK', onPress: () => router.back() }]
          );
        }
        if (isUser) {
          Alert.alert(
            'Consultation Ended',
            'The doctor has ended this consultation.',
            [{ text: 'OK', onPress: () => router.back() }]
          );
        }
      }
    });

    // POLLING FALLBACK: Check consultation status every 5 seconds
    statusPollRef.current = setInterval(async () => {
      const { data: latestStatus } = await getConsultationById(consultationId);
      if (latestStatus) {
        // Check if cancelled
        if (latestStatus.status === 'cancelled') {
          clearInterval(statusPollRef.current!);
          clearTimeoutTimer();
          setConsultation(latestStatus);
          if (!isUser) {
            Alert.alert(
              'Consultation Cancelled',
              'The user has cancelled this consultation request.',
              [{ text: 'OK', onPress: () => router.back() }]
            );
          }
        }
        
        // Check if accepted by doctor - clear timeout
        if (latestStatus.status === 'active' && consultationData.status === 'pending') {
          clearTimeoutTimer();
          setConsultation(latestStatus);
          if (isUser && !doctorConnectedAlertShownRef.current) {
            doctorConnectedAlertShownRef.current = true;
            Alert.alert('Doctor Connected', 'A doctor has joined your consultation.');
          }
        }
        
        // Check if completed by the other party
        if (latestStatus.status === 'completed' && consultationData.status !== 'completed') {
          clearInterval(statusPollRef.current!);
          clearTimeoutTimer();
          setConsultation(latestStatus);
          if (!isUser) {
            Alert.alert(
              'Consultation Ended',
              'The user has ended this consultation.',
              [{ text: 'OK', onPress: () => router.back() }]
            );
          } else {
            Alert.alert(
              'Consultation Ended',
              'The doctor has ended this consultation.',
              [{ text: 'OK', onPress: () => router.back() }]
            );
          }
        }
        
        // Update consultation status if changed
        if (latestStatus.status !== consultationData.status) {
          setConsultation(latestStatus);
        }
      }
    }, 5000);

    setLoading(false);

    // Scroll to bottom after load
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: false });
    }, 300);
  };

  // ============================================
  // TIMEOUT TIMER LOGIC
  // ============================================

  const startTimeoutTimer = (createdAt: string) => {
    consultationStartTimeRef.current = new Date(createdAt).getTime();
    const now = Date.now();
    const elapsed = now - consultationStartTimeRef.current;
    const remaining = Math.max(0, DOCTOR_RESPONSE_TIMEOUT_MS - elapsed);

    // If already timed out
    if (remaining <= 0) {
      handleTimeout();
      return;
    }

    // Set remaining time
    setTimeRemaining(remaining);

    // Start countdown display (update every second)
    countdownIntervalRef.current = setInterval(() => {
      const currentElapsed = Date.now() - consultationStartTimeRef.current!;
      const currentRemaining = Math.max(0, DOCTOR_RESPONSE_TIMEOUT_MS - currentElapsed);
      setTimeRemaining(currentRemaining);

      if (currentRemaining <= 0) {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
        }
      }
    }, 1000);

    // Set timeout to trigger after remaining time
    timeoutTimerRef.current = setTimeout(() => {
      handleTimeout();
    }, remaining);
  };

  const clearTimeoutTimer = () => {
    if (timeoutTimerRef.current) {
      clearTimeout(timeoutTimerRef.current);
      timeoutTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  };

  const handleTimeout = () => {
    clearTimeoutTimer();
    
    Alert.alert(
      'No Doctor Available',
      'Unfortunately, no doctor has responded to your request within 10 minutes. Please visit your nearest hospital for immediate medical assistance.',
      [
        {
          text: 'OK',
          onPress: async () => {
            // Auto-cancel the consultation
            await updateConsultationStatus(consultationId!, 'cancelled');
            router.back();
          },
        },
      ],
      { cancelable: false }
    );
  };

  // ============================================
  // FORMAT TIME REMAINING
  // ============================================

  const formatTimeRemaining = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // ============================================
  // SEND MESSAGE
  // ============================================

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !consultationId || sending) return;
    
    // Check current consultation status before sending
    if (consultation?.status === 'cancelled') {
      Alert.alert(
        'Consultation Cancelled',
        'This consultation has been cancelled. You cannot send messages.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
      return;
    }
    
    if (consultation?.status === 'completed') {
      Alert.alert('Consultation Ended', 'This consultation has ended. You cannot send messages.');
      return;
    }

    const messageText = newMessage.trim();
    setNewMessage('');
    setSending(true);
    Keyboard.dismiss();

    const { error } = await sendMessage(consultationId, messageText, userRole);

    if (error) {
      if (error.message.includes('CANCELLED')) {
        Alert.alert(
          'Consultation Cancelled',
          'This consultation has been cancelled by the user.',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      } else if (error.message.includes('COMPLETED')) {
        Alert.alert('Consultation Ended', 'This consultation has already ended.');
      } else {
        Alert.alert('Error', 'Failed to send message. Please try again.');
        setNewMessage(messageText);
      }
    }

    setSending(false);
  };

  // ============================================
  // END CONSULTATION
  // ============================================

  const handleEndConsultation = () => {
    Alert.alert(
      'End Consultation',
      'Are you sure you want to end this consultation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End',
          style: 'destructive',
          onPress: async () => {
            const { error } = await updateConsultationStatus(consultationId!, 'completed');
            if (error) {
              Alert.alert('Error', 'Failed to end consultation');
            } else {
              clearTimeoutTimer();
              Alert.alert('Consultation Ended', 'This consultation has been completed.');
              router.back();
            }
          },
        },
      ]
    );
  };

  // ============================================
  // RENDER HELPERS
  // ============================================

  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isOwnMessage = item.sender_id === currentUserId;
      const isDoctor = item.sender_role === 'doctor';

      return (
        <View
          style={[
            styles.messageBubble,
            isOwnMessage ? styles.ownMessage : styles.otherMessage,
          ]}
        >
          {!isOwnMessage && (
            <Text style={styles.senderLabel}>
              {isDoctor ? '👨‍⚕️ Doctor' : '🧑 User'}
            </Text>
          )}
          <Text style={[styles.messageText, isOwnMessage && styles.ownMessageText]}>
            {item.message}
          </Text>
          <Text style={[styles.messageTime, isOwnMessage && styles.ownMessageTime]}>
            {formatMessageTime(item.created_at)}
          </Text>
        </View>
      );
    },
    [currentUserId]
  );

  const renderConsultationInfo = () => {
    if (!consultation) return null;

    return (
      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Consultation Details</Text>
        
        {/* User Info (for doctors) */}
        {userRole === 'doctor' && (
          <View style={styles.infoRow}>
            <Ionicons name="person" size={16} color={colors.primary} />
            <Text style={styles.infoText}>
              {consultation.user_name || 'Unknown User'}
            </Text>
          </View>
        )}

        {/* Symptoms */}
        <View style={styles.infoSection}>
          <Text style={styles.infoLabel}>Symptoms:</Text>
          <View style={styles.chipContainer}>
            {consultation.symptoms.map((symptom: UserSymptom, index: number) => (
              <View
                key={index}
                style={[
                  styles.chip,
                  { borderColor: getSeverityColor(symptom.severity) },
                ]}
              >
                <Text style={styles.chipText}>
                  {symptom.name} ({symptom.severity})
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Foods */}
        <View style={styles.infoSection}>
          <Text style={styles.infoLabel}>Foods Consumed:</Text>
          <View style={styles.chipContainer}>
            {consultation.foods.map((food: string, index: number) => (
              <View key={index} style={[styles.chip, styles.foodChip]}>
                <Text style={styles.chipText}>{food}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Prediction Result */}
        {consultation.prediction_result && (
          <View style={styles.predictionBox}>
            <Text style={styles.predictionTitle}>AI Prediction</Text>
            <Text style={styles.predictionAllergen}>
              {consultation.prediction_result.allergen}
            </Text>
            <Text style={styles.predictionProbability}>
              {consultation.prediction_result.probability}% probability
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderWaitingState = () => {
    const isWarning = timeRemaining < 3 * 60 * 1000; // Last 3 minutes

    return (
      <View style={styles.waitingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.waitingTitle}>Waiting for a Doctor</Text>
        <Text style={styles.waitingSubtitle}>
          Your request has been sent. A doctor will join shortly.
        </Text>

        {/* TIMEOUT COUNTDOWN */}
        <View style={[styles.timerBox, isWarning && styles.timerBoxWarning]}>
          <Ionicons 
            name={isWarning ? "warning" : "time-outline"} 
            size={20} 
            color={isWarning ? "#dc2626" : "#f59e0b"} 
          />
          <Text style={[styles.timerText, isWarning && styles.timerTextWarning]}>
            Time remaining: {formatTimeRemaining(timeRemaining)}
          </Text>
        </View>

        {isWarning && (
          <Text style={styles.warningText}>
            If no doctor responds, please visit your nearest hospital
          </Text>
        )}

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => {
            Alert.alert(
              'Cancel Request',
              'Are you sure you want to cancel this consultation request?',
              [
                { text: 'No', style: 'cancel' },
                {
                  text: 'Yes, Cancel',
                  style: 'destructive',
                  onPress: async () => {
                    clearTimeoutTimer();
                    const { success, error } = await updateConsultationStatus(consultationId!, 'cancelled');
                    if (success) {
                      router.back();
                    } else {
                      Alert.alert(
                        'Error',
                        error?.message || 'Failed to cancel consultation. Please try again.',
                        [{ text: 'OK' }]
                      );
                    }
                  },
                },
              ]
            );
          }}
        >
          <Text style={styles.cancelButtonText}>Cancel Request</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={24} color={colors.text} />
      </TouchableOpacity>
      
      <View style={styles.headerTitleContainer}>
        <Text style={styles.headerTitle}>
          {userRole === 'user' ? 'Doctor Consultation' : `User: ${consultation?.user_name || 'Unknown'}`}
        </Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(consultation?.status) }]}>
          <Text style={styles.statusText}>{consultation?.status || 'loading'}</Text>
        </View>
      </View>

      {consultation?.status === 'active' && (
        <TouchableOpacity onPress={handleEndConsultation} style={styles.endButton}>
          <Ionicons name="close-circle" size={24} color="#ef4444" />
        </TouchableOpacity>
      )}
    </View>
  );

  // ============================================
  // LOADING STATE
  // ============================================

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading chat...</Text>
      </SafeAreaView>
    );
  }

  // ============================================
  // MAIN RENDER
  // ============================================

  const isPending = consultation?.status === 'pending';
  const isCompleted = consultation?.status === 'completed' || consultation?.status === 'cancelled';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {renderHeader()}

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* User waiting for doctor */}
        {isPending && userRole === 'user' ? (
          <View style={styles.content}>
            {renderConsultationInfo()}
            {renderWaitingState()}
          </View>
        ) : (
          <>
            {/* Messages List */}
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item: ChatMessage) => item.id}
              renderItem={renderMessage}
              contentContainerStyle={styles.messagesList}
              ListHeaderComponent={renderConsultationInfo}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="chatbubbles-outline" size={48} color="#d1d5db" />
                  <Text style={styles.emptyText}>No messages yet</Text>
                  <Text style={styles.emptySubtext}>Start the conversation!</Text>
                </View>
              }
              onContentSizeChange={() => {
                flatListRef.current?.scrollToEnd({ animated: false });
              }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
            />

            {/* Input Area */}
            {!isCompleted ? (
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.textInput}
                  value={newMessage}
                  onChangeText={setNewMessage}
                  placeholder="Type a message..."
                  placeholderTextColor="#9ca3af"
                  multiline
                  maxLength={1000}
                />
                <TouchableOpacity
                  style={[
                    styles.sendButton,
                    (!newMessage.trim() || sending) && styles.sendButtonDisabled,
                  ]}
                  onPress={handleSendMessage}
                  disabled={!newMessage.trim() || sending}
                >
                  {sending ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="send" size={20} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.closedBanner}>
                <Ionicons name="checkmark-circle" size={20} color="#6b7280" />
                <Text style={styles.closedText}>
                  This consultation has been {consultation?.status}
                </Text>
              </View>
            )}
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function getStatusColor(status?: string): string {
  switch (status) {
    case 'pending':
      return '#f59e0b';
    case 'active':
      return '#22c55e';
    case 'completed':
      return '#3b82f6';
    case 'cancelled':
      return '#ef4444';
    default:
      return '#6b7280';
  }
}

// ============================================
// STYLES
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  loadingText: {
    marginTop: 12,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: {
    padding: 4,
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginTop: 4,
  },
  statusText: {
    fontSize: 11,
    fontFamily: fonts.poppinsMedium,
    color: '#fff',
    textTransform: 'capitalize',
  },
  endButton: {
    padding: 4,
  },

  // Info Card
  infoCard: {
    backgroundColor: '#fff',
    margin: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  infoTitle: {
    fontSize: 16,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    marginLeft: 8,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
  },
  infoSection: {
    marginTop: 8,
  },
  infoLabel: {
    fontFamily: fonts.poppinsMedium,
    color: '#6b7280',
    marginBottom: 6,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: '#f9fafb',
  },
  foodChip: {
    borderColor: '#22c55e',
    backgroundColor: '#f0fdf4',
  },
  chipText: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
  },
  predictionBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    alignItems: 'center',
  },
  predictionTitle: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: '#92400e',
  },
  predictionAllergen: {
    fontSize: 18,
    fontFamily: fonts.poppinsBold,
    color: '#92400e',
    marginTop: 4,
  },
  predictionProbability: {
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: '#b45309',
  },

  // Waiting State
  waitingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  waitingTitle: {
    fontSize: 20,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
    marginTop: 16,
  },
  waitingSubtitle: {
    fontSize: 14,
    fontFamily: fonts.poppins,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 8,
  },
  
  // TIMER BOX - NEW
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
    gap: 8,
    borderWidth: 2,
    borderColor: '#f59e0b',
  },
  timerBoxWarning: {
    backgroundColor: '#fee2e2',
    borderColor: '#dc2626',
  },
  timerText: {
    fontSize: 16,
    fontFamily: fonts.poppinsBold,
    color: '#92400e',
  },
  timerTextWarning: {
    color: '#dc2626',
  },
  warningText: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: '#dc2626',
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 20,
  },
  
  cancelButton: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  cancelButtonText: {
    fontFamily: fonts.poppinsMedium,
    color: '#ef4444',
  },

  // Messages
  messagesList: {
    paddingHorizontal: 12,
    paddingBottom: 20,
    flexGrow: 1,
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    marginVertical: 4,
  },
  ownMessage: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  otherMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  senderLabel: {
    fontSize: 11,
    fontFamily: fonts.poppinsMedium,
    color: '#6b7280',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 15,
    fontFamily: fonts.poppins,
    color: colors.text,
  },
  ownMessageText: {
    color: '#fff',
  },
  messageTime: {
    fontSize: 10,
    fontFamily: fonts.poppins,
    color: '#9ca3af',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  ownMessageTime: {
    color: 'rgba(255,255,255,0.7)',
  },

  // Empty State
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: fonts.poppinsMedium,
    color: '#9ca3af',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: fonts.poppins,
    color: '#d1d5db',
  },

  // Input
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    minHeight: 60,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#f3f4f6',
    borderRadius: 22,
    fontFamily: fonts.poppins,
    fontSize: 15,
    color: colors.text,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  sendButtonDisabled: {
    backgroundColor: '#d1d5db',
  },

  // Closed Banner
  closedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#f3f4f6',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  closedText: {
    marginLeft: 8,
    fontFamily: fonts.poppinsMedium,
    color: '#6b7280',
  },
});