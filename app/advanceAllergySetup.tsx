import React, { useState } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from "react-native";

import CustomButton from "../components/CustomButton";

export default function AdvancedAllergenPreferences() {
  const [customAllergen, setCustomAllergen] = useState("");
  const [severityLevel, setSeverityLevel] = useState<
    "mild" | "moderate" | "severe"
  >("moderate");

  const [customAllergens, setCustomAllergens] = useState<string[]>([]);

  const addCustomAllergen = () => {
    if (customAllergen.trim()) {
      setCustomAllergens([...customAllergens, customAllergen.trim()]);
      setCustomAllergen("");
    }
  };

  const removeCustomAllergen = (index: number) => {
    setCustomAllergens(customAllergens.filter((_, i) => i !== index));
  };

  const RadioButton = ({
    selected,
    onPress,
  }: {
    selected: boolean;
    onPress: () => void;
  }) => (
    <TouchableOpacity onPress={onPress} style={styles.radioButton}>
      <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
        {selected && <View style={styles.radioInner} />}
      </View>
    </TouchableOpacity>
  );

  const savePreferences = () => {
    console.log("Saving preferences...");
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Advance Allergens SetUp</Text>

        <TouchableOpacity style={styles.iconButton} activeOpacity={0.7}>
          <View style={styles.notificationBadge}>
            <Text style={styles.badgeText}>3</Text>
          </View>
          <Ionicons name="notifications-outline" size={24} color="#111827" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Safety Card */}
        <View style={styles.safetyCard}>
          <Text style={styles.safetyIcon}>🩺</Text>
          <Text style={styles.safetyTitle}>Safety First!</Text>
          <Text style={styles.safetyDescription}>
            Always consult with a healthcare professional for severe allergies.
            Our system provides guidance, but always verify ingredients.
          </Text>
        </View>

        {/* Custom Allergens */}
         {/* Custom Allergens Section */}
       <Text style={styles.sectionTitle}>Custom Allergens</Text>
         <View style={styles.inputContainer}>
           <TextInput
            style={styles.input}
            placeholder="e.g., Buckwheat"
            placeholderTextColor="#9CA3AF"
            value={customAllergen}
            onChangeText={setCustomAllergen}
            onSubmitEditing={addCustomAllergen}
          />
          <TouchableOpacity
            style={styles.addButton}
            onPress={addCustomAllergen}
          >
            <Text style={styles.addButtonText}>+</Text>
          </TouchableOpacity>
        </View>


       
   

        {/* List of Custom Allergens */}
        {customAllergens.length > 0 && (
          <View style={styles.customAllergensList}>
            {customAllergens.map((allergen, index) => (
              <View key={index} style={styles.customAllergenChip}>
                <Text style={styles.customAllergenText}>{allergen}</Text>

                <TouchableOpacity onPress={() => removeCustomAllergen(index)}>
                  <Text style={styles.removeChipText}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Severity Level */}
        <Text style={styles.sectionTitle}>Allergy Severity Level</Text>

        {["mild", "moderate", "severe"].map((level) => (
          <TouchableOpacity
            key={level}
            style={styles.radioItem}
            onPress={() => setSeverityLevel(level as any)}
            activeOpacity={0.7}
          >
            <RadioButton
              selected={severityLevel === level}
              onPress={() => setSeverityLevel(level as any)}
            />
            <Text style={styles.radioLabel}>
              {level === "mild"
                ? "Mild (minor discomfort)"
                : level === "moderate"
                ? "Moderate (noticeable symptoms)"
                : "Severe (life-threatening reaction)"}
            </Text>
          </TouchableOpacity>
        ))}

        {/* Save Preferences Button (CustomButton) */}
        <CustomButton
          title="Save Preferences"
          onPress={savePreferences}
          variant="green"
          style={{ marginHorizontal: 20, marginTop: 24 }}
        />

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

/* --- Styles Stay Same --- */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    position: "relative",
  },
  backButton: {
    position: "absolute",
    left: 20,
    padding: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "400",
    color: "#111827",
    marginLeft: 35,
  },
  iconButton: {
    position: "absolute",
    right: 18,
    padding: 8,
  },
  notificationBadge: {
    position: "absolute",
    top: 4,
    right: 3,
    backgroundColor: "#EF4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "600",
  },
  scrollView: { flex: 1 },

  safetyCard: {
    backgroundColor: "#F0FDF4",
    margin: 20,
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
  },
  safetyIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  safetyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 8,
  },
  safetyDescription: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginTop: 8,
    marginBottom: 16,
    marginHorizontal: 20,
  },

  inputContainer: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  input: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    fontSize: 15,
    color: "#111827",
  },

  customAllergensList: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  customAllergenChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#D1FAE5",
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 20,
    gap: 6,
  },
  customAllergenText: {
    fontSize: 14,
    color: "#047857",
    fontWeight: "500",
  },
  removeChipText: {
    fontSize: 20,
    color: "#047857",
    fontWeight: "600",
  },

  radioItem: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginBottom: 16,
  },
  radioButton: { marginRight: 12 },

  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  radioOuterSelected: { borderColor: "#047857" },

  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#047857",
  },

  radioLabel: {
    fontSize: 15,
    color: "#111827",
  },

  bottomSpacer: { height: 40 },

    addButton: {
    backgroundColor: '#047857',
    width: 50,
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '600',
  },
});