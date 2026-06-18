// // utils/consultationHelpers.ts
// import { supabase } from "../supabase";

// interface BlockSlotParams {
//   consultationId: string;
//   doctorId: string;
//   scheduledDate: string;
//   consultationType: string;
// }

// interface SlotAvailability {
//   isAvailable: boolean;
//   reason?: string;
//   existingBooking?: any;
// }

// /**
//  * Confirm consultation and block the time slot for all other bookings
//  */
// export const confirmAndBlockSlot = async ({
//   consultationId,
//   doctorId,
//   scheduledDate,
//   consultationType,
// }: BlockSlotParams) => {
//   try {
//     console.log("🔒 Confirming and blocking slot...");
//     console.log("Consultation ID:", consultationId);
//     console.log("Doctor ID:", doctorId);
//     console.log("Scheduled Date:", scheduledDate);

//     // 1. Update the consultation to confirmed status
//     // This will trigger the database function to block the slot
//     const { data: confirmedConsultation, error: confirmError } = await supabase
//       .from("consultations")
//       .update({
//         status: "confirmed",
//         is_slot_blocked: true,
//         confirmed_at: new Date().toISOString(),
//         updated_at: new Date().toISOString(),
//       })
//       .eq("consultation_id", consultationId)
//       .select()
//       .single();

//     if (confirmError) throw confirmError;

//     console.log("✅ Consultation confirmed:", confirmedConsultation);

//     // 2. The database trigger will automatically:
//     //    - Mark this slot as blocked
//     //    - Reject other pending consultations at the same time

//     // 3. Notify affected patients
//     await notifyAffectedPatients({
//       doctorId,
//       scheduledDate,
//       excludeConsultationId: consultationId,
//       consultationType,
//     });

//     return { success: true, data: confirmedConsultation };
//   } catch (error: any) {
//     console.error("❌ Error confirming and blocking slot:", error);
//     return { success: false, error: error.message };
//   }
// };

// /**
//  * Check if a time slot is available for booking
//  */
// export const checkSlotAvailability = async (
//   doctorId: string,
//   scheduledDate: string
// ): Promise<SlotAvailability> => {
//   try {
//     console.log("🔍 Checking slot availability...");
//     console.log("Doctor ID:", doctorId);
//     console.log("Scheduled Date:", scheduledDate);

//     // Check if ANY consultation exists at this exact time
//     // regardless of consultation type (video, chat, or in-person)
//     const { data: existingBookings, error } = await supabase
//       .from("consultations")
//       .select("consultation_id, status, consultation_type, is_slot_blocked")
//       .eq("doctor_id", doctorId)
//       .eq("scheduled_date", scheduledDate)
//       .in("status", ["pending", "confirmed"]);

//     if (error) throw error;

//     if (existingBookings && existingBookings.length > 0) {
//       const existingBooking = existingBookings[0];
//       console.log("❌ Slot already booked:", existingBooking);

//       return {
//         isAvailable: false,
//         reason: `This time slot is already booked for a ${existingBooking.consultation_type} consultation. The doctor can only handle one patient at a time.`,
//         existingBooking,
//       };
//     }

//     console.log("✅ Slot is available");
//     return { isAvailable: true };
//   } catch (error: any) {
//     console.error("Error checking slot availability:", error);
//     return {
//       isAvailable: false,
//       reason: "Error checking availability. Please try again.",
//     };
//   }
// };

// /**
//  * Get all booked slots for a doctor on a specific date
//  */
// export const getBookedSlots = async (
//   doctorId: string,
//   date: Date
// ): Promise<string[]> => {
//   try {
//     const startOfDay = new Date(date);
//     startOfDay.setHours(0, 0, 0, 0);

//     const endOfDay = new Date(date);
//     endOfDay.setHours(23, 59, 59, 999);

//     console.log("📅 Fetching booked slots for:", doctorId);
//     console.log("Date range:", startOfDay.toISOString(), "to", endOfDay.toISOString());

//     // Get ALL consultations (video, chat, in-person) that block the slot
//     const { data: bookedSlots, error } = await supabase
//       .from("consultations")
//       .select("scheduled_date, consultation_type, status")
//       .eq("doctor_id", doctorId)
//       .gte("scheduled_date", startOfDay.toISOString())
//       .lte("scheduled_date", endOfDay.toISOString())
//       .in("status", ["pending", "confirmed"]);

//     if (error) throw error;

//     const bookedTimes: string[] = [];

//     if (bookedSlots && bookedSlots.length > 0) {
//       bookedSlots.forEach((slot) => {
//         const slotDate = new Date(slot.scheduled_date);
//         const hours = slotDate.getHours().toString().padStart(2, "0");
//         const minutes = slotDate.getMinutes().toString().padStart(2, "0");
//         const timeString = `${hours}:${minutes}`;
//         bookedTimes.push(timeString);
//         console.log(`✓ Slot ${timeString} is ${slot.status} (${slot.consultation_type})`);
//       });
//     }

//     console.log(`Found ${bookedTimes.length} booked slots`);
//     return bookedTimes;
//   } catch (error) {
//     console.error("Error fetching booked slots:", error);
//     return [];
//   }
// };

// /**
//  * Notify patients whose consultation requests were rejected due to slot unavailability
//  */
// const notifyAffectedPatients = async ({
//   doctorId,
//   scheduledDate,
//   excludeConsultationId,
//   consultationType,
// }: {
//   doctorId: string;
//   scheduledDate: string;
//   excludeConsultationId: string;
//   consultationType: string;
// }) => {
//   try {
//     console.log("📧 Notifying affected patients...");

//     // Get rejected consultations
//     const { data: rejectedConsultations, error } = await supabase
//       .from("consultations")
//       .select(`
//         consultation_id,
//         patient_id,
//         scheduled_date,
//         consultation_type
//       `)
//       .eq("doctor_id", doctorId)
//       .eq("scheduled_date", scheduledDate)
//       .eq("status", "slot_unavailable")
//       .neq("consultation_id", excludeConsultationId);

//     if (error) throw error;

//     if (!rejectedConsultations || rejectedConsultations.length === 0) {
//       console.log("No patients to notify");
//       return;
//     }

//     console.log(`Notifying ${rejectedConsultations.length} patients`);

//     // Create notifications for each affected patient
//     const notifications = rejectedConsultations.map((consultation) => {
//       const slotTime = new Date(consultation.scheduled_date);
//       const timeString = slotTime.toLocaleTimeString("en-US", {
//         hour: "2-digit",
//         minute: "2-digit",
//       });
//       const dateString = slotTime.toLocaleDateString("en-US", {
//         weekday: "long",
//         year: "numeric",
//         month: "long",
//         day: "numeric",
//       });

//       return {
//         user_id: consultation.patient_id,
//         type: "slot_unavailable",
//         title: "Consultation Slot Unavailable",
//         message: `Unfortunately, your ${consultation.consultation_type} consultation request for ${dateString} at ${timeString} is no longer available. The doctor has confirmed another booking for this time. Please select a different time slot.`,
//         related_id: consultation.consultation_id,
//         is_read: false,
//         created_at: new Date().toISOString(),
//       };
//     });

//     const { error: notifError } = await supabase
//       .from("notifications")
//       .insert(notifications);

//     if (notifError) throw notifError;

//     console.log("✅ Notifications sent successfully");
//   } catch (error) {
//     console.error("Error notifying patients:", error);
//   }
// };

// /**
//  * Cancel a consultation and free up the slot
//  */
// export const cancelConsultationAndFreeSlot = async (
//   consultationId: string
// ) => {
//   try {
//     console.log("❌ Canceling consultation:", consultationId);

//     const { data, error } = await supabase
//       .from("consultations")
//       .update({
//         status: "cancelled",
//         is_slot_blocked: false,
//         updated_at: new Date().toISOString(),
//       })
//       .eq("consultation_id", consultationId)
//       .select()
//       .single();

//     if (error) throw error;

//     console.log("✅ Consultation cancelled, slot freed");
//     return { success: true, data };
//   } catch (error: any) {
//     console.error("Error canceling consultation:", error);
//     return { success: false, error: error.message };
//   }
// };

// utils/consultationHelpers.ts
import { supabase } from '../../supabase';

interface BlockSlotParams {
  consultationId: string;
  doctorId: string;
  scheduledDate: string;
  consultationType: string;
}

interface SlotAvailability {
  isAvailable: boolean;
  reason?: string;
  existingBooking?: any;
}

/**
 * Confirm consultation and block the time slot for all other bookings
 */
export const confirmAndBlockSlot = async ({
  consultationId,
  doctorId,
  scheduledDate,
  consultationType,
}: BlockSlotParams) => {
  try {
    console.log("🔒 Confirming and blocking slot...");
    console.log("Consultation ID:", consultationId);
    console.log("Doctor ID:", doctorId);
    console.log("Scheduled Date:", scheduledDate);

    // 1. Update the consultation to confirmed status
    // This will trigger the database function to block the slot
    const { data: confirmedConsultation, error: confirmError } = await supabase
      .from("consultations")
      .update({
        status: "confirmed",
        is_slot_blocked: true,
        confirmed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("consultation_id", consultationId)
      .select()
      .single();

    if (confirmError) throw confirmError;

    console.log("✅ Consultation confirmed:", confirmedConsultation);

    // 2. The database trigger will automatically:
    //    - Mark this slot as blocked
    //    - Reject other pending consultations at the same time

    // 3. Notify affected patients
    await notifyAffectedPatients({
      doctorId,
      scheduledDate,
      excludeConsultationId: consultationId,
      consultationType,
    });

    return { success: true, data: confirmedConsultation };
  } catch (error: any) {
    console.error("❌ Error confirming and blocking slot:", error);
    return { success: false, error: error.message };
  }
};

/**
 * Check if a time slot is available for booking
 */
export const checkSlotAvailability = async (
  doctorId: string,
  scheduledDate: string
): Promise<SlotAvailability> => {
  try {
    console.log("🔍 Checking slot availability...");
    console.log("Doctor ID:", doctorId);
    console.log("Scheduled Date:", scheduledDate);

    // Check if a CONFIRMED consultation exists at this exact time
    // regardless of consultation type (video, chat, or in-person)
    const { data: existingBookings, error } = await supabase
      .from("consultations")
      .select("consultation_id, status, consultation_type, is_slot_blocked")
      .eq("doctor_id", doctorId)
      .eq("scheduled_date", scheduledDate)
      .in("status", ["confirmed"]);

    if (error) throw error;

    if (existingBookings && existingBookings.length > 0) {
      const existingBooking = existingBookings[0];
      console.log("❌ Slot already booked:", existingBooking);

      return {
        isAvailable: false,
        reason: `This time slot is already booked for a ${existingBooking.consultation_type} consultation. The doctor can only handle one patient at a time.`,
        existingBooking,
      };
    }

    console.log("✅ Slot is available");
    return { isAvailable: true };
  } catch (error: any) {
    console.error("Error checking slot availability:", error);
    return {
      isAvailable: false,
      reason: "Error checking availability. Please try again.",
    };
  }
};

/**
 * Get all booked slots for a doctor on a specific date
 */
export const getBookedSlots = async (
  doctorId: string,
  date: Date
): Promise<string[]> => {
  try {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    console.log("📅 Fetching booked slots for:", doctorId);
    console.log("Date range:", startOfDay.toISOString(), "to", endOfDay.toISOString());

    // Get all CONFIRMED consultations (video, chat, in-person) that block the slot
    const { data: bookedSlots, error } = await supabase
      .from("consultations")
      .select("scheduled_date, consultation_type, status")
      .eq("doctor_id", doctorId)
      .gte("scheduled_date", startOfDay.toISOString())
      .lte("scheduled_date", endOfDay.toISOString())
      .in("status", ["confirmed"]);

    if (error) throw error;

    const bookedTimes: string[] = [];

    if (bookedSlots && bookedSlots.length > 0) {
      bookedSlots.forEach((slot) => {
        const slotDate = new Date(slot.scheduled_date);
        const hours = slotDate.getHours().toString().padStart(2, "0");
        const minutes = slotDate.getMinutes().toString().padStart(2, "0");
        const timeString = `${hours}:${minutes}`;
        bookedTimes.push(timeString);
        console.log(`✓ Slot ${timeString} is ${slot.status} (${slot.consultation_type})`);
      });
    }

    console.log(`Found ${bookedTimes.length} booked slots`);
    return bookedTimes;
  } catch (error) {
    console.error("Error fetching booked slots:", error);
    return [];
  }
};

/**
 * Notify patients whose consultation requests were rejected due to slot unavailability
 */
const notifyAffectedPatients = async ({
  doctorId,
  scheduledDate,
  excludeConsultationId,
  consultationType,
}: {
  doctorId: string;
  scheduledDate: string;
  excludeConsultationId: string;
  consultationType: string;
}) => {
  try {
    console.log("📧 Notifying affected patients...");

    // Get rejected consultations
    const { data: rejectedConsultations, error } = await supabase
      .from("consultations")
      .select(`
        consultation_id,
        patient_id,
        scheduled_date,
        consultation_type
      `)
      .eq("doctor_id", doctorId)
      .eq("scheduled_date", scheduledDate)
      .eq("status", "slot_unavailable")
      .neq("consultation_id", excludeConsultationId);

    if (error) throw error;

    if (!rejectedConsultations || rejectedConsultations.length === 0) {
      console.log("No patients to notify");
      return;
    }

    console.log(`Notifying ${rejectedConsultations.length} patients`);

    // Create notifications for each affected patient
    const notifications = rejectedConsultations.map((consultation) => {
      const slotTime = new Date(consultation.scheduled_date);
      const timeString = slotTime.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const dateString = slotTime.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      return {
        user_id: consultation.patient_id,
        type: "slot_unavailable",
        title: "Consultation Slot Unavailable",
        message: `Unfortunately, your ${consultation.consultation_type} consultation request for ${dateString} at ${timeString} is no longer available. The doctor has confirmed another booking for this time. Please select a different time slot.`,
        related_id: consultation.consultation_id,
        is_read: false,
        created_at: new Date().toISOString(),
      };
    });

    const { error: notifError } = await supabase
      .from("notifications")
      .insert(notifications);

    if (notifError) throw notifError;

    console.log("✅ Notifications sent successfully");
  } catch (error) {
    console.error("Error notifying patients:", error);
  }
};

/**
 * Cancel a consultation and free up the slot
 */
export const cancelConsultationAndFreeSlot = async (
  consultationId: string
) => {
  try {
    console.log("❌ Canceling consultation:", consultationId);

    const { data, error } = await supabase
      .from("consultations")
      .update({
        status: "cancelled",
        is_slot_blocked: false,
        updated_at: new Date().toISOString(),
      })
      .eq("consultation_id", consultationId)
      .select()
      .single();

    if (error) throw error;

    console.log("✅ Consultation cancelled, slot freed");
    return { success: true, data };
  } catch (error: any) {
    console.error("Error canceling consultation:", error);
    return { success: false, error: error.message };
  }
};