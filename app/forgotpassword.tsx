import {
  View,
  Text,
  Alert,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Animated,
  Easing,
  TextInput,
} from "react-native";
import { router } from "expo-router";
import { useState, useRef, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import CustomInput from "@/components/CustomInput";
import CustomButton from "@/components/CustomButton";
import { colors, fonts } from "@/constants/colors";
import { supabase } from "../supabase";
import { useLocalSearchParams } from "expo-router";
type Step = "email" | "otp" | "password";

const RESEND_COOLDOWN = 60; 

const ForgotPassword = () => {
  const [step, setStep]           = useState<Step>("email");
 const { email: prefillEmail } = useLocalSearchParams<{ email?: string }>();
const [email, setEmail] = useState(prefillEmail ?? "");
  const [otp, setOtp]             = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword]     = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew]     = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown]   = useState(0);

  const otpRefs = useRef<(TextInput | null)[]>([]);
  const cardAnim    = useRef(new Animated.Value(30)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const stepAnim    = useRef(new Animated.Value(0)).current;

  // ── Animate card in on mount ──
  useEffect(() => {
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 450, delay: 80, useNativeDriver: true }),
      Animated.timing(cardAnim,    { toValue: 0, duration: 450, delay: 80, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);

  // ── Animate step transition ──
  const animateStep = (callback: () => void) => {
    Animated.timing(stepAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start(() => {
      callback();
      stepAnim.setValue(0);
      Animated.timing(stepAnim, { toValue: 0, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };

  // ── Cooldown timer ──
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 1 — Send OTP email
  // ─────────────────────────────────────────────────────────────────────────
  const handleSendOtp = async () => {
    if (!email.trim()) { Alert.alert("Error", "Please enter your email address."); return; }
    if (!/\S+@\S+\.\S+/.test(email)) { Alert.alert("Error", "Please enter a valid email address."); return; }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        // The redirect is only used by magic-link flow; OTP flow ignores it.
        // We keep it as a fallback deep-link in case the user taps the email link.
        redirectTo: "myapp://forgotPassword",
      });
      if (error) {
        Alert.alert("Error", error.message); return;
      }
      setCooldown(RESEND_COOLDOWN);
      animateStep(() => setStep("otp"));
    } catch {
      Alert.alert("Error", "Unexpected error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Verify OTP
  // ─────────────────────────────────────────────────────────────────────────
  const handleVerifyOtp = async () => {
    const token = otp.join("");
    if (token.length < 6) { Alert.alert("Error", "Please enter the complete 6-digit code."); return; }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: "recovery",
      });
      if (error) {
        Alert.alert("Invalid Code", "The code you entered is incorrect or has expired. Please try again.");
        return;
      }
      animateStep(() => setStep("password"));
    } catch {
      Alert.alert("Error", "Unexpected error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Update password
  // ─────────────────────────────────────────────────────────────────────────
  const handleUpdatePassword = async () => {
    if (newPassword.length < 8) {
      Alert.alert("Weak Password", "Password must be at least 8 characters."); return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Mismatch", "Passwords do not match."); return;
    }
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        Alert.alert("Error", error.message); return;
      }
      await supabase.auth.signOut(); // sign out so user logs in fresh
      Alert.alert(
        "Password Updated! 🎉",
        "Your password has been reset successfully. Please sign in with your new password.",
        [{ text: "Sign In", onPress: () => router.replace("/sign-in") }]
      );
    } catch {
      Alert.alert("Error", "Unexpected error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ── Resend OTP ──
  const handleResend = async () => {
    if (cooldown > 0) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: "myapp://forgotPassword",
      });
      if (error) { Alert.alert("Error", error.message); return; }
      setCooldown(RESEND_COOLDOWN);
      setOtp(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
      Alert.alert("Code Resent", "A new verification code has been sent to your email.");
    } catch {
      Alert.alert("Error", "Unexpected error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ── OTP box handler ──
  const handleOtpChange = (val: string, idx: number) => {
    const cleaned = val.replace(/[^0-9]/g, "").slice(-1);
    const next = [...otp];
    next[idx] = cleaned;
    setOtp(next);
    if (cleaned && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyPress = (key: string, idx: number) => {
    if (key === "Backspace" && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  // ── Step meta ──
  const stepMeta = {
    email:    { icon: "mail-outline" as const,         title: "Forgot Password?",    subtitle: "Enter your email and we'll send a verification code." },
    otp:      { icon: "keypad-outline" as const,       title: "Check Your Email",    subtitle: `We've sent a 6-digit code to\n${email}` },
    password: { icon: "lock-open-outline" as const,    title: "Set New Password",    subtitle: "Create a strong password for your account." },
  };

  const meta = stepMeta[step];

  // ── Progress dots ──
  const steps: Step[] = ["email", "otp", "password"];
  const currentIdx = steps.indexOf(step);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Back button ── */}
          <TouchableOpacity style={styles.backBtn} onPress={() => step === "email" ? router.back() : animateStep(() => setStep(step === "otp" ? "email" : "otp"))} activeOpacity={0.7}>
            <View style={styles.backCircle}>
              <Ionicons name="arrow-back" size={20} color={colors.primary} />
            </View>
          </TouchableOpacity>

          <Animated.View style={[styles.card, { opacity: cardOpacity, transform: [{ translateY: cardAnim }] }]}>

            {/* ── Icon ── */}
            <LinearGradient colors={[colors.primary + "20", colors.primary + "08"]} style={styles.iconWrap}>
              <LinearGradient colors={[colors.primary, "#16a34a"]} style={styles.iconCircle}>
                <Ionicons name={meta.icon} size={26} color="#fff" />
              </LinearGradient>
            </LinearGradient>

            {/* ── Progress dots ── */}
            <View style={styles.progressRow}>
              {steps.map((s, i) => (
                <View key={s} style={styles.progressItem}>
                  <View style={[styles.progressDot, i <= currentIdx && styles.progressDotActive, i === currentIdx && styles.progressDotCurrent]} />
                  {i < steps.length - 1 && (
                    <View style={[styles.progressLine, i < currentIdx && styles.progressLineActive]} />
                  )}
                </View>
              ))}
            </View>

            {/* ── Heading ── */}
            <Text style={styles.title}>{meta.title}</Text>
            <Text style={styles.subtitle}>{meta.subtitle}</Text>

            <View style={styles.divider} />

            {/* ══════════════════════════════════════════════════
                STEP 1 — EMAIL
            ══════════════════════════════════════════════════ */}
            {step === "email" && (
              <Animated.View style={{ opacity: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                <View style={styles.inputWrapper}>
                  <View style={styles.inputIconBox}>
                    <Ionicons name="mail-outline" size={17} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <CustomInput
                      label="Email Address"
                      placeholder="Enter your registered email"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                    />
                  </View>
                </View>
                <CustomButton title="Send Verification Code" isLoading={isLoading} onPress={handleSendOtp} />
              </Animated.View>
            )}

            {/* ══════════════════════════════════════════════════
                STEP 2 — OTP
            ══════════════════════════════════════════════════ */}
            {step === "otp" && (
              <Animated.View style={{ opacity: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                {/* OTP boxes */}
                <View style={styles.otpRow}>
                  {otp.map((digit, idx) => (
                    <TextInput
                      key={idx}
                      ref={(r) => { otpRefs.current[idx] = r; }}
                      style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                      value={digit}
                      onChangeText={(v) => handleOtpChange(v, idx)}
                      onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, idx)}
                      keyboardType="number-pad"
                      maxLength={1}
                      selectTextOnFocus
                      textAlign="center"
                    />
                  ))}
                </View>

                {/* Resend row */}
                <View style={styles.resendRow}>
                  <Text style={styles.resendLabel}>Didn't receive the code? </Text>
                  <TouchableOpacity onPress={handleResend} disabled={cooldown > 0} activeOpacity={0.7}>
                    <Text style={[styles.resendBtn, cooldown > 0 && styles.resendBtnDisabled]}>
                      {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend"}
                    </Text>
                  </TouchableOpacity>
                </View>

                <CustomButton title="Verify Code" isLoading={isLoading} onPress={handleVerifyOtp} />
              </Animated.View>
            )}

            {/* ══════════════════════════════════════════════════
                STEP 3 — NEW PASSWORD
            ══════════════════════════════════════════════════ */}
            {step === "password" && (
              <Animated.View style={{ opacity: stepAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                {/* New password */}
                <View style={styles.inputWrapper}>
                  <View style={styles.inputIconBox}>
                    <Ionicons name="lock-closed-outline" size={17} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <CustomInput
                      label="New Password"
                      placeholder="At least 8 characters"
                      value={newPassword}
                      onChangeText={setNewPassword}
                      secureTextEntry={!showNew}
                    />
                  </View>
                  <TouchableOpacity onPress={() => setShowNew(!showNew)} style={styles.eyeBtn}>
                    <Ionicons name={showNew ? "eye-off-outline" : "eye-outline"} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>

                {/* Confirm password */}
                <View style={styles.inputWrapper}>
                  <View style={styles.inputIconBox}>
                    <Ionicons name="lock-closed-outline" size={17} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <CustomInput
                      label="Confirm Password"
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showConfirm}
                    />
                  </View>
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.eyeBtn}>
                    <Ionicons name={showConfirm ? "eye-off-outline" : "eye-outline"} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>

                {/* Password strength hint */}
                <View style={styles.hintRow}>
                  <Ionicons name="information-circle-outline" size={14} color="#9CA3AF" />
                  <Text style={styles.hintTxt}>Use 8+ characters with letters and numbers.</Text>
                </View>

                <CustomButton title="Update Password" isLoading={isLoading} onPress={handleUpdatePassword} />
              </Animated.View>
            )}

            {/* ── Back to sign in ── */}
            <TouchableOpacity style={styles.signinRow} onPress={() => router.replace("/sign-in")} activeOpacity={0.7}>
              <Ionicons name="arrow-back-outline" size={14} color={colors.primary} />
              <Text style={styles.signinTxt}>Back to Sign In</Text>
            </TouchableOpacity>

          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ForgotPassword;

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: "#F0FDF4" },
  scroll: { flexGrow: 1, paddingBottom: 50, paddingHorizontal: 16 },

  backBtn:    { marginTop: 14, marginBottom: 6, alignSelf: "flex-start" },
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 24,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 28,
    elevation: 10,
    borderWidth: 1,
    borderColor: "#E8F5EE",
  },

  // ── Icon ──
  iconWrap: {
    width: 80, height: 80, borderRadius: 40,
    alignSelf: "center",
    alignItems: "center", justifyContent: "center",
    marginBottom: 16,
  },
  iconCircle: {
    width: 60, height: 60, borderRadius: 30,
    alignItems: "center", justifyContent: "center",
  },

  // ── Progress ──
  progressRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginBottom: 18 },
  progressItem: { flexDirection: "row", alignItems: "center" },
  progressDot: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: "#E5E7EB",
  },
  progressDotActive:  { backgroundColor: colors.primary + "60" },
  progressDotCurrent: { width: 28, borderRadius: 5, backgroundColor: colors.primary },
  progressLine:       { width: 28, height: 2, backgroundColor: "#E5E7EB", marginHorizontal: 3 },
  progressLineActive: { backgroundColor: colors.primary },

  // ── Text ──
  title: {
    fontSize: 24, fontFamily: fonts.poppinsSemiBold,
    color: "#0F172A", textAlign: "center", marginBottom: 6,
  },
  subtitle: {
    fontSize: 13, fontFamily: fonts.poppinsLight,
    color: "#6B7280", textAlign: "center", lineHeight: 19, marginBottom: 4,
  },
  divider: { height: 1, backgroundColor: "#F1F5F9", marginVertical: 18 },

  // ── Inputs ──
  inputWrapper: { flexDirection: "row", alignItems: "flex-end", position: "relative", marginBottom: 4 },
  inputIconBox: {
    width: 36, height: 46,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primary + "10",
    borderRadius: 10, marginBottom: 18, marginRight: 8,
  },
  eyeBtn: { position: "absolute", right: 0, bottom: 20, padding: 10 },

  // ── OTP ──
  otpRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  otpBox: {
    width: 46, height: 56, borderRadius: 14,
    borderWidth: 1.5, borderColor: "#E5E7EB",
    fontSize: 22, fontFamily: fonts.poppinsSemiBold,
    color: "#0F172A", backgroundColor: "#F9FAFB",
  },
  otpBoxFilled: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + "08",
  },

  // ── Resend ──
  resendRow:         { flexDirection: "row", justifyContent: "center", alignItems: "center", marginBottom: 20 },
  resendLabel:       { fontSize: 13, fontFamily: fonts.poppins, color: "#6B7280" },
  resendBtn:         { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary },
  resendBtnDisabled: { color: "#9CA3AF" },

  // ── Hint ──
  hintRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 16, marginTop: -4 },
  hintTxt: { fontSize: 12, fontFamily: fonts.poppinsLight, color: "#9CA3AF" },

  // ── Footer ──
  signinRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 4, marginTop: 20,
  },
  signinTxt: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: colors.primary },
});