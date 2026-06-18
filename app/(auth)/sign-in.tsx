
import {
  View,
  Text,
  Alert,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Animated,
  Easing,
} from "react-native";
import { Link, router } from "expo-router";
import { useState, useRef, useEffect } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import CustomInput from "@/components/CustomInput";
import CustomButton from "@/components/CustomButton";
import Header from "@/components/Header";
import { colors, fonts } from "@/constants/colors";
import { supabase } from "../../supabase";

const { width: W, height: H } = Dimensions.get("window");

const SignIn = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [role, setRole] = useState("user");

  const cardAnim    = useRef(new Animated.Value(50)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const pulseAnim   = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 500, delay: 100, useNativeDriver: true }),
      Animated.timing(cardAnim, { toValue: 0, duration: 500, delay: 100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const handleSignIn = async () => {
    const { email, password } = form;
    if (!email || !password) { Alert.alert("Error", "Please enter both email and password."); return; }
    if (!/\S+@\S+\.\S+/.test(email)) { Alert.alert("Error", "Please enter a valid email address."); return; }
    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        let msg = "Something went wrong. Please try again.";
        if (error.message.includes("Invalid login credentials")) msg = "Incorrect email or password.";
        else if (error.message.includes("Email not confirmed")) msg = "Please confirm your email before logging in.";
        Alert.alert("Login Failed", msg); return;
      }
      const userRole = data.user?.user_metadata?.role;
      const userId = data.user?.id;

      if (role === "user" && userRole !== "user") {
        Alert.alert("Access Denied", "This account is registered as a doctor. Please select 'Doctor'.");
        await supabase.auth.signOut(); return;
      }
      if (role === "doctor" && userRole !== "doctor") {
        Alert.alert("Access Denied", "This account is registered as a user. Please select 'User'.");
        await supabase.auth.signOut(); return;
      }

      if (userRole === "doctor") {
        const { data: doctor, error: doctorError } = await supabase
          .from("doctors")
          .select("verification_status, rejection_reason")
          .eq("user_id", userId)
          .single();

        if (doctorError && doctorError.code !== "PGRST116") {
          Alert.alert("Error", "Unable to verify doctor approval status. Please try again later.");
          await supabase.auth.signOut();
          return;
        }

        const status = doctor?.verification_status ?? "pending";
        if (status === "pending") {
          Alert.alert(
            "Approval Pending",
            "Your doctor account is still pending admin approval. Please wait until an admin approves your account before signing in."
          );
          await supabase.auth.signOut();
          return;
        }

        if (status === "rejected") {
          Alert.alert(
            "Account Rejected",
            doctor?.rejection_reason
              ? `Your doctor account has been rejected: ${doctor.rejection_reason}`
              : "Your doctor account has been rejected. Please contact support."
          );
          await supabase.auth.signOut();
          return;
        }

        if (status === "approved") {
          Alert.alert("Welcome Doctor!", "Successfully logged in.", [{ text: "OK", onPress: () => router.replace("/(doctor)/DrProfile") }]);
          return;
        }
      }

      if (userRole === "user") {
        Alert.alert("Welcome Back!", "Successfully logged in.", [{ text: "OK", onPress: () => router.replace("/(tabs)/home") }]);
      } else if (userRole !== "doctor") {
        Alert.alert("Error", "Invalid user role.");
        await supabase.auth.signOut();
      }
    } catch {
      Alert.alert("Error", "Unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Forgot Password ──────────────────────────────────────────────────────────
  // const handleForgotPassword = () => {
  //   // Pass the current email (if already typed) so resetPassword can pre-fill it
  //   router.push({
  //     pathname: "/forgotpassword",
  //     params: form.email ? { email: form.email } : {},
  //   });
  // };
  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          <Header />

          <Animated.View style={[styles.card, { opacity: cardOpacity, transform: [{ translateY: cardAnim }] }]}>

            {/* Page heading inside card */}
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Welcome Back</Text>
              <Text style={styles.cardSubtitle}>Sign in to your account to continue</Text>
            </View>

            {/* Divider */}
            <View style={styles.divider} />

            {/* Role toggle */}
            <View style={styles.roleRow}>
              {(["user", "doctor"] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleBtn, role === r && styles.roleBtnActive]}
                  onPress={() => setRole(r)}
                  activeOpacity={0.8}
                >
                  {role === r ? (
                    <LinearGradient colors={[colors.primary, "#16a34a"]} style={StyleSheet.absoluteFill} borderRadius={11} />
                  ) : null}
                  <Ionicons
                    name={r === "user" ? (role === r ? "person" : "person-outline") : (role === r ? "pulse" : "pulse-outline")}
                    size={17}
                    color={role === r ? "#fff" : colors.primary}
                  />
                  <Text style={[styles.roleTxt, role === r && styles.roleTxtActive]}>
                    {r === "user" ? "User" : "Doctor"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Inputs */}
            <View style={styles.inputGroup}>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <Ionicons name="mail-outline" size={17} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    placeholder="Enter your email"
                    value={form.email}
                    onChangeText={(t) => setForm((p) => ({ ...p, email: t }))}
                    label="Email Address"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              <View style={styles.inputWrapper}>
                <View style={styles.inputIconBox}>
                  <Ionicons name="lock-closed-outline" size={17} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <CustomInput
                    placeholder="Enter your password"
                    value={form.password}
                    onChangeText={(t) => setForm((p) => ({ ...p, password: t }))}
                    label="Password"
                    secureTextEntry={!isPasswordVisible}
                  />
                </View>
                <TouchableOpacity onPress={() => setIsPasswordVisible(!isPasswordVisible)} style={styles.eyeBtn}>
                  <Ionicons name={isPasswordVisible ? "eye-off-outline" : "eye-outline"} size={20} color="#9CA3AF" />
                </TouchableOpacity>
              </View>
            </View>

            {/* ── Forgot Password button (now routes to /resetPassword) ── */}
            {/* <TouchableOpacity style={styles.forgotRow} onPress={handleForgotPassword} activeOpacity={0.7}>
              <Text style={styles.forgotTxt}>Forgot Password?</Text>
            </TouchableOpacity> */}

            <CustomButton title="Sign In" isLoading={isSubmitting} onPress={handleSignIn} />

            <View style={styles.footer}>
              <Text style={styles.footerTxt}>Don't have an account? </Text>
              <Link href="/sign-up" asChild>
                <TouchableOpacity activeOpacity={0.7}>
                  <Text style={styles.footerLink}>Register</Text>
                </TouchableOpacity>
              </Link>
            </View>

            <Animated.View style={[styles.securityRow, { transform: [{ scale: pulseAnim }] }]}>
              <View style={styles.securityIconBg}>
                <Ionicons name="shield-checkmark" size={12} color="#16A34A" />
              </View>
              <Text style={styles.securityTxt}>Your data is secure &amp; encrypted</Text>
            </Animated.View>

          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SignIn;

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: "#F0FDF4" },
  scroll: { flexGrow: 1, paddingBottom: 40 },

  card: {
    marginHorizontal: 16,
    marginTop: 10,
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

  cardHeading: { marginBottom: 16 },
  cardTitle: {
    fontSize: 26,
    fontFamily: fonts.poppinsSemiBold,
    color: "#0F172A",
    letterSpacing: 0.2,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: fonts.poppinsLight,
    color: "#6B7280",
    marginTop: 3,
  },
  divider: {
    height: 1,
    backgroundColor: "#F1F5F9",
    marginBottom: 20,
  },

  roleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 22,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    padding: 4,
  },
  roleBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 12, borderRadius: 11, overflow: "hidden",
  },
  roleBtnActive: {
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25, shadowRadius: 6, elevation: 5,
  },
  roleTxt:       { fontSize: 13, fontFamily: fonts.poppinsMedium, color: colors.primary },
  roleTxtActive: { color: "#fff" },

  inputGroup:   { gap: 2, marginBottom: 6 },
  inputWrapper: { flexDirection: "row", alignItems: "flex-end", position: "relative" },
  inputIconBox: {
    width: 36, height: 46,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primary + "10",
    borderRadius: 10, marginBottom: 18, marginRight: 8,
  },
  eyeBtn: { position: "absolute", right: 0, bottom: 20, padding: 10 },

  forgotRow: { alignSelf: "flex-end", marginBottom: 20 },
  forgotTxt: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: colors.primary },

  footer:     { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 20 },
  footerTxt:  { fontSize: 13, fontFamily: fonts.poppins, color: "#6B7280" },
  footerLink: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: colors.primary, textDecorationLine: "underline" },

  securityRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 6, marginTop: 16,
  },
  securityIconBg: {
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: "#DCFCE7", alignItems: "center", justifyContent: "center",
  },
  securityTxt: { fontSize: 11, fontFamily: fonts.poppinsLight, color: "#9CA3AF" },
});