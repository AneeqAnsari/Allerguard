import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Platform,
  Modal,
  Alert,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import CustomButton from "@/components/CustomButton";
import { useRouter } from "expo-router";
import { fonts } from "@/constants/colors";
import { supabase } from "@/supabase";
import { useAllergens } from '@/context/AllergenContext'
import { invalidateResolvedCache } from '../../lib/allergenCache'
import Header from "@/components/Header";
import AllergenModal from "@/components/AllergenModal";

const DISEASES = [
  { id: 'heart', label: 'Heart Disease' },
  { id: 'hypertension', label: 'High Blood Pressure' },
  { id: 'cholesterol', label: 'High Cholesterol' },
  { id: 'asthma', label: 'Asthma' },
  { id: 'diabetes', label: 'Diabetes' },
];

const ProfileSetting = () => {
  const router = useRouter();

  const [userProfile, setUserProfile] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [medicalHistoryModalVisible, setMedicalHistoryModalVisible] = useState(false);

  const [name, setname] = useState("");
  const [email, setemail] = useState("");
  const [loading, setLoading] = useState(false);

  
  const [medicalHistoryData, setMedicalHistoryData] = useState<any>(null);
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState('');
  const [selectedDiseases, setSelectedDiseases] = useState<string[]>([]);
  const [otherDisease, setOtherDisease] = useState('');
  const [diseaseMedicines, setDiseaseMedicines] = useState<{ [key: string]: string }>({});
  const [savingMedicalHistory, setSavingMedicalHistory] = useState(false);

 
  const { userAllergies, loadingAllergies, removeUserAllergyById, refreshUserAllergies } = useAllergens();

 
  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("users")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error) throw error;

      setname(data.name ?? "");
      setemail(data.email ?? "");
      setUserProfile(data);
    } catch (err) {
      console.error(err);
      Alert.alert("Error fetching profile");
    } finally {
      setLoading(false);
    }
  };

  
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const userId = data.user?.id;
      if (!userId) return;

      const channel = supabase
        .channel("profile_user_allergies_realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_allergies" },
          (_payload) => {
          
            refreshUserAllergies?.();
           
            invalidateResolvedCache();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    });
  }, [refreshUserAllergies]);


  const removeAllergy = async (user_allergy_id: number) => {
    Alert.alert(
      "Remove Allergy",
      "Are you sure you want to remove this allergy?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              setLoading(true);
              const { error } = await supabase
                .from("user_allergies")
                .delete()
                .eq("user_allergy_id", user_allergy_id);

              if (error) throw error;

             
              removeUserAllergyById(user_allergy_id);
              invalidateResolvedCache();
              Alert.alert("Success", "Allergy removed successfully");
            } catch (error) {
              console.error(error);
              Alert.alert("Error", "Failed to remove allergy");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };


  const fetchMedicalHistory = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('users')
        .select('medical_history')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;

      const history = data?.medical_history || null;
      setMedicalHistoryData(history);

      if (history) {
        setAge(history.age?.toString() || '');
        setWeight(history.weight?.toString() || '');
        setGender(history.gender || '');
        setSelectedDiseases(history.diseases || []);
        setDiseaseMedicines(history.disease_medicines || {});
        setOtherDisease('');
      } else {
        setAge('');
        setWeight('');
        setGender('');
        setSelectedDiseases([]);
        setDiseaseMedicines({});
        setOtherDisease('');
      }
    } catch (err) {
      console.error('Error fetching medical history:', err);
      Alert.alert('Error', 'Failed to load medical history');
    }
  };

 
  const saveMedicalHistory = async () => {
    if (!validateMedicalHistoryForm()) return;

    setSavingMedicalHistory(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const medicalData = {
        age: parseInt(age, 10),
        weight: parseFloat(weight),
        gender,
        diseases: selectedDiseases,
        disease_medicines: diseaseMedicines,
        saved_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('users')
        .update({ medical_history: medicalData })
        .eq('user_id', user.id);

      if (error) throw error;

      Alert.alert('Success', 'Medical history updated successfully');
      setMedicalHistoryModalVisible(false);
    } catch (err) {
      console.error('Error saving medical history:', err);
      Alert.alert('Error', 'Failed to save medical history');
    } finally {
      setSavingMedicalHistory(false);
    }
  };


  const validateMedicalHistoryForm = (): boolean => {
    if (!age.trim()) { Alert.alert('Required', 'Please enter your age'); return false; }
    if (!weight.trim()) { Alert.alert('Required', 'Please enter your weight'); return false; }
    if (!gender.trim()) { Alert.alert('Required', 'Please select your gender'); return false; }
    const ageNum = parseInt(age, 10);
    if (isNaN(ageNum) || ageNum < 1 || ageNum > 150) {
      Alert.alert('Invalid', 'Please enter a valid age (1-150)'); return false;
    }
    const weightNum = parseFloat(weight);
    if (isNaN(weightNum) || weightNum < 20 || weightNum > 500) {
      Alert.alert('Invalid', 'Please enter a valid weight (20-500 kg)'); return false;
    }
    for (const disease of selectedDiseases) {
      if (!diseaseMedicines[disease]?.trim()) {
        const diseaseLabel = DISEASES.find(d => d.id === disease)?.label || disease;
        Alert.alert('Required', `Please enter medicine(s) for ${diseaseLabel}`);
        return false;
      }
    }
    return true;
  };

  const toggleDisease = (diseaseId: string) => {
    setSelectedDiseases(prev =>
      prev.includes(diseaseId) ? prev.filter(id => id !== diseaseId) : [...prev, diseaseId]
    );
  };

 
  const updateDiseaseMedicine = (diseaseId: string, medicine: string) => {
    setDiseaseMedicines(prev => ({ ...prev, [diseaseId]: medicine }));
  };

 
  const openMedicalHistoryModal = async () => {
    await fetchMedicalHistory();
    setMedicalHistoryModalVisible(true);
  };

  useEffect(() => {
    fetchUserProfile();
  }, []);

  if (!userProfile) return null;

  return (
    <SafeAreaView style={styles.safeArea}>
         <View><Header /></View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >

        {/* USER HEADER */}
        <View style={styles.profileHeader}>
          <Image
            source={{
              uri: userProfile.avatar_url || "https://cdn-icons-png.flaticon.com/512/149/149071.png",
            }}
            style={styles.avatar}
          />
          <Text style={styles.userName}>{name}</Text>
          <Text style={styles.userEmail}>{email}</Text>
        </View>

        {/* ALLERGIES CARD — shows real-time count from context */}
        <TouchableOpacity onPress={() => setModalVisible(true)}>
          <View style={styles.allergyCard}>
            <Text style={styles.cardTitle}>Your Allergies</Text>
            <Text style={styles.cardText}>
              {loadingAllergies
                ? "Loading..."
                : userAllergies.length === 0
                  ? "No allergies saved yet"
                  : `${userAllergies.length} allerg${userAllergies.length === 1 ? 'y' : 'ies'} saved — tap to view`}
            </Text>
          </View>
        </TouchableOpacity>

        {/* ACCOUNT INFO */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account Information</Text>

          <TouchableOpacity style={styles.row} onPress={() => router.push("/profileSetup")}>
            <View style={styles.rowLeft}>
              <Ionicons name="person-outline" size={22} style={styles.icon} />
              <Text style={styles.rowText}>Edit Profile</Text>
            </View>
            <Ionicons name="chevron-forward-outline" size={18} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.row} onPress={openMedicalHistoryModal}>
            <View style={styles.rowLeft}>
              <Ionicons name="medkit" size={22} style={styles.icon} />
              <Text style={styles.rowText}>Medical History</Text>
            </View>
            <Ionicons name="chevron-forward-outline" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* BOTTOM BUTTONS */}
      <View style={styles.bottomBar}>
        <View style={styles.buttonRow}>
          <CustomButton title="Advanced" variant="green" onPress={() => router.push("/profilePreference")} style={styles.buttonHalf} />
          <CustomButton title="Logout" variant="red" onPress={() => router.push("/sign-in")} style={styles.buttonHalf} />
        </View>
      </View>

      {/* ALLERGIES MODAL — reads directly from context, updates in real-time */}
<AllergenModal
  visible={modalVisible}
  allergens={userAllergies}
  onClose={() => setModalVisible(false)}
  removeAllergy={removeAllergy}
  loading={loading}
  loadingAllergies={loadingAllergies}
/>
      {/* MEDICAL HISTORY MODAL */}
      <Modal visible={medicalHistoryModalVisible} transparent animationType="slide">
        <SafeAreaView style={styles.medicalHistoryModal}>
          <View style={styles.medicalHistoryHeader}>
            <TouchableOpacity onPress={() => setMedicalHistoryModalVisible(false)}>
              <Ionicons name="arrow-back" size={24} color="#111827" />
            </TouchableOpacity>
            <Text style={styles.medicalHistoryTitle}>Medical History</Text>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={styles.medicalHistoryContent} showsVerticalScrollIndicator={false}>
            {/* Age */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Age</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="calendar" size={20} color="#047857" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your age"
                  keyboardType="number-pad"
                  value={age}
                  onChangeText={setAge}
                />
              </View>
            </View>

            {/* Weight */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Weight (kg)</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="scale" size={20} color="#047857" style={styles.icon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your weight"
                  keyboardType="decimal-pad"
                  value={weight}
                  onChangeText={setWeight}
                />
              </View>
            </View>

            {/* Gender */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.genderContainer}>
                {['Male', 'Female', 'Other'].map((genderOption) => (
                  <TouchableOpacity
                    key={genderOption}
                    style={[styles.genderButton, gender === genderOption && styles.genderButtonActive]}
                    onPress={() => setGender(genderOption)}
                  >
                    <Text style={[styles.genderButtonText, gender === genderOption && styles.genderButtonTextActive]}>
                      {genderOption}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Medical Conditions */}
            <View style={styles.diseasesSection}>
              <Text style={styles.label}>Medical Conditions</Text>
              {DISEASES.map((disease) => (
                <TouchableOpacity
                  key={disease.id}
                  style={styles.diseaseCheckbox}
                  onPress={() => toggleDisease(disease.id)}
                >
                  <View style={[styles.checkbox, selectedDiseases.includes(disease.id) && styles.checkboxChecked]}>
                    {selectedDiseases.includes(disease.id) && (
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    )}
                  </View>
                  <Text style={styles.diseaseLabel}>{disease.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Medicines for Selected Diseases */}
            {selectedDiseases.length > 0 && (
              <View style={styles.medicinesSection}>
                <Text style={styles.label}>Current Medications</Text>
                {selectedDiseases.map((diseaseId) => {
                  const disease = DISEASES.find(d => d.id === diseaseId);
                  return (
                    <View key={diseaseId} style={styles.inputGroup}>
                      <Text style={styles.smallLabel}>{disease?.label}</Text>
                      <View style={styles.inputContainer}>
                        <Ionicons name="medkit" size={20} color="#047857" style={styles.icon} />
                        <TextInput
                          style={styles.input}
                          placeholder="E.g., Aspirin, Metformin..."
                          value={diseaseMedicines[diseaseId] || ''}
                          onChangeText={(text) => updateDiseaseMedicine(diseaseId, text)}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Save & Cancel Buttons */}
          <View style={styles.medicalHistoryFooter}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setMedicalHistoryModalVisible(false)}
              disabled={savingMedicalHistory}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, savingMedicalHistory && styles.saveButtonDisabled]}
              onPress={saveMedicalHistory}
              disabled={savingMedicalHistory}
            >
              {savingMedicalHistory ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

export default ProfileSetting;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#fff" },
  scrollContainer: { paddingHorizontal: 20, paddingBottom: 140 },
  header: { fontSize: 26, fontFamily: fonts.poppinsSemiBold, textAlign: "center", color: "#111827", marginVertical: 20 },
  profileHeader: { alignItems: "center", marginBottom: 20 },
  avatar: { width: 110, height: 110, borderRadius: 55, marginBottom: 10, borderColor: "#047857", borderWidth: 3 },
  userName: { fontSize: 20, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  userEmail: { fontSize: 14, color: "#6B7280", marginTop: 3 },
  allergyCard: { backgroundColor: "#fff", padding: 16, borderRadius: 14, marginBottom: 18, borderLeftWidth: 5, borderLeftColor: "#047857", elevation: 2 },
  cardTitle: { fontSize: 17, fontFamily: fonts.poppinsSemiBold, marginBottom: 6, color: "#047857" },
  cardText: { fontSize: 15, color: "#333" },
  card: { backgroundColor: "#fff", borderRadius: 16, paddingVertical: 12, paddingHorizontal: 20, marginBottom: 16, elevation: 3, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  sectionTitle: { fontFamily: fonts.poppinsSemiBold, fontSize: 17, color: "#374151", marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 17, borderTopWidth: 0.5, borderTopColor: "#E5E7EB" },
  rowLeft: { flexDirection: "row", alignItems: "center" },
  icon: { marginRight: 20, color: "#4B5563" },
  rowText: { paddingLeft: 10, fontSize: 15.5, color: "#111827", fontFamily: fonts.poppinsMedium },
  bottomBar: { position: "absolute", bottom: Platform.OS === "ios" ? 110 : 100, left: 0, right: 0, paddingHorizontal: 20 },
  buttonRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 15 },
  buttonHalf: { flex: 1, marginHorizontal: 5 },
  modalBackground: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  modalContainer: { width: "95%", maxHeight: "60%", backgroundColor: "#fff", borderRadius: 12, padding: 20 },
  allergenspecs: { fontSize: 14, color: "#555", paddingTop: 2 },
  modalTitle: { fontSize: 23, fontWeight: "bold", marginBottom: 20, textAlign: "center" },
  allergenItem: { marginBottom: 25, marginTop: 5 },
  allergenName: { fontWeight: "bold", marginBottom: 6, fontSize: 15 },
  allergenRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  removeIcon: { padding: 4 },
  medicalHistoryModal: { flex: 1, backgroundColor: "#f9fafb" },
  medicalHistoryHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#e5e7eb" },
  medicalHistoryTitle: { fontSize: 18, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  medicalHistoryContent: { padding: 16, paddingBottom: 90 },
  medicalHistoryFooter: { position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", gap: 12, paddingHorizontal: 10, paddingTop:15, paddingBottom:5, backgroundColor: "#fff", borderTopWidth: 1, borderTopColor: "#e5e7eb", marginBottom:60 },
  cancelButton: { flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1.5, borderColor: "#d1d5db", alignItems: "center", justifyContent: "center" },
  cancelButtonText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#111827" },
  saveButton: { flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: "#047857", alignItems: "center", justifyContent: "center" },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#fff" },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 14, fontFamily: fonts.poppinsSemiBold, color: "#374151", marginBottom: 8 },
  smallLabel: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#374151", marginBottom: 6 },
  inputContainer: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 8, borderWidth: 1, borderColor: "#e5e7eb", paddingHorizontal: 12, paddingVertical: 10 },
  input: { flex: 1, fontSize: 14, color: "#111827", marginLeft: 8 },
  genderContainer: { flexDirection: "row", gap: 8 },
  genderButton: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1.5, borderColor: "#e5e7eb", alignItems: "center", justifyContent: "center", backgroundColor: "#f3f4f6" },
  genderButtonActive: { backgroundColor: "#047857", borderColor: "#047857" },
  genderButtonText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: "#6b7280" },
  genderButtonTextActive: { color: "#fff" },
  diseasesSection: { marginBottom: 16 },
  diseaseCheckbox: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: "#e5e7eb" },
  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: "#d1d5db", alignItems: "center", justifyContent: "center", marginRight: 10 },
  checkboxChecked: { backgroundColor: "#047857", borderColor: "#047857" },
  diseaseLabel: { fontSize: 14, color: "#111827", fontFamily: fonts.poppinsMedium },
  medicinesSection: { marginBottom: 16 },
});