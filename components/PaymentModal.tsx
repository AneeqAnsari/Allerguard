import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { colors, fonts } from "@/constants/colors";
import { supabase } from "../supabase";

interface PaymentModalProps {
  visible: boolean;
  onClose: () => void;
  amount: number;
  consultationId: string;
  userEmail?: string;
  onSuccess?: () => void;
}

// ✅ PKR to USD conversion rate (update as needed)
const PKR_TO_USD = 0.0036;

const PaymentModal: React.FC<PaymentModalProps> = ({
  visible,
  onClose,
  amount,
  consultationId,
  userEmail,
  onSuccess,
}) => {
  const [processing, setProcessing] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);

  const PUBLIC_URL = "https://4289-119-155-186-64.ngrok-free.app";

  const amountInUSD = (amount * PKR_TO_USD).toFixed(2);

  useEffect(() => {
    const subscription = Linking.addEventListener("url", handleDeepLink);
    return () => subscription.remove();
  }, []);

  const handleDeepLink = ({ url }: { url: string }) => {
    console.log("🔗 Deep link received:", url);
    if (url.includes("payment-success")) {
      setCheckingPayment(true);
      setTimeout(() => checkPaymentStatus(), 2000);
    } else if (url.includes("payment-cancel")) {
      Alert.alert("Payment Cancelled", "Your payment was cancelled.", [
        { text: "OK", onPress: onClose },
      ]);
    }
  };


  const checkPaymentStatus = async () => {
    try {
      console.log("🔍 Checking payment status for:", consultationId);
      await new Promise((r) => setTimeout(r, 3000));

      const { data, error } = await supabase
        .from("consultations")
        .select("payment_status, status")
        .eq("consultation_id", consultationId)
        .single();

      if (error) {
        console.error("❌ Error checking payment:", error);
        setCheckingPayment(false);
        return;
      }

      console.log("📊 Current payment status:", data);

      if (data?.payment_status === "paid") {
        Alert.alert(
          "Payment Successful! 🎉",
          "Your payment has been confirmed. Your consultation is now active.",
          [
            {
              text: "OK",
              onPress: () => {
                onSuccess?.();
                onClose();
              },
            },
          ]
        );
      } else if (data?.status === "cancelled") {
        Alert.alert("Payment Cancelled", "Your payment was cancelled.", [
          { text: "OK" },
        ]);
      } else {
        Alert.alert(
          "Payment Processing",
          "Your payment is still being processed. Please check back in a moment.",
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("❌ Error checking payment status:", error);
    } finally {
      setCheckingPayment(false);
    }
  };

  /* ===================================================
      PAYFAST
  =================================================== */
  const handlePayFastPayment = async () => {
    if (processing) return;
    setProcessing(true);

    try {
      const merchant_id = "10038511";
      const merchant_key = "1sm0rpvn72ikk";

      const return_url = `${PUBLIC_URL}/payment-success?consultation_id=${consultationId}&gateway=payfast`;
      const cancel_url = `${PUBLIC_URL}/payment-cancel?consultation_id=${consultationId}&gateway=payfast`;
      const notify_url = `${PUBLIC_URL}/api/payfast/notify`;

      const paramsObj: Record<string, string> = {
        merchant_id,
        merchant_key,
        return_url,
        cancel_url,
        notify_url,
        amount: amount.toFixed(2),
        item_name: "Medical Consultation Fee",
        item_description: `Consultation ID: ${consultationId}`,
        custom_str1: consultationId,
      };

      if (userEmail) paramsObj.email_address = userEmail;

      const params = new URLSearchParams(paramsObj).toString();
      const checkoutUrl = `https://sandbox.payfast.co.za/eng/process?${params}`;

      console.log("🌐 Opening PayFast checkout...");
      const result = await WebBrowser.openBrowserAsync(checkoutUrl);
      console.log("🔙 PayFast browser closed:", result.type);


      setCheckingPayment(true);
      await new Promise((r) => setTimeout(r, 3000));

      const { data } = await supabase
        .from("consultations")
        .select("payment_status")
        .eq("consultation_id", consultationId)
        .single();

      if (data?.payment_status === "paid") {
        Alert.alert(
          "Payment Successful! 🎉",
          "Your consultation has been confirmed.",
          [
            {
              text: "OK",
              onPress: () => {
                onSuccess?.();
                onClose();
              },
            },
          ]
        );
      } else {
        Alert.alert(
          "Payment Pending",
          "We couldn't verify your payment yet. Please check back shortly.",
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("❌ PayFast error:", error);
      Alert.alert("Error", "Unable to open payment page. Please try again.");
    } finally {
      setProcessing(false);
      setCheckingPayment(false);
    }
  };

  /* ===================================================
     STRIPE
  =================================================== */
  const handleStripePayment = async () => {
    if (processing) return;
    setProcessing(true);

    try {
      console.log("🌐 Creating Stripe session...");

      const response = await fetch(`${PUBLIC_URL}/api/stripe/create-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consultationId, amount, userEmail }),
      });

      const rawText = await response.text();
      console.log("📦 Raw Stripe response:", rawText);

      let parsed: { url?: string; sessionId?: string; error?: string };
      try {
        parsed = JSON.parse(rawText);
      } catch (e) {
        throw new Error(`Server returned non-JSON: ${rawText.slice(0, 150)}`);
      }

      const { url, sessionId, error: sessionError } = parsed;

      if (sessionError || !url || !sessionId) {
        throw new Error(sessionError || "No checkout URL returned from server");
      }

      console.log("✅ Stripe session ready, opening browser...");
      const result = await WebBrowser.openBrowserAsync(url);
      console.log("🔙 Stripe browser closed:", result.type);

     
      setCheckingPayment(true);
      await new Promise((r) => setTimeout(r, 2000));

      console.log("🔍 Confirming payment with server...");
      const confirmResponse = await fetch(
        `${PUBLIC_URL}/api/stripe/confirm-payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ consultationId, sessionId }),
        }
      );

      const confirmRaw = await confirmResponse.text();
      console.log("📦 Confirm response:", confirmRaw);

      let confirmData: { success?: boolean; status?: string; error?: string };
      try {
        confirmData = JSON.parse(confirmRaw);
      } catch (e) {
        throw new Error(
          `Confirm returned non-JSON: ${confirmRaw.slice(0, 150)}`
        );
      }

      if (confirmData.success) {
        Alert.alert(
          "Payment Successful! 🎉",
          "Your payment has been confirmed. Your consultation is now active.",
          [
            {
              text: "OK",
              onPress: () => {
                onSuccess?.();
                onClose();
              },
            },
          ]
        );
      } else {
        Alert.alert(
          "Payment Pending",
          "We couldn't verify your payment yet. Please check back shortly.",
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("❌ Stripe error:", error);
      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "Unable to process payment. Please try again."
      );
    } finally {
      setProcessing(false);
      setCheckingPayment(false);
    }
  };


  const handleCancel = async () => {
    if (processing || checkingPayment) return;

    try {
      await supabase
        .from("consultations")
        .update({
          payment_status: "pending",
          status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("consultation_id", consultationId);

      onClose();
    } catch (error) {
      console.error("Cancel error:", error);
      onClose();
    }
  };


  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
        disabled={processing || checkingPayment}
      />
      <View style={styles.centeredView}>
        <View style={styles.modalView}>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Pay Now</Text>
            <TouchableOpacity
              onPress={onClose}
              disabled={processing || checkingPayment}
            >
              <Ionicons name="close" size={26} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Amount */}
          <View style={styles.amountContainer}>
            <Text style={styles.amountLabel}>Amount to Pay</Text>
            <Text style={styles.amountValue}>₨ {amount.toLocaleString()}</Text>
          
            <Text style={styles.amountUSD}>≈ ${amountInUSD} USD</Text>
          </View>

   
          <View style={styles.conversionNote}>
            <Ionicons name="information-circle-outline" size={14} color="#6B7280" />
            <Text style={styles.conversionText}>
              Stripe charges in USD. PKR amount is converted at current rate.
            </Text>
          </View>

          <View style={styles.divider} />

          {/* PayFast Button */}
          <TouchableOpacity
            style={[
              styles.paymentButton,
              (processing || checkingPayment) && styles.buttonDisabled,
            ]}
            onPress={handlePayFastPayment}
            disabled={processing || checkingPayment}
          >
            <View style={styles.optionContent}>
              <View style={styles.payfastLogoContainer}>
                {processing || checkingPayment ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.gatewayLogo}>PayFast</Text>
                )}
              </View>
            </View>
            <View style={styles.buttonContent}>
              <Text style={styles.buttonTitle}>
                {processing
                  ? "Redirecting..."
                  : checkingPayment
                  ? "Verifying..."
                  : "Pay with PayFast"}
              </Text>
              <Text style={styles.buttonDescription}>
                PKR ₨ {amount.toLocaleString()} · Local secure payment
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.primary} />
          </TouchableOpacity>

          {/* Stripe Button */}
          <TouchableOpacity
            style={[
              styles.paymentButton,
              (processing || checkingPayment) && styles.buttonDisabled,
            ]}
            onPress={handleStripePayment}
            disabled={processing || checkingPayment}
          >
            <View style={styles.optionContent}>
              <View
                style={[
                  styles.payfastLogoContainer,
                  { backgroundColor: "#635BFF" },
                ]}
              >
                {processing || checkingPayment ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.gatewayLogo}>Stripe</Text>
                )}
              </View>
            </View>
            <View style={styles.buttonContent}>
              <Text style={styles.buttonTitle}>
                {processing
                  ? "Redirecting..."
                  : checkingPayment
                  ? "Verifying..."
                  : "Pay with Stripe"}
              </Text>
              
              <Text style={styles.buttonDescription}>
                ~${amountInUSD} USD · Credit / Debit card
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.securityInfo}>
            <Ionicons name="shield-checkmark" size={16} color="#10B981" />
            <Text style={styles.securityText}>
              All payments are processed securely
            </Text>
          </View>

          {/* Cancel */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            disabled={processing || checkingPayment}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>

        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  centeredView: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalView: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
  },
  amountContainer: {
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    alignItems: "center",
  },
  amountLabel: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
    marginBottom: 4,
  },
  amountValue: {
    fontSize: 28,
    fontFamily: fonts.poppinsBold,
    color: colors.primary,
  },
  amountUSD: {
    fontSize: 13,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
    marginTop: 4,
  },
  conversionNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
    marginBottom: 16,
  },
  conversionText: {
    flex: 1,
    fontSize: 11,
    fontFamily: fonts.poppinsMedium,
    color: "#6B7280",
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginBottom: 20,
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  payfastLogoContainer: {
    width: 56,
    height: 56,
    backgroundColor: "#1E40AF",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  gatewayLogo: {
    fontSize: 11,
    fontFamily: fonts.poppinsBold,
    color: "white",
    textAlign: "center",
  },
  paymentButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonContent: {
    flex: 1,
    marginLeft: 12,
  },
  buttonTitle: {
    fontSize: 16,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
    marginBottom: 2,
  },
  buttonDescription: {
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#9CA3AF",
  },
  securityInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ECFDF5",
    borderRadius: 10,
    padding: 12,
    gap: 8,
    marginBottom: 20,
    marginTop: 8,
  },
  securityText: {
    flex: 1,
    fontSize: 12,
    fontFamily: fonts.poppinsMedium,
    color: "#065F46",
  },
  cancelButton: {
    backgroundColor: "#F3F4F6",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: fonts.poppinsSemiBold,
    color: "#6B7280",
  },
});

export default PaymentModal;

