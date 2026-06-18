import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fonts } from "@/constants/colors";

const PrivacyPolicy = () => {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.header}>Privacy Policy</Text>

          <Text style={styles.paragraph}>
            At AllergyGuard, we value your privacy and are committed to protecting your personal
            information. This Privacy Policy explains how we collect, use, and safeguard your data
            while you use our app. We only collect essential information required to provide allergy
            detection and safety alerts. Your data is never shared with third parties without your
            consent, and we employ industry-standard encryption to secure all stored information.
            You can review, update, or delete your account data at any time. By using AllergyGuard,
            you agree to our Privacy Policy and data handling practices that ensure a safe and
            transparent user experience.
          </Text>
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
    fontFamily: fonts.poppinsMedium,
  },
});

export default PrivacyPolicy;
