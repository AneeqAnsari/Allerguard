import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '@/constants/colors';
import { supabase } from '@/supabase';
import { router } from 'expo-router';

const DISEASES = [
  { id: 'heart', label: 'Heart Disease', info: 'Knowing your heart history helps our doctors choose the safest allergy treatment for you.' },
  { id: 'hypertension', label: 'High Blood Pressure', info: '' },
  { id: 'cholesterol', label: 'High Cholesterol', info: 'Knowing your heart history helps our doctors choose the safest allergy treatment for you.' },
  { id: 'asthma', label: 'Asthma', info: '' },
  { id: 'diabetes', label: 'Diabetes', info: '' },
];

export default function MedicalHistory() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);

  // Form state
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState('');
  const [selectedDiseases, setSelectedDiseases] = useState<string[]>([]);
  const [otherDisease, setOtherDisease] = useState('');
  const [diseaseMedicines, setDiseaseMedicines] = useState<{ [key: string]: string }>({});
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [infoModalText, setInfoModalText] = useState('');

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/(auth)/sign-in');
        return;
      }

      setUser(user);
      // Prefill from auth metadata if available
      if (user.user_metadata) {
        setAge(user.user_metadata.age?.toString() || '');
        setGender(user.user_metadata.gender || '');
      }
    } catch (error) {
      console.error('Error loading user:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleDisease = (diseaseId: string) => {
    if (diseaseId === 'none') {
      // If selecting "none", clear all other diseases
      setSelectedDiseases((prev) => (prev.includes('none') ? [] : ['none']));
    } else {
      // If selecting any disease, remove "none"
      setSelectedDiseases((prev) => {
        const filtered = prev.filter((id) => id !== 'none');
        if (filtered.includes(diseaseId)) {
          return filtered.filter((id) => id !== diseaseId);
        } else {
          return [...filtered, diseaseId];
        }
      });
    }
  };

  const updateDiseaseMedicine = (diseaseId: string, medicine: string) => {
    setDiseaseMedicines((prev) => ({
      ...prev,
      [diseaseId]: medicine,
    }));
  };

  const showInfoModal = (text: string) => {
    setInfoModalText(text);
    setInfoModalVisible(true);
  };

  const validateForm = (): boolean => {
    if (!age.trim()) {
      Alert.alert('Required', 'Please enter your age');
      return false;
    }
    if (!weight.trim()) {
      Alert.alert('Required', 'Please enter your weight');
      return false;
    }
    if (!gender.trim()) {
      Alert.alert('Required', 'Please select your gender');
      return false;
    }
    const ageNum = parseInt(age, 10);
    if (isNaN(ageNum) || ageNum < 1 || ageNum > 150) {
      Alert.alert('Invalid', 'Please enter a valid age (1-150)');
      return false;
    }
    const weightNum = parseFloat(weight);
    if (isNaN(weightNum) || weightNum < 20 || weightNum > 500) {
      Alert.alert('Invalid', 'Please enter a valid weight (20-500 kg)');
      return false;
    }

    // If "none" is selected, that's valid - they have no diseases
    if (selectedDiseases.includes('none')) {
      return true;
    }

    // If "Other" disease selected, must enter disease name
    if (selectedDiseases.includes('other') && !otherDisease.trim()) {
      Alert.alert('Required', 'Please enter your custom disease/condition');
      return false;
    }

    // If any disease selected, must enter at least one medicine for it
    for (const disease of selectedDiseases) {
      if (disease !== 'other' && !diseaseMedicines[disease]?.trim()) {
        const diseaseLabel = DISEASES.find(d => d.id === disease)?.label || disease;
        Alert.alert('Required', `Please enter medicine(s) for ${diseaseLabel}`);
        return false;
      }
    }
    // Also check custom disease if selected
    if (selectedDiseases.includes('other') && otherDisease && !diseaseMedicines['other']?.trim()) {
      Alert.alert('Required', `Please enter medicine(s) for ${otherDisease}`);
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      if (!user) return;

      // Prepare medical data as JSON object with both diseases and medicines
      const diseasesToSave = selectedDiseases.includes('other')
        ? selectedDiseases.filter(d => d !== 'other').concat([otherDisease])
        : selectedDiseases;

      const medicinesToSave = { ...diseaseMedicines };
      if (selectedDiseases.includes('other')) {
        medicinesToSave[otherDisease] = diseaseMedicines['other'] || '';
        delete medicinesToSave['other'];
      }

      const medicalData = {
        age: parseInt(age, 10),
        weight: parseFloat(weight),
        gender: gender,
        diseases: diseasesToSave,  // Array: ["heart", "diabetes", ...]
        disease_medicines: medicinesToSave,  // Object: { heart: "Aspirin, Beta-blockers", diabetes: "Metformin" }
        saved_at: new Date().toISOString(),
      };

      // Save entire medicalData as JSON in the medical_history column of users table
      const { error } = await supabase
        .from('users')
        .update({
          medical_history: medicalData,  // Saves as JSONB in medical_history column
        })
        .eq('user_id', user.id);

      if (error) {
        console.error('Error saving medical history:', error);
        Alert.alert('Error', error.message || 'Failed to save medical history');
        return;
      }

      Alert.alert(
        'Success',
        'Your medical history has been saved!',
        [
          {
            text: 'Continue',
            onPress: () => {
              // Redirect to home or allergy setup
              router.replace('/(tabs)/home');
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Medical History</Text>
          <Text style={styles.headerSubtitle}>Help us provide better care</Text>
        </View>

        {/* Age, Weight, Gender Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Basic Information</Text>

          {/* Age */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Age</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="calendar" size={20} color={colors.primary} style={styles.icon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your age"
                placeholderTextColor="#9ca3af"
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
              <Ionicons name="scale" size={20} color={colors.primary} style={styles.icon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your weight"
                placeholderTextColor="#9ca3af"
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
                  style={[
                    styles.genderButton,
                    gender === genderOption && styles.genderButtonActive,
                  ]}
                  onPress={() => setGender(genderOption)}
                >
                  <Text
                    style={[
                      styles.genderButtonText,
                      gender === genderOption && styles.genderButtonTextActive,
                    ]}
                  >
                    {genderOption}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Medical Conditions */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderWithInfo}>
            <Text style={styles.sectionTitle}>Medical Conditions</Text>
            <Text style={styles.sectionSubtitle}>Select any that apply</Text>
          </View>

          <View style={styles.diseasesContainer}>
            {DISEASES.map((disease) => (
              <View key={disease.id} style={styles.diseaseRow}>
                <TouchableOpacity
                  style={styles.diseaseCheckbox}
                  onPress={() => toggleDisease(disease.id)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      selectedDiseases.includes(disease.id) && styles.checkboxChecked,
                    ]}
                  >
                    {selectedDiseases.includes(disease.id) && (
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    )}
                  </View>
                  <Text style={styles.diseaseLabel}>{disease.label}</Text>
                </TouchableOpacity>

                {disease.info && (
                  <TouchableOpacity
                    style={styles.infoButton}
                    onPress={() => showInfoModal(disease.info)}
                  >
                    <Ionicons name="information-circle" size={18} color={colors.primary} />
                  </TouchableOpacity>
                )}
              </View>
            ))}

            {/* Other Disease Option */}
            <View style={styles.diseaseRow}>
              <TouchableOpacity
                style={styles.diseaseCheckbox}
                onPress={() => toggleDisease('other')}
              >
                <View
                  style={[
                    styles.checkbox,
                    selectedDiseases.includes('other') && styles.checkboxChecked,
                  ]}
                >
                  {selectedDiseases.includes('other') && (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  )}
                </View>
                <Text style={styles.diseaseLabel}>Other (please specify)</Text>
              </TouchableOpacity>
            </View>

            {/* Custom Disease Input */}
            {selectedDiseases.includes('other') && (
              <View style={styles.inputGroup}>
                <TextInput
                  style={styles.input}
                  placeholder="E.g., Thyroid condition, COPD, Kidney disease..."
                  placeholderTextColor="#9ca3af"
                  value={otherDisease}
                  onChangeText={setOtherDisease}
                />
              </View>
            )}

            {/* None Option */}
            <View style={styles.diseaseRow}>
              <TouchableOpacity
                style={styles.diseaseCheckbox}
                onPress={() => toggleDisease('none')}
              >
                <View
                  style={[
                    styles.checkbox,
                    selectedDiseases.includes('none') && styles.checkboxChecked,
                  ]}
                >
                  {selectedDiseases.includes('none') && (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  )}
                </View>
                <Text style={styles.diseaseLabel}>None of the above</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Medicines for Selected Diseases */}
        {selectedDiseases.length > 0 && !selectedDiseases.includes('none') && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current Medications</Text>
            <Text style={styles.sectionSubtitle}>What medicines are you taking for these conditions?</Text>

            {/* Regular diseases */}
            {selectedDiseases.filter(d => d !== 'other').map((diseaseId) => {
              const disease = DISEASES.find(d => d.id === diseaseId);
              return (
                <View key={diseaseId} style={styles.inputGroup}>
                  <Text style={styles.label}>{disease?.label}</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="medkit" size={20} color={colors.primary} style={styles.icon} />
                    <TextInput
                      style={styles.input}
                      placeholder={`E.g., Aspirin, Metformin...`}
                      placeholderTextColor="#9ca3af"
                      value={diseaseMedicines[diseaseId] || ''}
                      onChangeText={(text) => updateDiseaseMedicine(diseaseId, text)}
                    />
                  </View>
                </View>
              );
            })}

            {/* Custom disease medicines input */}
            {selectedDiseases.includes('other') && otherDisease && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>{otherDisease}</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="medkit" size={20} color={colors.primary} style={styles.icon} />
                  <TextInput
                    style={styles.input}
                    placeholder={`E.g., Levothyroxine, Albuterol...`}
                    placeholderTextColor="#9ca3af"
                    value={diseaseMedicines['other'] || ''}
                    onChangeText={(text) => updateDiseaseMedicine('other', text)}
                  />
                </View>
              </View>
            )}
          </View>
        )}

        {/* Bottom padding */}
        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Save Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.saveButtonText}>Save & Continue</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Info Modal */}
      <Modal
        visible={infoModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setInfoModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.infoModal}>
            <View style={styles.infoModalHeader}>
              <Ionicons name="information-circle" size={28} color={colors.primary} />
              <Text style={styles.infoModalTitle}>Important Information</Text>
            </View>
            <Text style={styles.infoModalText}>{infoModalText}</Text>
            <TouchableOpacity
              style={styles.infoButton}
              onPress={() => setInfoModalVisible(false)}
            >
              <Text style={styles.infoButtonText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 180,
  },
  header: {
    marginBottom: 32,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: fonts.poppins,
    color: '#6b7280',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  sectionHeaderWithInfo: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontFamily: fonts.poppins,
    color: '#6b7280',
  },
  inputGroup: {
    marginTop: 16,
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  icon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    fontFamily: fonts.poppins,
    color: colors.text,
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  genderButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  genderButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  genderButtonText: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: '#6b7280',
  },
  genderButtonTextActive: {
    color: '#fff',
  },
  diseasesContainer: {
    gap: 12,
  },
  diseaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  diseaseCheckbox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  diseaseLabel: {
    fontSize: 14,
    fontFamily: fonts.poppinsMedium,
    color: colors.text,
  },
  infoButton: {
    padding: 4,
  },
  medicinesContainer: {
    gap: 12,
    marginTop: 12,
  },
  medicineCheckbox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  medicineLabel: {
    fontSize: 13,
    fontFamily: fonts.poppins,
    color: colors.text,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15,
    fontFamily: fonts.poppinsBold,
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  infoModal: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    maxWidth: 400,
  },
  infoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  infoModalTitle: {
    fontSize: 18,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
  },
  infoModalText: {
    fontSize: 14,
    fontFamily: fonts.poppins,
    color: '#4b5563',
    lineHeight: 22,
    marginBottom: 20,
  },
  infoButtonText: {
    fontSize: 14,
    fontFamily: fonts.poppinsBold,
    color: colors.primary,
    textAlign: 'center',
    paddingVertical: 12,
  },
});