import React from "react";
import { View, Text, StyleSheet, ScrollView, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomButton from "@/components/CustomButton";
import { fonts } from "@/constants/colors";

const ContactSupport = () => {
  const handleEmail = () => {
    const email = "mailto:support@allergyguard.app";
    Linking.openURL(email).catch(() => {
      alert("Unable to open email client. Please contact support@allergyguard.app manually.");
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.header}>Contact Support</Text>

          <Text style={styles.paragraph}>
            The AllergyGuard support team is dedicated to helping you with any technical issues,
            feedback, or questions related to the app. We aim to ensure your experience remains
            smooth, reliable, and accessible at all times. If you encounter any problems or require
            personalized assistance, please reach out to us at{" "}
            <Text style={styles.highlight}>support@allergyguard.app</Text>. When contacting us,
            kindly include details such as your device type, operating system, and app version to
            help us resolve your concern efficiently. Our team typically responds within 24 hours
            and gives priority to urgent technical inquiries. Your feedback plays a vital role in
            enhancing AllergyGuard’s features and ensuring that it continues to meet your needs
            effectively.
          </Text>

          <View style={styles.buttonContainer}>
            <CustomButton title="Email Support" variant="green" onPress={handleEmail} style={styles.button} />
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
    fontFamily: fonts.poppinsMedium,
  },
  highlight: { color: "#039E45", fontFamily: fonts.poppinsMedium },
  buttonContainer: { marginTop: 24, alignItems: "center" },
  button: { width: "70%" },
});

export default ContactSupport;
