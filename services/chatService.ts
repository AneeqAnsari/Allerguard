
// services/chatService.ts

import { supabase } from '../supabase';
import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';


export interface UserSymptom {
  name: string;
  severity: 'mild' | 'moderate' | 'severe';
}

export interface PredictionResult {
  allergen: string;
  probability: number;
  advice?: string[];
  explanation?: string;
}

export interface ConsultationRequest {
  id: string;
  user_id: string;  // Changed from patient_id
  doctor_id: string | null;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  symptoms: UserSymptom[];
  foods: string[];
  prediction_result: PredictionResult | null;
  user_name: string | null;  // Changed from patient_name
  user_email: string | null;  // Changed from patient_email
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  consultation_id: string;
  sender_id: string;
  sender_role: 'user' | 'doctor';  // Changed from 'patient' to 'user'
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface CreateConsultationParams {
  symptoms: UserSymptom[];
  foods: string[];
  predictionResult?: PredictionResult | null;
}

// ============================================
// CONSULTATION REQUESTS
// ============================================

/**
 * Create a new consultation request (User action)
 * Called when user clicks "Request Immediate Assistance"
 */
export async function createConsultationRequest(
  params: CreateConsultationParams
): Promise<{ data: ConsultationRequest | null; error: Error | null }> {
  try {
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      return { data: null, error: new Error('User not authenticated') };
    }

    // Get user metadata for name/email
    const userName = user.user_metadata?.name || 'Unknown User';
    const userEmail = user.email || '';

    const { data, error } = await supabase
      .from('consultation_requests')
      .insert({
        user_id: user.id,  // Changed from patient_id
        status: 'pending',
        symptoms: params.symptoms,
        foods: params.foods,
        prediction_result: params.predictionResult || null,
        user_name: userName,  // Changed from patient_name
        user_email: userEmail,  // Changed from patient_email
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating consultation request:', error);
      return { data: null, error: new Error(error.message) };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error('Unexpected error creating consultation:', err);
    return { data: null, error: err };
  }
}

/**
 * Get all pending consultation requests (Doctor action)
 * Shows requests waiting for a doctor to accept
 */
export async function getPendingConsultations(): Promise<{
  data: ConsultationRequest[];
  error: Error | null;
}> {
  try {
    const { data, error } = await supabase
      .from('consultation_requests')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[ChatService] Error fetching pending consultations:', error);
      return { data: [], error: new Error(error.message) };
    }

    console.log(`[ChatService] Fetched ${data?.length || 0} pending consultations:`, data?.map(c => ({ id: c.id, status: c.status })));
    return { data: data || [], error: null };
  } catch (err: any) {
    console.error('[ChatService] Unexpected error fetching consultations:', err);
    return { data: [], error: err };
  }
}

/**
 * Get consultations for the current user (User or Doctor)
 */
export async function getMyConsultations(
  status?: 'pending' | 'active' | 'completed' | 'cancelled'
): Promise<{ data: ConsultationRequest[]; error: Error | null }> {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      return { data: [], error: new Error('User not authenticated') };
    }

    let query = supabase
      .from('consultation_requests')
      .select('*')
      .or(`user_id.eq.${user.id},doctor_id.eq.${user.id}`)  // Changed from patient_id
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching my consultations:', error);
      return { data: [], error: new Error(error.message) };
    }

    return { data: data || [], error: null };
  } catch (err: any) {
    console.error('Unexpected error:', err);
    return { data: [], error: err };
  }
}

/**
 * Get a single consultation by ID
 */
export async function getConsultationById(
  consultationId: string
): Promise<{ data: ConsultationRequest | null; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('consultation_requests')
      .select('*')
      .eq('id', consultationId)
      .single();

    if (error) {
      console.error('Error fetching consultation:', error);
      return { data: null, error: new Error(error.message) };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error('Unexpected error:', err);
    return { data: null, error: err };
  }
}

/**
 * Doctor accepts a consultation request
 */
export async function acceptConsultation(
  consultationId: string,
  doctorId: string
): Promise<{ data: ConsultationRequest | null; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('consultation_requests')
      .update({
        doctor_id: doctorId,
        status: 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('id', consultationId)
      .eq('status', 'pending') // Only accept if still pending
      .select()
      .single();

    if (error) {
      console.error('Error accepting consultation:', error);
      return { data: null, error: new Error(error.message) };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error('Unexpected error:', err);
    return { data: null, error: err };
  }
}

/**
 * Complete or cancel a consultation
 */
export async function updateConsultationStatus(
  consultationId: string,
  status: 'completed' | 'cancelled'
): Promise<{ success: boolean; error: Error | null }> {
  try {
    console.log(`[ChatService] Updating consultation ${consultationId} to status: ${status}`);
    
    // Get current user to ensure we have auth context
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('[ChatService] User not authenticated for update');
      return { success: false, error: new Error('User not authenticated') };
    }
    
    console.log(`[ChatService] User ${user.id} attempting to update consultation`);
    
    // First verify the consultation exists and user has access
    const { data: consultation, error: fetchError } = await supabase
      .from('consultation_requests')
      .select('*')
      .eq('id', consultationId)
      .single();
    
    if (fetchError || !consultation) {
      console.error('[ChatService] Consultation not found:', fetchError);
      return { success: false, error: new Error('Consultation not found') };
    }
    
    console.log(`[ChatService] Found consultation - user_id: ${consultation.user_id}, doctor_id: ${consultation.doctor_id}, current status: ${consultation.status}`);
    
    // Check if user is authorized (must be the user or assigned doctor)
    const isUser = consultation.user_id === user.id;  // Changed from isPatient
    const isDoctor = consultation.doctor_id === user.id;
    
    if (!isUser && !isDoctor) {
      console.error('[ChatService] User not authorized to update this consultation');
      return { success: false, error: new Error('Not authorized to update this consultation') };
    }
    
    // Perform update
    const { data, error } = await supabase
      .from('consultation_requests')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', consultationId)
      .select();

    if (error) {
      console.error('[ChatService] Error updating consultation status:', error);
      return { success: false, error: new Error(error.message) };
    }

    // Check if any rows were actually updated
    if (!data || data.length === 0) {
      console.error('[ChatService] Update returned empty - RLS policy may be blocking the update');
      console.error('[ChatService] Attempting direct status check...');
      
      // Double check if status actually changed by re-fetching
      const { data: recheckData } = await supabase
        .from('consultation_requests')
        .select('status')
        .eq('id', consultationId)
        .single();
      
      if (recheckData && recheckData.status === status) {
        console.log('[ChatService] Status was actually updated successfully');
        return { success: true, error: null };
      }
      
      console.error('[ChatService] RLS POLICY BLOCKED THE UPDATE - You need to add RLS policy in Supabase');
      return { success: false, error: new Error('Update blocked by database policy. Please check Supabase RLS settings.') };
    }

    console.log(`[ChatService] Successfully updated consultation ${consultationId}:`, data);
    return { success: true, error: null };
  } catch (err: any) {
    console.error('[ChatService] Unexpected error:', err);
    return { success: false, error: err };
  }
}

// ============================================
// CHAT MESSAGES
// ============================================

/**
 * Send a message in a consultation
 * IMPORTANT: First checks if consultation is still active before sending
 */
export async function sendMessage(
  consultationId: string,
  message: string,
  senderRole: 'user' | 'doctor'  // Changed from 'patient' to 'user'
): Promise<{ data: ChatMessage | null; error: Error | null }> {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      return { data: null, error: new Error('User not authenticated') };
    }

    // CRITICAL: Check if consultation is still active before sending
    const { data: consultation, error: consultationError } = await supabase
      .from('consultation_requests')
      .select('status')
      .eq('id', consultationId)
      .single();

    if (consultationError || !consultation) {
      return { data: null, error: new Error('Consultation not found') };
    }

    // Block messages to cancelled or completed consultations
    if (consultation.status === 'cancelled') {
      return { data: null, error: new Error('CANCELLED: This consultation has been cancelled') };
    }
    
    if (consultation.status === 'completed') {
      return { data: null, error: new Error('COMPLETED: This consultation has ended') };
    }

    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        consultation_id: consultationId,
        sender_id: user.id,
        sender_role: senderRole,
        message: message.trim(),
      })
      .select()
      .single();

    if (error) {
      console.error('Error sending message:', error);
      return { data: null, error: new Error(error.message) };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error('Unexpected error sending message:', err);
    return { data: null, error: err };
  }
}

/**
 * Get all messages for a consultation
 */
export async function getMessages(
  consultationId: string
): Promise<{ data: ChatMessage[]; error: Error | null }> {
  try {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('consultation_id', consultationId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching messages:', error);
      return { data: [], error: new Error(error.message) };
    }

    return { data: data || [], error: null };
  } catch (err: any) {
    console.error('Unexpected error:', err);
    return { data: [], error: err };
  }
}

/**
 * Mark messages as read
 */
export async function markMessagesAsRead(
  consultationId: string,
  excludeSenderId: string
): Promise<{ success: boolean; error: Error | null }> {
  try {
    const { error } = await supabase
      .from('chat_messages')
      .update({ is_read: true })
      .eq('consultation_id', consultationId)
      .neq('sender_id', excludeSenderId)
      .eq('is_read', false);

    if (error) {
      console.error('Error marking messages as read:', error);
      return { success: false, error: new Error(error.message) };
    }

    return { success: true, error: null };
  } catch (err: any) {
    console.error('Unexpected error:', err);
    return { success: false, error: err };
  }
}

/**
 * Get unread message count for a consultation
 */
export async function getUnreadCount(
  consultationId: string,
  userId: string
): Promise<{ count: number; error: Error | null }> {
  try {
    const { count, error } = await supabase
      .from('chat_messages')
      .select('*', { count: 'exact', head: true })
      .eq('consultation_id', consultationId)
      .neq('sender_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error getting unread count:', error);
      return { count: 0, error: new Error(error.message) };
    }

    return { count: count || 0, error: null };
  } catch (err: any) {
    console.error('Unexpected error:', err);
    return { count: 0, error: err };
  }
}

// ============================================
// REALTIME SUBSCRIPTIONS
// ============================================

/**
 * Subscribe to new messages in a consultation
 * Returns an unsubscribe function
 */
export function subscribeToMessages(
  consultationId: string,
  onNewMessage: (message: ChatMessage) => void
): () => void {
  const channel = supabase
    .channel(`chat:${consultationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `consultation_id=eq.${consultationId}`,
      },
      (payload: RealtimePostgresChangesPayload<ChatMessage>) => {
        console.log('New message received:', payload.new);
        onNewMessage(payload.new as ChatMessage);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to pending consultation requests (For doctors)
 * Returns an unsubscribe function
 */
export function subscribeToPendingRequests(
  onNewRequest: (request: ConsultationRequest) => void,
  onRequestUpdated: (request: ConsultationRequest) => void
): () => void {
  const channel = supabase
    .channel('pending-consultations')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'consultation_requests',
      },
      (payload: RealtimePostgresChangesPayload<ConsultationRequest>) => {
        if ((payload.new as ConsultationRequest).status === 'pending') {
          console.log('New consultation request:', payload.new);
          onNewRequest(payload.new as ConsultationRequest);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'consultation_requests',
      },
      (payload: RealtimePostgresChangesPayload<ConsultationRequest>) => {
        console.log('Consultation updated:', payload.new);
        onRequestUpdated(payload.new as ConsultationRequest);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribe to a specific consultation status changes
 * Useful for user waiting for doctor to accept
 */
export function subscribeToConsultationStatus(
  consultationId: string,
  onStatusChange: (request: ConsultationRequest) => void
): () => void {
  const channel = supabase
    .channel(`consultation:${consultationId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'consultation_requests',
        filter: `id=eq.${consultationId}`,
      },
      (payload: RealtimePostgresChangesPayload<ConsultationRequest>) => {
        console.log('Consultation status changed:', payload.new);
        onStatusChange(payload.new as ConsultationRequest);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    supabase.removeChannel(channel);
  };
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Get current user ID
 */
export async function getCurrentUserId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id || null;
}

/**
 * Check if current user is a doctor
 */
export async function isCurrentUserDoctor(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.user_metadata?.role === 'doctor';
}

/**
 * Format timestamp for display
 */
export function formatMessageTime(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  
  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  
  return date.toLocaleDateString([], { 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit', 
    minute: '2-digit' 
  });
}

export function getSeverityColor(severity: 'mild' | 'moderate' | 'severe'): string {
  switch (severity) {
    case 'mild': return '#22c55e'; // green
    case 'moderate': return '#f59e0b'; // amber
    case 'severe': return '#ef4444'; // red
    default: return '#6b7280'; // gray
  }
}