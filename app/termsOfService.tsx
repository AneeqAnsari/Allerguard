import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fonts } from "@/constants/colors";

const TermsOfService = () => {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.header}>Terms of Service</Text>

          <Text style={styles.paragraph}>
            By using the AllergyGuard app, you agree to comply with the following terms and
            conditions. The app is designed to assist with allergy management and detection but does
            not replace professional medical advice or diagnosis. You are responsible for ensuring
            accurate usage and interpretation of the app’s results. Any misuse, redistribution, or
            reverse engineering of the app is strictly prohibited. AllergyGuard reserves the right
            to modify or update these terms as needed to maintain user safety and compliance with
            legal standards. Continued use of the app signifies your acceptance of all terms and
            future revisions.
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

export default TermsOfService;
