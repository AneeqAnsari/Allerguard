
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import CustomButton from "@/components/CustomButton";
import { useRouter } from "expo-router";
import { supabase } from '@/supabase';

const ProfilePreference = () => {
  const [isScanSoundEnabled, setIsScanSoundEnabled] = React.useState(true);
  const router = useRouter();

  // Load saved preference on mount
  React.useEffect(() => {
    const loadSettings = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from('user_settings')
        .select('scan_sound')
        .eq('user_id', user.id)
        .single();
      // PGRST116 = no row yet (first time) — not a real error
      if (error && error.code !== 'PGRST116') {
        console.error('Error loading settings:', error);
        return;
      }
      if (data) setIsScanSoundEnabled(data.scan_sound);
    };
    loadSettings();
  }, []);

  // Save on toggle
  const handleToggleScanSound = async () => {
    const newValue = !isScanSoundEnabled;
    setIsScanSoundEnabled(newValue); // optimistic update
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from('user_settings')
      .upsert(
        { user_id: user.id, scan_sound: newValue, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' } // ✅ update if exists, insert if not
      );
    if (error) {
      console.error('Error saving setting:', error);
      setIsScanSoundEnabled(!newValue); // revert on failure
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#111" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.header}>Settings</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alerts & Notifications</Text>
          <View style={styles.settingRow}>
            <Text style={styles.settingText}>Scan Sound</Text>
            <View style={styles.toggleRight}>
              <CustomButton
                variant="toggle"
                isActive={isScanSoundEnabled}
                onPress={handleToggleScanSound} // ✅ fixed
              />
            </View>
          </View>
          <Text style={styles.subText}>
            Plays a sound when allergen detection completes successfully.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Settings</Text>
          <TouchableOpacity style={styles.row} onPress={() => router.push("/resetPassword")}>
            <Ionicons name="lock-closed-outline" size={22} style={styles.icon} />
            <Text style={styles.rowText}>Change Password</Text>
            <Ionicons name="chevron-forward-outline" size={18} color="#aaa" />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About & Support</Text>
          <TouchableOpacity style={styles.row} onPress={() => router.push("/privacyPolicy")}>
            <Ionicons name="document-text-outline" size={22} style={styles.icon} />
            <Text style={styles.rowText}>Privacy Policy</Text>
            <Ionicons name="chevron-forward-outline" size={18} color="#aaa" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.row} onPress={() => router.push("/termsOfService")}>
            <Ionicons name="newspaper-outline" size={22} style={styles.icon} />
            <Text style={styles.rowText}>Terms of Service</Text>
            <Ionicons name="chevron-forward-outline" size={18} color="#aaa" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.row} onPress={() => router.push("/helpCenter")}>
            <Ionicons name="help-circle-outline" size={22} style={styles.icon} />
            <Text style={styles.rowText}>Help Center</Text>
            <Ionicons name="chevron-forward-outline" size={18} color="#aaa" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.row} onPress={() => router.push("/contactSupport")}>
            <Ionicons name="mail-outline" size={22} style={styles.icon} />
            <Text style={styles.rowText}>Contact Support</Text>
            <Ionicons name="chevron-forward-outline" size={18} color="#aaa" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f7fa", paddingHorizontal: 18 },
  topBar: { flexDirection: "row", alignItems: "center", marginTop: 10, marginBottom: 10 },
  backButton: { flexDirection: "row", alignItems: "center" },
  backText: { fontSize: 16, marginLeft: 5, color: "#111" },
  header: { flex: 1, fontSize: 22, fontWeight: "700", textAlign: "center", marginRight: 28, color: "#1f2937" },
  section: { backgroundColor: "#fff", borderRadius: 14, marginVertical: 8, paddingVertical: 10, paddingHorizontal: 14, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 5, elevation: 3 },
  sectionTitle: { fontWeight: "600", fontSize: 17, marginBottom: 6, color: "#374151" },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  settingText: { fontSize: 15.5, color: "#111827" },
  toggleRight: { justifyContent: "flex-end", alignItems: "flex-end" },
  subText: { fontSize: 13, color: "#6b7280" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: "#eee" },
  icon: { marginRight: 20, color: "#4b5563" },
  rowText: { flex: 1, fontSize: 15.5, color: "#111827" },
});

export default ProfilePreference;