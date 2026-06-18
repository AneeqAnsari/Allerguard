import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fonts } from "@/constants/colors";
import CustomButton from "@/components/CustomButton";

const HelpCenter = () => {
  const handleLearnMore = () => {
    alert("Redirecting to detailed help guide...");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.header}>Help Center</Text>

          <Text style={styles.paragraph}>
            Welcome to the AllergyGuard Help Center! Here, you can find answers to common questions and guidance on how to make the most of the app’s features. Whether you need help
            setting up your allergy preferences, scanning food labels, or understanding detection
            results, we are here to assist you. For detailed step-by-step tutorials, troubleshooting
            guides, or personalized support, please visit our website or contact our support team.
            Your comfort and safety are our top priorities.
          </Text>

          <View style={styles.buttonContainer}>
            <CustomButton title="Learn More" variant="green" onPress={handleLearnMore} style={styles.button} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f4f5f7" },
  scrollContainer: { flexGrow: 1, justifyContent: "center", padding: 20 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 22,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  header: {
    fontSize: 26,
    fontFamily: fonts.poppinsSemiBold,
    textAlign: "center",
    color: "#111827",
    marginBottom: 18,
    letterSpacing: 0.5,
  },
  paragraph: {
    fontSize: 15.5,
    lineHeight: 25,
    color: "#374151",
    textAlign: "justify",
    alignItems: "center",
    fontFamily: fonts.poppinsMedium,
  },
  buttonContainer: {
    marginTop: 24,
    alignItems: "center",
  },
  button: {
    width: "70%",
  },
});

export default HelpCenter;
