

// // import React, { useState, useEffect } from "react";
// // import {
// //   View,
// //   Text,
// //   StyleSheet,
// //   Modal,
// //   TouchableOpacity,
// //   TextInput,
// //   ScrollView,
// //   Alert,
// //   ActivityIndicator,
// // } from "react-native";
// // import { Ionicons } from "@expo/vector-icons";
// // import { supabase } from "../supabase";
// // import { colors, fonts } from "@/constants/colors";

// // interface BookConsultationModalProps {
// //   visible: boolean;
// //   onClose: () => void;
// //   doctor: {
// //     id: string;
// //     name: string;
// //     speciality: string;
// //     city: string;
// //   };
// //   onSuccess?: () => void;
// // }

// // type ConsultationType = "video" | "chat" | "in-person";

// // interface TimeSlot {
// //   time: string;
// //   available: boolean;
// // }

// // const BookConsultationModal: React.FC<BookConsultationModalProps> = ({
// //   visible,
// //   onClose,
// //   doctor,
// //   onSuccess,
// // }) => {
// //   const [consultationType, setConsultationType] = useState<ConsultationType>("video");
// //   const [selectedDate, setSelectedDate] = useState<Date>(new Date());
// //   const [selectedTime, setSelectedTime] = useState<string>("");
// //   const [symptoms, setSymptoms] = useState("");
// //   const [medicalNotes, setMedicalNotes] = useState("");
// //   const [duration, setDuration] = useState(30);
// //   const [loading, setLoading] = useState(false);
// //   const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
// //   const [loadingSlots, setLoadingSlots] = useState(false);

// //   // Reset form when modal opens
// //   useEffect(() => {
// //     if (visible) {
// //       const tomorrow = new Date();
// //       tomorrow.setDate(tomorrow.getDate() + 1);
// //       tomorrow.setHours(0, 0, 0, 0);
// //       setSelectedDate(tomorrow);
// //       setSelectedTime("");
// //       setSymptoms("");
// //       setMedicalNotes("");
// //       setConsultationType("video");
// //       setDuration(30);
// //     }
// //   }, [visible]);

// //   // Fetch available time slots when date changes
// //   useEffect(() => {
// //     if (visible && selectedDate) {
// //       fetchAvailableSlots();
// //     }
// //   }, [selectedDate, visible]);

// //   // Get next 7 days for selection
// //   const getNextDays = () => {
// //     return Array.from({ length: 7 }).map((_, i) => {
// //       const d = new Date();
// //       d.setDate(d.getDate() + i + 1);
// //       d.setHours(0, 0, 0, 0);
// //       return d;
// //     });
// //   };

// //   // Fetch available time slots for selected date
// //   const fetchAvailableSlots = async () => {
// //     try {
// //       setLoadingSlots(true);
      
// //       // Get current user to check their confirmed appointments
// //       const { data: { session } } = await supabase.auth.getSession();
// //       const userEmail = session?.user?.email;
// //       let patientConfirmedTimes = new Set<string>();
      
// //       if (userEmail) {
// //         const { data: currentUser } = await supabase
// //           .from('users')
// //           .select('user_id')
// //           .eq('email', userEmail)
// //           .single();
        
// //         if (currentUser) {
// //           // Check if patient has confirmed appointments on selected date
// //           const dateStr = selectedDate.toISOString().split('T')[0];
// //           const { data: patientSlots } = await supabase
// //             .from('consultations')
// //             .select('scheduled_date')
// //             .eq('patient_id', currentUser.user_id)
// //             .gte('scheduled_date', `${dateStr}T00:00:00`)
// //             .lt('scheduled_date', `${dateStr}T23:59:59`)
// //             .in('status', ['confirmed']);
          
// //           (patientSlots || []).forEach((booking) => {
// //             const bookedTime = new Date(booking.scheduled_date);
// //             const timeString = `${bookedTime.getHours().toString().padStart(2, '0')}:${bookedTime.getMinutes().toString().padStart(2, '0')}`;
// //             patientConfirmedTimes.add(timeString);
// //           });
// //         }
// //       }
      
// //       // Generate time slots from 9 AM to 5 PM
// //       const slots: TimeSlot[] = [];
// //       for (let hour = 9; hour <= 17; hour++) {
// //         for (let minute = 0; minute < 60; minute += 30) {
// //           if (hour === 17 && minute > 0) break; // Stop at 5:00 PM
          
// //           const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
// //           slots.push({ time: timeString, available: true });
// //         }
// //       }

// //       // Check which slots are already booked by doctor
// //       const dateStr = selectedDate.toISOString().split('T')[0];
      
// //       const { data: bookedSlots, error } = await supabase
// //         .from('consultations')
// //         .select('scheduled_date')
// //         .eq('doctor_id', doctor.id)
// //         .gte('scheduled_date', `${dateStr}T00:00:00`)
// //         .lt('scheduled_date', `${dateStr}T23:59:59`)
// //         .in('status', ['confirmed']);

// //       if (error) throw error;

// //       // Mark booked slots as unavailable
// //       if (bookedSlots) {
// //         bookedSlots.forEach((booking) => {
// //           const bookedTime = new Date(booking.scheduled_date);
// //           const timeString = `${bookedTime.getHours().toString().padStart(2, '0')}:${bookedTime.getMinutes().toString().padStart(2, '0')}`;
// //           const slotIndex = slots.findIndex(s => s.time === timeString);
// //           if (slotIndex !== -1) {
// //             slots[slotIndex].available = false;
// //           }
// //         });
// //       }

// //       // Mark slots where patient already has confirmed appointment as unavailable
// //       patientConfirmedTimes.forEach((timeString) => {
// //         const slotIndex = slots.findIndex(s => s.time === timeString);
// //         if (slotIndex !== -1) {
// //           slots[slotIndex].available = false;
// //         }
// //       });

// //       setAvailableSlots(slots);
// //     } catch (error) {
// //       console.error('Error fetching slots:', error);
// //     } finally {
// //       setLoadingSlots(false);
// //     }
// //   };

// //   // Calculate consultation fee
// // const calculateFee = () => {
// //   const baseRates = {
// //     video: 600,
// //     chat: 500,
// //     "in-person": 1500,
// //   };

// //   return baseRates[consultationType] || 0;
// // };


// //   const handleBookConsultation = async () => {
// //     // Validation
// //     if (!selectedTime) {
// //       Alert.alert("Required", "Please select a time slot");
// //       return;
// //     }

// //     if (!symptoms.trim()) {
// //       Alert.alert("Required", "Please describe your health concerns");
// //       return;
// //     }

// //     if (symptoms.trim().length < 10) {
// //       Alert.alert("Required", "Please provide more details about your symptoms (at least 10 characters)");
// //       return;
// //     }

// //     try {
// //       setLoading(true);

// //       // Get current user
// //       const { data: { session } } = await supabase.auth.getSession();
// //       if (!session?.user) {
// //         Alert.alert("Error", "You must be logged in to book a consultation");
// //         return;
// //       }

// //       // Get user ID from users table
// //       const { data: userData, error: userError } = await supabase
// //         .from("users")
// //         .select("user_id")
// //         .eq("email", session.user.email)
// //         .single();

// //       if (userError || !userData) {
// //         Alert.alert("Error", "User not found. Please complete your profile.");
// //         return;
// //       }

// //       // Create scheduled datetime
// //       const [hours, minutes] = selectedTime.split(":").map(Number);
// //       const scheduledDateTime = new Date(selectedDate);
// //       scheduledDateTime.setHours(hours, minutes, 0, 0);

// //       // Check if slot is still available (race condition prevention)
// //       const { data: existingBooking } = await supabase
// //         .from('consultations')
// //         .select('consultation_id')
// //         .eq('doctor_id', doctor.id)
// //         .eq('scheduled_date', scheduledDateTime.toISOString())
// //         .in('status', ['confirmed'])
// //         .maybeSingle();

// //       if (existingBooking) {
// //         Alert.alert("Unavailable", "This time slot has just been booked. Please select another time.");
// //         fetchAvailableSlots(); // Refresh slots
// //         return;
// //       }

// //       // Check if patient already has a confirmed appointment at this time
// //       const { data: patientExisting } = await supabase
// //         .from('consultations')
// //         .select('consultation_id')
// //         .eq('patient_id', userData.user_id)
// //         .eq('scheduled_date', scheduledDateTime.toISOString())
// //         .in('status', ['confirmed'])
// //         .maybeSingle();

// //       if (patientExisting) {
// //         Alert.alert("Already Booked", "You already have a confirmed appointment at this time.");
// //         fetchAvailableSlots(); // Refresh slots
// //         return;
// //       }

// //       const amount = calculateFee();

// //       // Insert consultation
// //       const { error: insertError } = await supabase
// //         .from("consultations")
// //         .insert({
// //           patient_id: userData.user_id,
// //           doctor_id: doctor.id,
// //           consultation_type: consultationType,
// //           scheduled_date: scheduledDateTime.toISOString(),
// //           duration_minutes: duration,
// //           symptoms: symptoms.trim(),
// //           medical_notes: medicalNotes.trim() || null,
// //           status: "pending",
// //           is_urgent: false,
// //           amount,
// //           payment_status: "pending",
// //         });

// //       if (insertError) throw insertError;

// //       Alert.alert(
// //         "Success! 🎉",
// //         `Your consultation has been booked with Dr. ${doctor.name}\n\nDate: ${scheduledDateTime.toLocaleDateString('en-US', { 
// //           weekday: 'long',
// //           year: 'numeric',
// //           month: 'long',
// //           day: 'numeric'
// //         })}\nTime: ${selectedTime}\nFee: PKR ${amount}\n\nYou will receive a confirmation once the doctor accepts your booking.`,
// //         [{ 
// //           text: "OK", 
// //           onPress: () => { 
// //             onClose(); 
// //             onSuccess?.(); 
// //           } 
// //         }]
// //       );
// //     } catch (err: any) {
// //       console.error('Booking error:', err);
// //       Alert.alert("Error", err.message || "Failed to book consultation. Please try again.");
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   const formatDate = (date: Date) => {
// //     const today = new Date();
// //     const tomorrow = new Date(today);
// //     tomorrow.setDate(tomorrow.getDate() + 1);

// //     if (date.toDateString() === tomorrow.toDateString()) {
// //       return "Tomorrow";
// //     }

// //     return date.toLocaleDateString('en-US', { 
// //       weekday: 'short',
// //       month: 'short',
// //       day: 'numeric'
// //     });
// //   };

// //   return (
// //     <Modal visible={visible} animationType="slide" transparent>
// //       <View style={styles.overlay}>
// //         <View style={styles.modal}>
// //           {/* Header */}
// //           <View style={styles.header}>
// //             <View>
// //               <Text style={styles.title}>Schedule Appointment</Text>
// //               <Text style={styles.subtitle}>Dr. {doctor.name} - {doctor.speciality}</Text>
// //             </View>
// //             <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
// //               <Ionicons name="close" size={24} color={colors.text} />
// //             </TouchableOpacity>
// //           </View>

// //           <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>
// //             {/* Consultation Type */}
// //             <Text style={styles.label}>Appointment Type</Text>
// //             <View style={styles.typeRow}>
// //               <TouchableOpacity
// //                 style={[
// //                   styles.typeOption,
// //                   consultationType === "video" && styles.typeOptionActive,
// //                 ]}
// //                 onPress={() => setConsultationType("video")}
// //               >
// //                 <Ionicons 
// //                   name="videocam" 
// //                   size={24} 
// //                   color={consultationType === "video" ? colors.white : colors.primary} 
// //                 />
// //                 <Text style={[
// //                   styles.typeText,
// //                   consultationType === "video" && styles.typeTextActive,
// //                 ]}>
// //                   Video Call
// //                 </Text>
// //                 <Text style={[
// //                   styles.typePrice,
// //                   consultationType === "video" && styles.typePriceActive,
// //                 ]}>
// //                   PKR 600
// //                 </Text>
// //               </TouchableOpacity>

// //               <TouchableOpacity
// //                 style={[
// //                   styles.typeOption,
// //                   consultationType === "chat" && styles.typeOptionActive,
// //                 ]}
// //                 onPress={() => setConsultationType("chat")}
// //               >
// //                 <Ionicons 
// //                   name="chatbubbles" 
// //                   size={24} 
// //                   color={consultationType === "chat" ? colors.white : colors.primary} 
// //                 />
// //                 <Text style={[
// //                   styles.typeText,
// //                   consultationType === "chat" && styles.typeTextActive,
// //                 ]}>
// //                   Chat
// //                 </Text>
// //                 <Text style={[
// //                   styles.typePrice,
// //                   consultationType === "chat" && styles.typePriceActive,
// //                 ]}>
// //                   PKR 400
// //                 </Text>
// //               </TouchableOpacity>

// //               <TouchableOpacity
// //                 style={[
// //                   styles.typeOption,
// //                   consultationType === "in-person" && styles.typeOptionActive,
// //                 ]}
// //                 onPress={() => setConsultationType("in-person")}
// //               >
// //                 <Ionicons 
// //                   name="location" 
// //                   size={24} 
// //                   color={consultationType === "in-person" ? colors.white : colors.primary} 
// //                 />
// //                 <Text style={[
// //                   styles.typeText,
// //                   consultationType === "in-person" && styles.typeTextActive,
// //                 ]}>
// //                   In-Person
// //                 </Text>
// //                 <Text style={[
// //                   styles.typePrice,
// //                   consultationType === "in-person" && styles.typePriceActive,
// //                 ]}>
// //                   PKR 1500
// //                 </Text>
// //               </TouchableOpacity>
// //             </View>

// //             {/* Date Selection */}
// //             <Text style={styles.label}>Select Date</Text>
// //             <ScrollView horizontal showsHorizontalScrollIndicator={false}>
// //               <View style={styles.dateRow}>
// //                 {getNextDays().map((d) => (
// //                   <TouchableOpacity
// //                     key={d.toDateString()}
// //                     style={[
// //                       styles.dateOption,
// //                       selectedDate.toDateString() === d.toDateString() && styles.dateOptionActive,
// //                     ]}
// //                     onPress={() => {
// //                       setSelectedDate(d);
// //                       setSelectedTime(""); // Reset time when date changes
// //                     }}
// //                   >
// //                     <Text style={[
// //                       styles.dateDay,
// //                       selectedDate.toDateString() === d.toDateString() && styles.dateDayActive,
// //                     ]}>
// //                       {d.toLocaleDateString('en-US', { weekday: 'short' })}
// //                     </Text>
// //                     <Text style={[
// //                       styles.dateNumber,
// //                       selectedDate.toDateString() === d.toDateString() && styles.dateNumberActive,
// //                     ]}>
// //                       {d.getDate()}
// //                     </Text>
// //                     <Text style={[
// //                       styles.dateMonth,
// //                       selectedDate.toDateString() === d.toDateString() && styles.dateMonthActive,
// //                     ]}>
// //                       {d.toLocaleDateString('en-US', { month: 'short' })}
// //                     </Text>
// //                   </TouchableOpacity>
// //                 ))}
// //               </View>
// //             </ScrollView>

// //             {/* Time Selection */}
// //             <Text style={styles.label}>Select Time</Text>
// //             {loadingSlots ? (
// //               <View style={styles.loadingSlots}>
// //                 <ActivityIndicator size="small" color={colors.primary} />
// //                 <Text style={styles.loadingText}>Loading available slots...</Text>
// //               </View>
// //             ) : (
// //               <View style={styles.timeGrid}>
// //                 {availableSlots.map((slot) => (
// //                   <TouchableOpacity
// //                     key={slot.time}
// //                     style={[
// //                       styles.timeOption,
// //                       !slot.available && styles.timeOptionDisabled,
// //                       selectedTime === slot.time && slot.available && styles.timeOptionActive,
// //                     ]}
// //                     onPress={() => slot.available && setSelectedTime(slot.time)}
// //                     disabled={!slot.available}
// //                   >
// //                     <Text style={[
// //                       styles.timeText,
// //                       !slot.available && styles.timeTextDisabled,
// //                       selectedTime === slot.time && slot.available && styles.timeTextActive,
// //                     ]}>
// //                       {slot.time}
// //                     </Text>
// //                     {!slot.available && (
// //                       <Text style={styles.bookedLabel}>Booked</Text>
// //                     )}
// //                   </TouchableOpacity>
// //                 ))}
// //               </View>
// //             )}

// //             {/* Duration */}
// //             <Text style={styles.label}>Duration</Text>
// //             <View style={styles.durationRow}>
// //               {[30, 45, 60].map((min) => (
// //                 <TouchableOpacity
// //                   key={min}
// //                   style={[
// //                     styles.durationOption,
// //                     duration === min && styles.durationOptionActive,
// //                   ]}
// //                   onPress={() => setDuration(min)}
// //                 >
// //                   <Text style={[
// //                     styles.durationText,
// //                     duration === min && styles.durationTextActive,
// //                   ]}>
// //                     {min} mins
// //                   </Text>
// //                 </TouchableOpacity>
// //               ))}
// //             </View>

// //             {/* Health Concerns */}
// //             <Text style={styles.label}>Describe Your Health Concerns *</Text>
// //             <TextInput
// //               style={styles.textArea}
// //               multiline
// //               numberOfLines={4}
// //               value={symptoms}
// //               onChangeText={setSymptoms}
// //               placeholder="Please describe your symptoms, health concerns, or reason for consultation..."
// //               placeholderTextColor="#9CA3AF"
// //             />

// //             {/* Medical Notes (Optional) */}
// //             <Text style={styles.label}>Additional Medical Information (Optional)</Text>
// //             <TextInput
// //               style={styles.textArea}
// //               multiline
// //               numberOfLines={3}
// //               value={medicalNotes}
// //               onChangeText={setMedicalNotes}
// //               placeholder="Any allergies, current medications, or relevant medical history..."
// //               placeholderTextColor="#9CA3AF"
// //             />

// //             {/* Fee Summary */}
// //             <View style={styles.feeSummary}>
// //               <View style={styles.feeRow}>
// //                 <Text style={styles.feeLabel}>Fees:</Text>
// //                 <Text style={styles.feeValue}>PKR {calculateFee()}</Text>
// //               </View>
// //               <Text style={styles.feeNote}>
// //                 Payment will be processed after doctor confirmation
// //               </Text>
// //             </View>

// //             {/* Book Button */}
// //             <TouchableOpacity
// //               style={[styles.bookBtn, loading && styles.bookBtnDisabled]}
// //               onPress={handleBookConsultation}
// //               disabled={loading}
// //             >
// //               {loading ? (
// //                 <ActivityIndicator color={colors.white} />
// //               ) : (
// //                 <>
// //                   <Ionicons name="checkmark-circle" size={20} color={colors.white} />
// //                   <Text style={styles.bookText}>Confirm Appointment</Text>
// //                 </>
// //               )}
// //             </TouchableOpacity>

// //             <View style={{ height: 20 }} />
// //           </ScrollView>
// //         </View>
// //       </View>
// //     </Modal>
// //   );
// // };

// // const styles = StyleSheet.create({
// //   overlay: { 
// //     flex: 1, 
// //     backgroundColor: "rgba(0,0,0,0.5)", 
// //     justifyContent: "flex-end" 
// //   },
// //   modal: { 
// //     backgroundColor: colors.white, 
// //     borderTopLeftRadius: 24, 
// //     borderTopRightRadius: 24,
// //     maxHeight: "90%",
// //     paddingTop: 20,
// //     marginBottom: 40,
// //   },
// //   scrollView: {
// //     paddingHorizontal: 20,
// //   },
// //   header: { 
// //     flexDirection: "row", 
// //     justifyContent: "space-between",
// //     alignItems: "flex-start",
// //     paddingHorizontal: 20,
// //     marginBottom: 20,
// //   },
// //   title: { 
// //     fontSize: 22, 
// //     fontFamily: fonts.poppinsBold,
// //     color: colors.text,
// //   },
// //   subtitle: {
// //     fontSize: 14,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#6B7280",
// //     marginTop: 2,
// //   },
// //   closeBtn: {
// //     padding: 4,
// //   },
// //   label: { 
// //     marginTop: 20, 
// //     marginBottom: 12,
// //     fontSize: 15,
// //     fontFamily: fonts.poppinsSemiBold,
// //     color: colors.text,
// //   },

// //   // Consultation Type
// //   typeRow: { 
// //     flexDirection: "row", 
// //     gap: 10,
// //   },
// //   typeOption: { 
// //     flex: 1,
// //     padding: 16,
// //     borderWidth: 2,
// //     borderColor: "#E5E7EB",
// //     borderRadius: 12,
// //     alignItems: "center",
// //     gap: 8,
// //   },
// //   typeOptionActive: { 
// //     backgroundColor: colors.primary,
// //     borderColor: colors.primary,
// //   },
// //   typeText: { 
// //     fontSize: 12,
// //     fontFamily: fonts.poppinsSemiBold,
// //     color: colors.text,
// //   },
// //   typeTextActive: { 
// //     color: colors.white,
// //   },
// //   typePrice: {
// //     fontSize: 11,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#6B7280",
// //   },
// //   typePriceActive: {
// //     color: colors.white,
// //   },

// //   // Date Selection
// //   dateRow: { 
// //     flexDirection: "row", 
// //     gap: 12,
// //   },
// //   dateOption: { 
// //     padding: 12,
// //     minWidth: 70,
// //     borderWidth: 2,
// //     borderColor: "#E5E7EB",
// //     borderRadius: 12,
// //     alignItems: "center",
// //   },
// //   dateOptionActive: { 
// //     backgroundColor: colors.primary,
// //     borderColor: colors.primary,
// //   },
// //   dateDay: {
// //     fontSize: 11,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#6B7280",
// //   },
// //   dateDayActive: {
// //     color: colors.white,
// //   },
// //   dateNumber: {
// //     fontSize: 20,
// //     fontFamily: fonts.poppinsBold,
// //     color: colors.text,
// //     marginVertical: 4,
// //   },
// //   dateNumberActive: {
// //     color: colors.white,
// //   },
// //   dateMonth: {
// //     fontSize: 11,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#6B7280",
// //   },
// //   dateMonthActive: {
// //     color: colors.white,
// //   },

// //   // Time Selection
// //   timeGrid: { 
// //     flexDirection: "row", 
// //     flexWrap: "wrap", 
// //     gap: 10,
// //   },
// //   timeOption: { 
// //     paddingVertical: 12,
// //     paddingHorizontal: 16,
// //     borderWidth: 2,
// //     borderColor: "#E5E7EB",
// //     borderRadius: 10,
// //     minWidth: "30%",
// //     alignItems: "center",
// //   },
// //   timeOptionActive: { 
// //     backgroundColor: colors.primary,
// //     borderColor: colors.primary,
// //   },
// //   timeOptionDisabled: {
// //     backgroundColor: "#F3F4F6",
// //     borderColor: "#E5E7EB",
// //   },
// //   timeText: { 
// //     fontSize: 14,
// //     fontFamily: fonts.poppinsSemiBold,
// //     color: colors.text,
// //   },
// //   timeTextActive: { 
// //     color: colors.white,
// //   },
// //   timeTextDisabled: {
// //     color: "#9CA3AF",
// //   },
// //   bookedLabel: {
// //     fontSize: 10,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#EF4444",
// //     marginTop: 2,
// //   },
// //   loadingSlots: {
// //     flexDirection: "row",
// //     alignItems: "center",
// //     justifyContent: "center",
// //     padding: 20,
// //     gap: 10,
// //   },
// //   loadingText: {
// //     fontSize: 13,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#6B7280",
// //   },

// //   // Duration
// //   durationRow: {
// //     flexDirection: "row",
// //     gap: 10,
// //   },
// //   durationOption: {
// //     flex: 1,
// //     paddingVertical: 12,
// //     borderWidth: 2,
// //     borderColor: "#E5E7EB",
// //     borderRadius: 10,
// //     alignItems: "center",
// //   },
// //   durationOptionActive: {
// //     backgroundColor: colors.primary,
// //     borderColor: colors.primary,
// //   },
// //   durationText: {
// //     fontSize: 14,
// //     fontFamily: fonts.poppinsSemiBold,
// //     color: colors.text,
// //   },
// //   durationTextActive: {
// //     color: colors.white,
// //   },

// //   // Text Areas
// //   textArea: { 
// //     borderWidth: 1.5,
// //     borderColor: "#E5E7EB",
// //     borderRadius: 12,
// //     padding: 14,
// //     fontSize: 14,
// //     fontFamily: fonts.poppinsMedium,
// //     color: colors.text,
// //     textAlignVertical: "top",
// //     backgroundColor: "#F9FAFB",
// //   },

// //   // Fee Summary
// //   feeSummary: {
// //     backgroundColor: "#F0F9FF",
// //     padding: 16,
// //     borderRadius: 12,
// //     marginTop: 20,
// //     borderWidth: 1,
// //     borderColor: "#BFDBFE",
// //   },
// //   feeRow: {
// //     flexDirection: "row",
// //     justifyContent: "space-between",
// //     alignItems: "center",
// //   },
// //   feeLabel: {
// //     fontSize: 14,
// //     fontFamily: fonts.poppinsSemiBold,
// //     color: colors.text,
// //   },
// //   feeValue: {
// //     fontSize: 18,
// //     fontFamily: fonts.poppinsBold,
// //     color: colors.primary,
// //   },
// //   feeNote: {
// //     fontSize: 11,
// //     fontFamily: fonts.poppinsMedium,
// //     color: "#6B7280",
// //     marginTop: 6,
// //   },

// //   // Book Button
// //   bookBtn: { 
// //     backgroundColor: colors.primary,
// //     padding: 16,
// //     borderRadius: 12,
// //     marginTop: 20,
// //     flexDirection: "row",
// //     alignItems: "center",
// //     justifyContent: "center",
// //     gap: 8,
// //   },
// //   bookBtnDisabled: {
// //     opacity: 0.6,
// //   },
// //   bookText: { 
// //     color: colors.white,
// //     fontSize: 16,
// //     fontFamily: fonts.poppinsBold,
// //   },
// // });

// // export default BookConsultationModal;
// import React, { useState, useEffect } from "react";
// import {
//   View,
//   Text,
//   StyleSheet,
//   Modal,
//   TouchableOpacity,
//   TextInput,
//   ScrollView,
//   Alert,
//   ActivityIndicator,
// } from "react-native";
// import { Ionicons } from "@expo/vector-icons";
// import { supabase } from "../supabase";
// import { colors, fonts } from "@/constants/colors";

// interface BookConsultationModalProps {
//   visible: boolean;
//   onClose: () => void;
//   doctor: {
//     id: string;
//     name: string;
//     speciality: string;
//     city: string;
//   };
//   onSuccess?: () => void;
// }

// type ConsultationType = "video" | "chat" | "in-person";

// interface TimeSlot {
//   time: string;       // "HH:MM" 24h
//   available: boolean;
//   label: string;      // "9:00 AM" for display
// }

// interface DoctorAvailability {
//   id: string;
//   day_of_week: number;  // 0 = Sunday … 6 = Saturday
//   start_time: string;   // "09:00:00"
//   end_time: string;     // "17:00:00"
//   slot_duration: number; // minutes
//   is_active: boolean;
// }

// // ── helpers ────────────────────────────────────────────────────────────────

// /** "HH:MM:SS" → { hours, minutes } */
// const parseTime = (t: string): { hours: number; minutes: number } => {
//   const [h, m] = t.split(":").map(Number);
//   return { hours: h ?? 0, minutes: m ?? 0 };
// };

// /** "HH:MM" → "9:00 AM" */
// const to12h = (time24: string): string => {
//   const [hStr, mStr] = time24.split(":");
//   const h = Number(hStr);
//   const m = Number(mStr);
//   if (Number.isNaN(h) || Number.isNaN(m)) return time24;
//   const period = h >= 12 ? "PM" : "AM";
//   const displayH = h % 12 === 0 ? 12 : h % 12;
//   return `${displayH}:${mStr} ${period}`;
// };

// /** Generate "HH:MM" slot strings between start and end, stepping by slotDuration */
// const generateSlotTimes = (
//   startTime: string,
//   endTime: string,
//   slotDuration: number
// ): string[] => {
//   const { hours: sh, minutes: sm } = parseTime(startTime);
//   const { hours: eh, minutes: em } = parseTime(endTime);
//   const startTotal = sh * 60 + sm;
//   const endTotal = eh * 60 + em;
//   const slots: string[] = [];
//   for (let t = startTotal; t + slotDuration <= endTotal; t += slotDuration) {
//     const hh = Math.floor(t / 60).toString().padStart(2, "0");
//     const mm = (t % 60).toString().padStart(2, "0");
//     slots.push(`${hh}:${mm}`);
//   }
//   return slots;
// };

// // ── component ──────────────────────────────────────────────────────────────

// const BookConsultationModal: React.FC<BookConsultationModalProps> = ({
//   visible,
//   onClose,
//   doctor,
//   onSuccess,
// }) => {
//   const [consultationType, setConsultationType] = useState<ConsultationType>("video");
//   const [selectedDate, setSelectedDate] = useState<Date>(() => {
//     const d = new Date();
//     d.setDate(d.getDate() + 1);
//     d.setHours(0, 0, 0, 0);
//     return d;
//   });
//   const [selectedTime, setSelectedTime] = useState<string>("");
//   const [symptoms, setSymptoms] = useState("");
//   const [medicalNotes, setMedicalNotes] = useState("");
//   const [duration, setDuration] = useState(30);
//   const [loading, setLoading] = useState(false);

//   // availability data from DB
//   const [availabilityByDay, setAvailabilityByDay] = useState<
//     Map<number, DoctorAvailability[]>
//   >(new Map());
//   const [loadingAvailability, setLoadingAvailability] = useState(false);

//   // computed slots for the selected date
//   const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
//   const [loadingSlots, setLoadingSlots] = useState(false);

//   // ── reset when modal opens ───────────────────────────────────────────────
//   useEffect(() => {
//     if (visible) {
//       const tomorrow = new Date();
//       tomorrow.setDate(tomorrow.getDate() + 1);
//       tomorrow.setHours(0, 0, 0, 0);
//       setSelectedDate(tomorrow);
//       setSelectedTime("");
//       setSymptoms("");
//       setMedicalNotes("");
//       setConsultationType("video");
//       setDuration(30);
//       fetchDoctorAvailability();
//     }
//   }, [visible]);

//   // ── re-compute slots whenever date or availability changes ───────────────
//   useEffect(() => {
//     if (visible && availabilityByDay.size > 0) {
//       fetchAvailableSlots();
//     }
//   }, [selectedDate, availabilityByDay]);

//   // ── fetch doctor_availability rows ───────────────────────────────────────
//   const fetchDoctorAvailability = async () => {
//     try {
//       setLoadingAvailability(true);
//       const { data, error } = await supabase
//         .from("doctor_availability")
//         .select("id, day_of_week, start_time, end_time, slot_duration, is_active")
//         .eq("doctor_id", doctor.id)
//         .eq("is_active", true)
//         .order("day_of_week", { ascending: true });

//       if (error) throw error;

//       // Group by day_of_week
//       const map = new Map<number, DoctorAvailability[]>();
//       (data || []).forEach((row: DoctorAvailability) => {
//         const existing = map.get(row.day_of_week) ?? [];
//         existing.push(row);
//         map.set(row.day_of_week, existing);
//       });
//       setAvailabilityByDay(map);
//     } catch (err) {
//       console.error("fetchDoctorAvailability error:", err);
//     } finally {
//       setLoadingAvailability(false);
//     }
//   };

//   // ── build slots for the selected date ────────────────────────────────────
//   const fetchAvailableSlots = async () => {
//     try {
//       setLoadingSlots(true);

//       const dow = selectedDate.getDay(); // 0 = Sunday
//       const schedules = availabilityByDay.get(dow);

//       if (!schedules || schedules.length === 0) {
//         setAvailableSlots([]);
//         return;
//       }

//       // Generate all slot times from all schedule windows for this day
//       const allSlotTimes = new Set<string>();
//       schedules.forEach((s) => {
//         generateSlotTimes(s.start_time, s.end_time, s.slot_duration).forEach((t) =>
//           allSlotTimes.add(t)
//         );
//       });

//       if (allSlotTimes.size === 0) {
//         setAvailableSlots([]);
//         return;
//       }

//       const dateStr = selectedDate.toISOString().split("T")[0];

//       // Fetch booked slots (doctor + patient) in parallel
//       const [doctorBookings, patientBookings] = await Promise.all([
//         supabase
//           .from("consultations")
//           .select("scheduled_date")
//           .eq("doctor_id", doctor.id)
//           .gte("scheduled_date", `${dateStr}T00:00:00`)
//           .lt("scheduled_date", `${dateStr}T23:59:59`)
//           .in("status", ["confirmed"]),

//         (async () => {
//           const { data: { session } } = await supabase.auth.getSession();
//           if (!session?.user?.email) return { data: null };
//           const { data: u } = await supabase
//             .from("users")
//             .select("user_id")
//             .eq("email", session.user.email)
//             .single();
//           if (!u) return { data: null };
//           return supabase
//             .from("consultations")
//             .select("scheduled_date")
//             .eq("patient_id", u.user_id)
//             .gte("scheduled_date", `${dateStr}T00:00:00`)
//             .lt("scheduled_date", `${dateStr}T23:59:59`)
//             .in("status", ["confirmed"]);
//         })(),
//       ]);

//       const bookedTimes = new Set<string>();
//       const addBooked = (rows: any[] | null) => {
//         (rows || []).forEach((b) => {
//           const d = new Date(b.scheduled_date);
//           bookedTimes.add(
//             `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`
//           );
//         });
//       };
//       addBooked(doctorBookings.data);
//       addBooked((patientBookings as any).data);

//       // Build final slot list, sorted chronologically
//       const slots: TimeSlot[] = Array.from(allSlotTimes)
//         .sort()
//         .map((t) => ({
//           time: t,
//           label: to12h(t),
//           available: !bookedTimes.has(t),
//         }));

//       setAvailableSlots(slots);
//     } catch (err) {
//       console.error("fetchAvailableSlots error:", err);
//       setAvailableSlots([]);
//     } finally {
//       setLoadingSlots(false);
//     }
//   };

//   // ── next 7 days for date picker ──────────────────────────────────────────
//   const getNextDays = () =>
//     Array.from({ length: 7 }).map((_, i) => {
//       const d = new Date();
//       d.setDate(d.getDate() + i + 1);
//       d.setHours(0, 0, 0, 0);
//       return d;
//     });

//   /** Returns true if the doctor has any active availability on this day */
//   const doctorWorksOn = (date: Date) =>
//     (availabilityByDay.get(date.getDay()) ?? []).length > 0;

//   // ── fee ──────────────────────────────────────────────────────────────────
//   const calculateFee = () => {
//     const rates: Record<ConsultationType, number> = {
//       video: 600,
//       chat: 500,
//       "in-person": 1500,
//     };
//     return rates[consultationType] ?? 0;
//   };

//   // ── booking ───────────────────────────────────────────────────────────────
//   const handleBookConsultation = async () => {
//     if (!selectedTime) { Alert.alert("Required", "Please select a time slot"); return; }
//     if (!symptoms.trim()) { Alert.alert("Required", "Please describe your health concerns"); return; }
//     if (symptoms.trim().length < 10) {
//       Alert.alert("Required", "Please provide more details (at least 10 characters)");
//       return;
//     }

//     try {
//       setLoading(true);

//       const { data: { session } } = await supabase.auth.getSession();
//       if (!session?.user) {
//         Alert.alert("Error", "You must be logged in to book a consultation");
//         return;
//       }

//       const { data: userData, error: userError } = await supabase
//         .from("users")
//         .select("user_id")
//         .eq("email", session.user.email)
//         .single();
//       if (userError || !userData) {
//         Alert.alert("Error", "User not found. Please complete your profile.");
//         return;
//       }

//       const [hours, minutes] = selectedTime.split(":").map(Number);
//       const scheduledDateTime = new Date(selectedDate);
//       scheduledDateTime.setHours(hours, minutes, 0, 0);

//       // Race-condition guards
//       const [{ data: existingDoctor }, { data: existingPatient }] = await Promise.all([
//         supabase
//           .from("consultations")
//           .select("consultation_id")
//           .eq("doctor_id", doctor.id)
//           .eq("scheduled_date", scheduledDateTime.toISOString())
//           .in("status", ["confirmed"])
//           .maybeSingle(),
//         supabase
//           .from("consultations")
//           .select("consultation_id")
//           .eq("patient_id", userData.user_id)
//           .eq("scheduled_date", scheduledDateTime.toISOString())
//           .in("status", ["confirmed"])
//           .maybeSingle(),
//       ]);

//       if (existingDoctor) {
//         Alert.alert("Unavailable", "This slot was just booked. Please select another time.");
//         fetchAvailableSlots();
//         return;
//       }
//       if (existingPatient) {
//         Alert.alert("Already Booked", "You already have a confirmed appointment at this time.");
//         fetchAvailableSlots();
//         return;
//       }

//       const { error: insertError } = await supabase.from("consultations").insert({
//         patient_id: userData.user_id,
//         doctor_id: doctor.id,
//         consultation_type: consultationType,
//         scheduled_date: scheduledDateTime.toISOString(),
//         duration_minutes: duration,
//         symptoms: symptoms.trim(),
//         medical_notes: medicalNotes.trim() || null,
//         status: "pending",
//         is_urgent: false,
//         amount: calculateFee(),
//         payment_status: "pending",
//       });

//       if (insertError) throw insertError;

//       Alert.alert(
//         "Booked! 🎉",
//         `Consultation with Dr. ${doctor.name}\n\n` +
//           `Date: ${scheduledDateTime.toLocaleDateString("en-US", {
//             weekday: "long",
//             year: "numeric",
//             month: "long",
//             day: "numeric",
//           })}\n` +
//           `Time: ${to12h(selectedTime)}\n` +
//           `Fee: PKR ${calculateFee()}\n\n` +
//           `You'll be notified once the doctor confirms.`,
//         [{ text: "OK", onPress: () => { onClose(); onSuccess?.(); } }]
//       );
//     } catch (err: any) {
//       console.error("Booking error:", err);
//       Alert.alert("Error", err.message || "Failed to book consultation. Please try again.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const formatDate = (date: Date) => {
//     const tomorrow = new Date();
//     tomorrow.setDate(tomorrow.getDate() + 1);
//     if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow";
//     return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
//   };

//   const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

//   // ── render ────────────────────────────────────────────────────────────────
//   return (
//     <Modal visible={visible} animationType="slide" transparent>
//       <View style={styles.overlay}>
//         <View style={styles.modal}>
//           {/* Header */}
//           <View style={styles.header}>
//             <View style={{ flex: 1 }}>
//               <Text style={styles.title}>Schedule Appointment</Text>
//               <Text style={styles.subtitle}>Dr. {doctor.name} · {doctor.speciality}</Text>
//             </View>
//             <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
//               <Ionicons name="close" size={24} color={colors.text} />
//             </TouchableOpacity>
//           </View>

//           <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>

//             {/* ── Consultation Type ── */}
//             <Text style={styles.label}>Appointment Type</Text>
//             <View style={styles.typeRow}>
//               {(["video", "chat", "in-person"] as ConsultationType[]).map((type) => {
//                 const icons = { video: "videocam", chat: "chatbubbles", "in-person": "location" } as const;
//                 const labels = { video: "Video Call", chat: "Chat", "in-person": "In-Person" };
//                 const prices = { video: "PKR 600", chat: "PKR 500", "in-person": "PKR 1500" };
//                 const active = consultationType === type;
//                 return (
//                   <TouchableOpacity
//                     key={type}
//                     style={[styles.typeOption, active && styles.typeOptionActive]}
//                     onPress={() => setConsultationType(type)}
//                   >
//                     <Ionicons name={icons[type]} size={24} color={active ? colors.white : colors.primary} />
//                     <Text style={[styles.typeText, active && styles.typeTextActive]}>{labels[type]}</Text>
//                     <Text style={[styles.typePrice, active && styles.typePriceActive]}>{prices[type]}</Text>
//                   </TouchableOpacity>
//                 );
//               })}
//             </View>

//             {/* ── Doctor Availability Summary ── */}
//             {loadingAvailability ? (
//               <View style={styles.availabilityRow}>
//                 <ActivityIndicator size="small" color={colors.primary} />
//                 <Text style={styles.availabilityText}>Loading schedule...</Text>
//               </View>
//             ) : availabilityByDay.size === 0 ? (
//               <View style={styles.noAvailabilityBox}>
//                 <Ionicons name="calendar-outline" size={18} color="#9CA3AF" />
//                 <Text style={styles.noAvailabilityText}>
//                   No availability schedule set for this doctor.
//                 </Text>
//               </View>
//             ) : (
//               <View style={styles.availabilityBox}>
//                 <Text style={styles.availabilityHeading}>Doctor's Working Days</Text>
//                 <View style={styles.dayPills}>
//                   {[0, 1, 2, 3, 4, 5, 6].map((d) => {
//                     const hasSlots = (availabilityByDay.get(d) ?? []).length > 0;
//                     return (
//                       <View
//                         key={d}
//                         style={[styles.dayPill, hasSlots ? styles.dayPillActive : styles.dayPillOff]}
//                       >
//                         <Text style={[styles.dayPillText, hasSlots && styles.dayPillTextActive]}>
//                           {DAY_NAMES[d]}
//                         </Text>
//                       </View>
//                     );
//                   })}
//                 </View>
//                 {/* Show schedule windows */}
//                 {Array.from(availabilityByDay.entries()).map(([dow, schedules]) => (
//                   schedules.map((s) => (
//                     <Text key={s.id} style={styles.scheduleRow}>
//                       <Text style={styles.scheduleDay}>{DAY_NAMES[dow]}</Text>
//                       {"  "}
//                       {to12h(s.start_time.slice(0, 5))} – {to12h(s.end_time.slice(0, 5))}
//                       {"  ·  "}
//                       {s.slot_duration} min slots
//                     </Text>
//                   ))
//                 ))}
//               </View>
//             )}

//             {/* ── Date Selection ── */}
//             <Text style={styles.label}>Select Date</Text>
//             <ScrollView horizontal showsHorizontalScrollIndicator={false}>
//               <View style={styles.dateRow}>
//                 {getNextDays().map((d) => {
//                   const works = doctorWorksOn(d);
//                   const active = selectedDate.toDateString() === d.toDateString();
//                   return (
//                     <TouchableOpacity
//                       key={d.toDateString()}
//                       style={[
//                         styles.dateOption,
//                         active && styles.dateOptionActive,
//                         !works && styles.dateOptionOff,
//                       ]}
//                       onPress={() => {
//                         if (!works) return;
//                         setSelectedDate(d);
//                         setSelectedTime("");
//                       }}
//                       disabled={!works}
//                     >
//                       <Text style={[styles.dateDay, active && styles.dateDayActive, !works && styles.dateOff]}>
//                         {d.toLocaleDateString("en-US", { weekday: "short" })}
//                       </Text>
//                       <Text style={[styles.dateNumber, active && styles.dateNumberActive, !works && styles.dateOff]}>
//                         {d.getDate()}
//                       </Text>
//                       <Text style={[styles.dateMonth, active && styles.dateMonthActive, !works && styles.dateOff]}>
//                         {d.toLocaleDateString("en-US", { month: "short" })}
//                       </Text>
//                       {!works && <Text style={styles.offLabel}>Off</Text>}
//                     </TouchableOpacity>
//                   );
//                 })}
//               </View>
//             </ScrollView>

//             {/* ── Time Slots ── */}
//             <Text style={styles.label}>Select Time</Text>
//             {loadingSlots ? (
//               <View style={styles.loadingSlots}>
//                 <ActivityIndicator size="small" color={colors.primary} />
//                 <Text style={styles.loadingText}>Loading available slots...</Text>
//               </View>
//             ) : availableSlots.length === 0 ? (
//               <View style={styles.noSlots}>
//                 <Ionicons name="time-outline" size={36} color="#D1D5DB" />
//                 <Text style={styles.noSlotsText}>
//                   {doctorWorksOn(selectedDate)
//                     ? "No slots available on this date"
//                     : "Doctor is not available on this day"}
//                 </Text>
//                 {!doctorWorksOn(selectedDate) && (
//                   <Text style={styles.noSlotsSub}>Please select a working day</Text>
//                 )}
//               </View>
//             ) : (
//               <View style={styles.timeGrid}>
//                 {availableSlots.map((slot) => (
//                   <TouchableOpacity
//                     key={slot.time}
//                     style={[
//                       styles.timeOption,
//                       !slot.available && styles.timeOptionDisabled,
//                       selectedTime === slot.time && slot.available && styles.timeOptionActive,
//                     ]}
//                     onPress={() => slot.available && setSelectedTime(slot.time)}
//                     disabled={!slot.available}
//                   >
//                     <Text
//                       style={[
//                         styles.timeText,
//                         !slot.available && styles.timeTextDisabled,
//                         selectedTime === slot.time && slot.available && styles.timeTextActive,
//                       ]}
//                     >
//                       {slot.label}
//                     </Text>
//                     {!slot.available && <Text style={styles.bookedLabel}>Booked</Text>}
//                   </TouchableOpacity>
//                 ))}
//               </View>
//             )}

//             {/* ── Duration ── */}
//             <Text style={styles.label}>Duration</Text>
//             <View style={styles.durationRow}>
//               {[30, 45, 60].map((min) => (
//                 <TouchableOpacity
//                   key={min}
//                   style={[styles.durationOption, duration === min && styles.durationOptionActive]}
//                   onPress={() => setDuration(min)}
//                 >
//                   <Text style={[styles.durationText, duration === min && styles.durationTextActive]}>
//                     {min} mins
//                   </Text>
//                 </TouchableOpacity>
//               ))}
//             </View>

//             {/* ── Symptoms ── */}
//             <Text style={styles.label}>Describe Your Health Concerns *</Text>
//             <TextInput
//               style={styles.textArea}
//               multiline
//               numberOfLines={4}
//               value={symptoms}
//               onChangeText={setSymptoms}
//               placeholder="Please describe your symptoms, health concerns, or reason for consultation..."
//               placeholderTextColor="#9CA3AF"
//             />

//             {/* ── Medical Notes ── */}
//             <Text style={styles.label}>Additional Medical Information (Optional)</Text>
//             <TextInput
//               style={styles.textArea}
//               multiline
//               numberOfLines={3}
//               value={medicalNotes}
//               onChangeText={setMedicalNotes}
//               placeholder="Any allergies, current medications, or relevant medical history..."
//               placeholderTextColor="#9CA3AF"
//             />

//             {/* ── Fee Summary ── */}
//             <View style={styles.feeSummary}>
//               <View style={styles.feeRow}>
//                 <Text style={styles.feeLabel}>Consultation Fee:</Text>
//                 <Text style={styles.feeValue}>PKR {calculateFee()}</Text>
//               </View>
//               {selectedTime ? (
//                 <Text style={styles.feeNote}>
//                   {selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at {to12h(selectedTime)}
//                 </Text>
//               ) : (
//                 <Text style={styles.feeNote}>Payment processed after doctor confirmation</Text>
//               )}
//             </View>

//             {/* ── Book Button ── */}
//             <TouchableOpacity
//               style={[styles.bookBtn, loading && styles.bookBtnDisabled]}
//               onPress={handleBookConsultation}
//               disabled={loading}
//             >
//               {loading ? (
//                 <ActivityIndicator color={colors.white} />
//               ) : (
//                 <>
//                   <Ionicons name="checkmark-circle" size={20} color={colors.white} />
//                   <Text style={styles.bookText}>Confirm Appointment</Text>
//                 </>
//               )}
//             </TouchableOpacity>

//             <View style={{ height: 20 }} />
//           </ScrollView>
//         </View>
//       </View>
//     </Modal>
//   );
// };

// // ── styles ────────────────────────────────────────────────────────────────

// const styles = StyleSheet.create({
//   overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
//   modal: {
//     backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
//     maxHeight: "92%", paddingTop: 20, marginBottom: 40,
//   },
//   scrollView: { paddingHorizontal: 20 },
//   header: {
//     flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
//     paddingHorizontal: 20, marginBottom: 4,
//   },
//   title: { fontSize: 22, fontFamily: fonts.poppinsBold, color: colors.text },
//   subtitle: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginTop: 2 },
//   closeBtn: { padding: 4 },
//   label: { marginTop: 20, marginBottom: 12, fontSize: 15, fontFamily: fonts.poppinsSemiBold, color: colors.text },

//   // Consultation type
//   typeRow: { flexDirection: "row", gap: 10 },
//   typeOption: { flex: 1, padding: 14, borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 12, alignItems: "center", gap: 6 },
//   typeOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
//   typeText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: colors.text },
//   typeTextActive: { color: colors.white },
//   typePrice: { fontSize: 10, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
//   typePriceActive: { color: colors.white },

//   // Availability summary
//   availabilityRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, marginBottom: 4 },
//   availabilityText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
//   noAvailabilityBox: {
//     flexDirection: "row", alignItems: "center", gap: 8,
//     backgroundColor: "#F9FAFB", borderRadius: 10, padding: 12, marginTop: 14,
//     borderWidth: 1, borderColor: "#E5E7EB",
//   },
//   noAvailabilityText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#9CA3AF", flex: 1 },
//   availabilityBox: {
//     backgroundColor: "#F0F9FF", borderRadius: 12, padding: 14, marginTop: 14,
//     borderWidth: 1, borderColor: "#BFDBFE",
//   },
//   availabilityHeading: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text, marginBottom: 10 },
//   dayPills: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginBottom: 10 },
//   dayPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#F3F4F6" },
//   dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
//   dayPillOff: { backgroundColor: "#F9FAFB", borderColor: "#E5E7EB" },
//   dayPillText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
//   dayPillTextActive: { color: "#FFFFFF" },
//   scheduleRow: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#374151", marginBottom: 4 },
//   scheduleDay: { fontFamily: fonts.poppinsSemiBold, color: colors.primary },

//   // Date picker
//   dateRow: { flexDirection: "row", gap: 10 },
//   dateOption: {
//     padding: 12, minWidth: 64, borderWidth: 2, borderColor: "#E5E7EB",
//     borderRadius: 12, alignItems: "center",
//   },
//   dateOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
//   dateOptionOff: { backgroundColor: "#F9FAFB", borderColor: "#F3F4F6", opacity: 0.6 },
//   dateDay: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
//   dateDayActive: { color: colors.white },
//   dateNumber: { fontSize: 20, fontFamily: fonts.poppinsBold, color: colors.text, marginVertical: 4 },
//   dateNumberActive: { color: colors.white },
//   dateMonth: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
//   dateMonthActive: { color: colors.white },
//   dateOff: { color: "#9CA3AF" },
//   offLabel: { fontSize: 9, fontFamily: fonts.poppinsBold, color: "#EF4444", marginTop: 2 },

//   // Time slots
//   timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
//   timeOption: {
//     paddingVertical: 12, paddingHorizontal: 14, borderWidth: 2,
//     borderColor: "#E5E7EB", borderRadius: 10, minWidth: "30%", alignItems: "center",
//   },
//   timeOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
//   timeOptionDisabled: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
//   timeText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text },
//   timeTextActive: { color: colors.white },
//   timeTextDisabled: { color: "#9CA3AF" },
//   bookedLabel: { fontSize: 9, fontFamily: fonts.poppinsMedium, color: "#EF4444", marginTop: 2 },
//   loadingSlots: { flexDirection: "row", alignItems: "center", justifyContent: "center", padding: 20, gap: 10 },
//   loadingText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
//   noSlots: { alignItems: "center", paddingVertical: 24 },
//   noSlotsText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF", marginTop: 10 },
//   noSlotsSub: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", marginTop: 4 },

//   // Duration
//   durationRow: { flexDirection: "row", gap: 10 },
//   durationOption: { flex: 1, paddingVertical: 12, borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 10, alignItems: "center" },
//   durationOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
//   durationText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.text },
//   durationTextActive: { color: colors.white },

//   // Text areas
//   textArea: {
//     borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 12, padding: 14,
//     fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text,
//     textAlignVertical: "top", backgroundColor: "#F9FAFB",
//   },

//   // Fee
//   feeSummary: {
//     backgroundColor: "#F0F9FF", padding: 16, borderRadius: 12, marginTop: 20,
//     borderWidth: 1, borderColor: "#BFDBFE",
//   },
//   feeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
//   feeLabel: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.text },
//   feeValue: { fontSize: 18, fontFamily: fonts.poppinsBold, color: colors.primary },
//   feeNote: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginTop: 6 },

//   // Book button
//   bookBtn: {
//     backgroundColor: colors.primary, padding: 16, borderRadius: 12, marginTop: 20,
//     flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
//   },
//   bookBtnDisabled: { opacity: 0.6 },
//   bookText: { color: colors.white, fontSize: 16, fontFamily: fonts.poppinsBold },
// });

// export default BookConsultationModal;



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

interface BookConsultationModalProps {
  visible: boolean;
  onClose: () => void;
  doctor: {
    id: string;
    name: string;
    speciality: string;
    city: string;
  };
  onSuccess?: () => void;
}

type ConsultationType = "video" | "chat" | "in-person";

interface TimeSlot {
  time: string;   // "HH:MM" 24h
  label: string;  // "9:00 AM" for display
}

interface DoctorAvailability {
  id: string;
  day_of_week: number;
  start_time: string;   // "09:00:00"
  end_time: string;     // "17:00:00"
  slot_duration: number;
  is_active: boolean;
}

// ── helpers ────────────────────────────────────────────────────────────────

const parseTime = (t: string): { hours: number; minutes: number } => {
  const [h, m] = t.split(":").map(Number);
  return { hours: h ?? 0, minutes: m ?? 0 };
};

const to12h = (time24: string): string => {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${mStr} ${period}`;
};

const generateSlotTimes = (
  startTime: string,
  endTime: string,
  slotDuration: number
): string[] => {
  const { hours: sh, minutes: sm } = parseTime(startTime);
  const { hours: eh, minutes: em } = parseTime(endTime);
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const dur = Number(slotDuration);
  if (!dur || dur <= 0) return [];
  const slots: string[] = [];
  for (let t = startTotal; t + dur <= endTotal; t += dur) {
    const hh = Math.floor(t / 60).toString().padStart(2, "0");
    const mm = (t % 60).toString().padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }
  return slots;
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ── component ──────────────────────────────────────────────────────────────

const BookConsultationModal: React.FC<BookConsultationModalProps> = ({
  visible,
  onClose,
  doctor,
  onSuccess,
}) => {
  const [consultationType, setConsultationType] = useState<ConsultationType>("video");
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [symptoms, setSymptoms] = useState("");
  const [medicalNotes, setMedicalNotes] = useState("");
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(false);

  const [availabilityByDay, setAvailabilityByDay] = useState<Map<number, DoctorAvailability[]>>(new Map());
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // ── reset on open ────────────────────────────────────────────────────────
  useEffect(() => {
    if (visible) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      setSelectedDate(tomorrow);
      setSelectedTime("");
      setSymptoms("");
      setMedicalNotes("");
      setConsultationType("video");
      setDuration(30);
      fetchDoctorAvailability();
    }
  }, [visible]);

  useEffect(() => {
    if (visible && availabilityByDay.size > 0) {
      fetchAvailableSlots();
    }
  }, [selectedDate, availabilityByDay]);

  const fetchDoctorAvailability = async () => {
    try {
      setLoadingAvailability(true);
      const { data, error } = await supabase
        .from("doctor_availability")
        .select("id, day_of_week, start_time, end_time, slot_duration, is_active")
        .eq("doctor_id", doctor.id)
        .eq("is_active", true)
        .order("day_of_week", { ascending: true });

      if (error) throw error;

      const map = new Map<number, DoctorAvailability[]>();
      (data || []).forEach((row: any) => {
        const normalized: DoctorAvailability = {
          ...row,
          day_of_week: Number(row.day_of_week),
          slot_duration: Number(row.slot_duration),
        };
        const existing = map.get(normalized.day_of_week) ?? [];
        existing.push(normalized);
        map.set(normalized.day_of_week, existing);
      });
      setAvailabilityByDay(map);
    } catch (err) {
      console.error("fetchDoctorAvailability error:", err);
    } finally {
      setLoadingAvailability(false);
    }
  };

  const fetchAvailableSlots = async () => {
    try {
      setLoadingSlots(true);
      setSelectedTime("");

      const dow = selectedDate.getDay();
      const schedules = availabilityByDay.get(dow);

      if (!schedules || schedules.length === 0) {
        setAvailableSlots([]);
        return;
      }

      // Generate all possible slot times from the doctor's schedule windows
      const allSlotTimes = new Set<string>();
      schedules.forEach((s) => {
        generateSlotTimes(s.start_time, s.end_time, s.slot_duration).forEach((t) =>
          allSlotTimes.add(t)
        );
      });

      if (allSlotTimes.size === 0) {
        setAvailableSlots([]);
        return;
      }

      // FIX 2: timezone-correct range — local midnight → UTC ISO string
      const dayStart = new Date(selectedDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(selectedDate);
      dayEnd.setHours(23, 59, 59, 999);

      
      const [doctorBookings, patientBookings] = await Promise.all([
        supabase
          .from("consultations")
          .select("scheduled_date, duration_minutes")
          .eq("doctor_id", doctor.id)
          .gte("scheduled_date", dayStart.toISOString())
          .lt("scheduled_date", dayEnd.toISOString())
         .eq("status", "confirmed")
.eq("payment_status", "paid"),

        (async () => {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session?.user?.email) return { data: null };
          const { data: u } = await supabase
            .from("users")
            .select("user_id")
            .eq("email", session.user.email)
            .single();
          if (!u) return { data: null };
          return supabase
            .from("consultations")
            .select("scheduled_date")
            .eq("patient_id", u.user_id)
            .gte("scheduled_date", dayStart.toISOString())
            .lt("scheduled_date", dayEnd.toISOString())
            .eq("status", "confirmed")
.eq("payment_status", "paid");
        })(),
      ]);

      
      const bookedTimes = new Set<string>();
const addBooked = (rows: any[] | null) => {
  (rows || []).forEach((b) => {
    const start = new Date(b.scheduled_date);

    const duration = b.duration_minutes || 30;

    const end = new Date(start);
    end.setMinutes(end.getMinutes() + duration);


    const current = new Date(start);

    while (current < end) {
      const time = current.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });

      bookedTimes.add(time);

      
      current.setMinutes(current.getMinutes() + 30);
    }
  });
};
      addBooked(doctorBookings.data);
      addBooked((patientBookings as any).data);

      const slots: TimeSlot[] = Array.from(allSlotTimes)
        .sort()
        .filter((t) => !bookedTimes.has(t))
        .map((t) => ({ time: t, label: to12h(t) }));

      setAvailableSlots(slots);
    } catch (err) {
      console.error("fetchAvailableSlots error:", err);
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const getNextDays = () =>
    Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i + 1);
      d.setHours(0, 0, 0, 0);
      return d;
    });

  const doctorWorksOn = (date: Date) =>
    (availabilityByDay.get(date.getDay()) ?? []).length > 0;

  const calculateFee = () => {
    const rates: Record<ConsultationType, number> = { video: 600, chat: 500, "in-person": 1500 };
    return rates[consultationType] ?? 0;
  };

  const handleBookConsultation = async () => {
    if (!selectedTime) { Alert.alert("Required", "Please select a time slot"); return; }
    if (!symptoms.trim()) { Alert.alert("Required", "Please describe your health concerns"); return; }
    if (symptoms.trim().length < 10) {
      Alert.alert("Required", "Please provide more details (at least 10 characters)");
      return;
    }

    try {
      setLoading(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) { Alert.alert("Error", "You must be logged in"); return; }

      const { data: userData, error: userError } = await supabase
        .from("users").select("user_id").eq("email", session.user.email).single();
      if (userError || !userData) { Alert.alert("Error", "User not found. Please complete your profile."); return; }

      const [hours, minutes] = selectedTime.split(":").map(Number);
      const scheduledDateTime = new Date(selectedDate);
      scheduledDateTime.setHours(hours, minutes, 0, 0);

      // Race-condition guards — block confirmed OR pending
      const [{ data: existingDoctor }, { data: existingPatient }] = await Promise.all([
        supabase
          .from("consultations").select("consultation_id")
          .eq("doctor_id", doctor.id)
          .eq("scheduled_date", scheduledDateTime.toISOString())
    .eq("status", "confirmed")
.eq("payment_status", "paid")
          .maybeSingle(),
        supabase
          .from("consultations").select("consultation_id")
          .eq("patient_id", userData.user_id)
          .eq("scheduled_date", scheduledDateTime.toISOString())
          .eq("status", "confirmed")
          .eq("payment_status", "paid")
          .maybeSingle(),
      ]);

      if (existingDoctor) {
        Alert.alert("Unavailable", "This slot was just booked. Please select another time.");
        fetchAvailableSlots();
        return;
      }
      if (existingPatient) {
        Alert.alert("Already Booked", "You already have an appointment at this time.");
        fetchAvailableSlots();
        return;
      }

      const { error: insertError } = await supabase.from("consultations").insert({
        patient_id: userData.user_id,
        doctor_id: doctor.id,
        consultation_type: consultationType,
        scheduled_date: scheduledDateTime.toISOString(),
        duration_minutes: duration,
        symptoms: symptoms.trim(),
        medical_notes: medicalNotes.trim() || null,
        status: "pending",
        is_urgent: false,
        amount: calculateFee(),
        payment_status: "pending",
      });

      if (insertError) throw insertError;

      Alert.alert(
        "Booked! 🎉",
        `Consultation with Dr. ${doctor.name}\n\n` +
          `Date: ${scheduledDateTime.toLocaleDateString("en-US", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
          })}\nTime: ${to12h(selectedTime)}\nFee: PKR ${calculateFee()}\n\n` +
          `You'll be notified once the doctor confirms.`,
        [{ text: "OK", onPress: () => { onClose(); onSuccess?.(); } }]
      );
    } catch (err: any) {
      console.error("Booking error:", err);
      Alert.alert("Error", err.message || "Failed to book. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Schedule Appointment</Text>
              <Text style={styles.subtitle}>Dr. {doctor.name} · {doctor.speciality}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>

            {/* Consultation Type */}
            <Text style={styles.label}>Appointment Type</Text>
            <View style={styles.typeRow}>
              {(["video", "chat", "in-person"] as ConsultationType[]).map((type) => {
                const icons = { video: "videocam", chat: "chatbubbles", "in-person": "location" } as const;
                const labels = { video: "Video Call", chat: "Chat", "in-person": "In-Person" };
                const prices = { video: "PKR 600", chat: "PKR 500", "in-person": "PKR 1500" };
                const active = consultationType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.typeOption, active && styles.typeOptionActive]}
                    onPress={() => setConsultationType(type)}
                  >
                    <Ionicons name={icons[type]} size={24} color={active ? colors.white : colors.primary} />
                    <Text style={[styles.typeText, active && styles.typeTextActive]}>{labels[type]}</Text>
                    <Text style={[styles.typePrice, active && styles.typePriceActive]}>{prices[type]}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Doctor Availability Summary */}
            {loadingAvailability ? (
              <View style={styles.availabilityRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.availabilityText}>Loading schedule...</Text>
              </View>
            ) : availabilityByDay.size === 0 ? (
              <View style={styles.noAvailabilityBox}>
                <Ionicons name="calendar-outline" size={18} color="#9CA3AF" />
                <Text style={styles.noAvailabilityText}>No availability schedule set for this doctor.</Text>
              </View>
            ) : (
              <View style={styles.availabilityBox}>
                <Text style={styles.availabilityHeading}>Doctor's Working Days</Text>
                <View style={styles.dayPills}>
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                    const hasSlots = (availabilityByDay.get(d) ?? []).length > 0;
                    return (
                      <View key={d} style={[styles.dayPill, hasSlots ? styles.dayPillActive : styles.dayPillOff]}>
                        <Text style={[styles.dayPillText, hasSlots && styles.dayPillTextActive]}>{DAY_NAMES[d]}</Text>
                      </View>
                    );
                  })}
                </View>
                {Array.from(availabilityByDay.entries()).map(([dow, schedules]) =>
                  schedules.map((s) => (
                    <Text key={s.id} style={styles.scheduleRow}>
                      <Text style={styles.scheduleDay}>{DAY_NAMES[dow]}</Text>
                      {"  "}{to12h(s.start_time.slice(0, 5))} – {to12h(s.end_time.slice(0, 5))}
                      {"  ·  "}{s.slot_duration} min slots
                    </Text>
                  ))
                )}
              </View>
            )}

            {/* Date Selection */}
            <Text style={styles.label}>Select Date</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.dateRow}>
                {getNextDays().map((d) => {
                  const works = doctorWorksOn(d);
                  const active = selectedDate.toDateString() === d.toDateString();
                  return (
                    <TouchableOpacity
                      key={d.toDateString()}
                      style={[styles.dateOption, active && styles.dateOptionActive, !works && styles.dateOptionOff]}
                      onPress={() => { if (!works) return; setSelectedDate(d); setSelectedTime(""); }}
                      disabled={!works}
                    >
                      <Text style={[styles.dateDay, active && styles.dateDayActive, !works && styles.dateOff]}>
                        {d.toLocaleDateString("en-US", { weekday: "short" })}
                      </Text>
                      <Text style={[styles.dateNumber, active && styles.dateNumberActive, !works && styles.dateOff]}>
                        {d.getDate()}
                      </Text>
                      <Text style={[styles.dateMonth, active && styles.dateMonthActive, !works && styles.dateOff]}>
                        {d.toLocaleDateString("en-US", { month: "short" })}
                      </Text>
                      {!works && <Text style={styles.offLabel}>Off</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {/* Time Slots */}
            <View style={styles.slotHeader}>
              <Text style={styles.label}>Available Time Slots</Text>
              {!loadingSlots && availableSlots.length > 0 && (
                <View style={styles.slotCountBadge}>
                  <Text style={styles.slotCountText}>{availableSlots.length} open</Text>
                </View>
              )}
            </View>

            {loadingSlots ? (
              <View style={styles.loadingSlots}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingText}>Loading available slots...</Text>
              </View>
            ) : availableSlots.length === 0 ? (
              <View style={styles.noSlots}>
                <Ionicons name="time-outline" size={36} color="#D1D5DB" />
                <Text style={styles.noSlotsText}>
                  {doctorWorksOn(selectedDate) ? "No slots available on this date" : "Doctor is not available on this day"}
                </Text>
                <Text style={styles.noSlotsSub}>
                  {doctorWorksOn(selectedDate) ? "All slots are fully booked" : "Please select a working day above"}
                </Text>
              </View>
            ) : (
              <View style={styles.timeGrid}>
                {availableSlots.map((slot) => {
                  const isSelected = selectedTime === slot.time;
                  return (
                    <TouchableOpacity
                      key={slot.time}
                      style={[styles.timeOption, isSelected && styles.timeOptionActive]}
                      onPress={() => setSelectedTime(slot.time)}
                    >
                      <Ionicons name="time-outline" size={12} color={isSelected ? colors.white : "#9CA3AF"} style={{ marginBottom: 2 }} />
                      <Text style={[styles.timeText, isSelected && styles.timeTextActive]}>{slot.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Duration */}
            <Text style={styles.label}>Duration</Text>
            <View style={styles.durationRow}>
              {[30, 45, 60].map((min) => (
                <TouchableOpacity
                  key={min}
                  style={[styles.durationOption, duration === min && styles.durationOptionActive]}
                  onPress={() => setDuration(min)}
                >
                  <Text style={[styles.durationText, duration === min && styles.durationTextActive]}>{min} mins</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Symptoms */}
            <Text style={styles.label}>Describe Your Health Concerns *</Text>
            <TextInput
              style={styles.textArea}
              multiline numberOfLines={4}
              value={symptoms} onChangeText={setSymptoms}
              placeholder="Please describe your symptoms, health concerns, or reason for consultation..."
              placeholderTextColor="#9CA3AF"
            />

            {/* Medical Notes */}
            <Text style={styles.label}>Additional Medical Information (Optional)</Text>
            <TextInput
              style={styles.textArea}
              multiline numberOfLines={3}
              value={medicalNotes} onChangeText={setMedicalNotes}
              placeholder="Any allergies, current medications, or relevant medical history..."
              placeholderTextColor="#9CA3AF"
            />

            {/* Fee */}
            <View style={styles.feeSummary}>
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Consultation Fee:</Text>
                <Text style={styles.feeValue}>PKR {calculateFee()}</Text>
              </View>
              <Text style={styles.feeNote}>
                {selectedTime
                  ? `${selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${to12h(selectedTime)}`
                  : "Payment processed after doctor confirmation"}
              </Text>
            </View>

            {/* Book Button */}
            <TouchableOpacity
              style={[styles.bookBtn, loading && styles.bookBtnDisabled]}
              onPress={handleBookConsultation}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                  <Text style={styles.bookText}>Confirm Appointment</Text>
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
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modal: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%", paddingTop: 20, marginBottom: 40 },
  scrollView: { paddingHorizontal: 20 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 20, marginBottom: 4 },
  title: { fontSize: 22, fontFamily: fonts.poppinsBold, color: colors.text },
  subtitle: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginTop: 2 },
  closeBtn: { padding: 4 },
  label: { marginTop: 20, marginBottom: 12, fontSize: 15, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  slotHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 20, marginBottom: 12 },
  slotCountBadge: { backgroundColor: "#DCFCE7", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  slotCountText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#16A34A" },
  typeRow: { flexDirection: "row", gap: 10 },
  typeOption: { flex: 1, padding: 14, borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 12, alignItems: "center", gap: 6 },
  typeOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  typeTextActive: { color: colors.white },
  typePrice: { fontSize: 10, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  typePriceActive: { color: colors.white },
  availabilityRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14, marginBottom: 4 },
  availabilityText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  noAvailabilityBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F9FAFB", borderRadius: 10, padding: 12, marginTop: 14, borderWidth: 1, borderColor: "#E5E7EB" },
  noAvailabilityText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#9CA3AF", flex: 1 },
  availabilityBox: { backgroundColor: "#F0F9FF", borderRadius: 12, padding: 14, marginTop: 14, borderWidth: 1, borderColor: "#BFDBFE" },
  availabilityHeading: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text, marginBottom: 10 },
  dayPills: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginBottom: 10 },
  dayPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: "#E5E7EB", backgroundColor: "#F3F4F6" },
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayPillOff: { backgroundColor: "#F9FAFB", borderColor: "#E5E7EB" },
  dayPillText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF" },
  dayPillTextActive: { color: "#FFFFFF" },
  scheduleRow: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#374151", marginBottom: 4 },
  scheduleDay: { fontFamily: fonts.poppinsSemiBold, color: colors.primary },
  dateRow: { flexDirection: "row", gap: 10 },
  dateOption: { padding: 12, minWidth: 64, borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 12, alignItems: "center" },
  dateOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dateOptionOff: { backgroundColor: "#F9FAFB", borderColor: "#F3F4F6", opacity: 0.6 },
  dateDay: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  dateDayActive: { color: colors.white },
  dateNumber: { fontSize: 20, fontFamily: fonts.poppinsBold, color: colors.text, marginVertical: 4 },
  dateNumberActive: { color: colors.white },
  dateMonth: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  dateMonthActive: { color: colors.white },
  dateOff: { color: "#9CA3AF" },
  offLabel: { fontSize: 9, fontFamily: fonts.poppinsBold, color: "#EF4444", marginTop: 2 },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  timeOption: { paddingVertical: 12, paddingHorizontal: 14, borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 10, minWidth: "30%", alignItems: "center", backgroundColor: "#FAFAFA" },
  timeOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  timeText: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  timeTextActive: { color: colors.white },
  loadingSlots: { flexDirection: "row", alignItems: "center", justifyContent: "center", padding: 20, gap: 10 },
  loadingText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6B7280" },
  noSlots: { alignItems: "center", paddingVertical: 24 },
  noSlotsText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#9CA3AF", marginTop: 10 },
  noSlotsSub: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: "#D1D5DB", marginTop: 4 },
  durationRow: { flexDirection: "row", gap: 10 },
  durationOption: { flex: 1, paddingVertical: 12, borderWidth: 2, borderColor: "#E5E7EB", borderRadius: 10, alignItems: "center" },
  durationOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  durationText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  durationTextActive: { color: colors.white },
  textArea: { borderWidth: 1.5, borderColor: "#E5E7EB", borderRadius: 12, padding: 14, fontSize: 14, fontFamily: fonts.poppinsMedium, color: colors.text, textAlignVertical: "top", backgroundColor: "#F9FAFB" },
  feeSummary: { backgroundColor: "#F0F9FF", padding: 16, borderRadius: 12, marginTop: 20, borderWidth: 1, borderColor: "#BFDBFE" },
  feeRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  feeLabel: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: colors.text },
  feeValue: { fontSize: 18, fontFamily: fonts.poppinsBold, color: colors.primary },
  feeNote: { fontSize: 11, fontFamily: fonts.poppinsMedium, color: "#6B7280", marginTop: 6 },
  bookBtn: { backgroundColor: colors.primary, padding: 16, borderRadius: 12, marginTop: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  bookBtnDisabled: { opacity: 0.6 },
  bookText: { color: colors.white, fontSize: 16, fontFamily: fonts.poppinsBold },
});

export default BookConsultationModal;