import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  ScrollView,
  StyleSheet,
  Alert,
  TouchableOpacity,
  Modal,
  FlatList,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import CustomButton from "@/components/CustomButton";
import { supabase } from "../supabase";

const COUNTRY_CODE = "+92";
const PHONE_DIGITS = 10;

const PAKISTAN_CITIES = [
  "Karachi", "Lahore", "Faisalabad", "Rawalpindi", "Multan",
  "Hyderabad", "Islamabad", "Peshawar", "Quetta", "Gujranwala",
  "Sialkot", "Sargodha", "Bahawalpur", "Mardan", "Sukkur", "Mirpur Khas",
];

const PAKISTAN_AREAS_BY_CITY: Record<string, string[]> = {
  Karachi: ["Clifton", "DHA", "Gulshan-e-Iqbal", "North Nazimabad", "Saddar", "Malir", "Korangi", "Landhi", "Gulistan-e-Johar", "PECHS", "Bahria Town Karachi", "Scheme 33", "Nazimabad", "Federal B Area"],
  Lahore: ["Gulberg", "DHA Lahore", "Johar Town", "Model Town", "Iqbal Town", "Faisal Town", "Bahria Town Lahore", "Cantt", "Garden Town", "Wapda Town", "Allama Iqbal Town", "Township", "Shadman", "Anarkali"],
  Islamabad: ["F-6", "F-7", "F-8", "F-10", "F-11", "G-6", "G-7", "G-8", "G-9", "G-10", "G-11", "G-13", "I-8", "I-9", "I-10", "Blue Area", "Bahria Town Islamabad"],
  Rawalpindi: ["Satellite Town", "Saddar Rawalpindi", "Chaklala", "Westridge", "Bahria Town Rawalpindi", "PWD", "Commercial Market"],
  Faisalabad: ["People's Colony", "Gulberg Faisalabad", "D Ground", "Samanabad", "Madina Town", "Amin Town", "Susan Road"],
  Multan: ["Cantt Multan", "Gulgasht Colony", "Bosan Road", "New Multan", "Shah Rukn-e-Alam Colony"],
  Hyderabad: ["Latifabad", "Qasimabad", "Civil Lines Hyderabad"],
  Peshawar: ["Peshawar Cantt", "University Town Peshawar", "Hayatabad"],
  Quetta: ["Quetta Cantt", "Jinnah Town Quetta"],
  Gujranwala: ["Satellite Town Gujranwala", "Civil Lines"],
  Sialkot: ["Model Town Sialkot"],
  Sargodha: ["Sargodha Cantt"],
  Bahawalpur: ["Bahawalpur Cantt"],
  Mardan: ["Mardan Cantt"],
  Sukkur: ["Sukkur City"],
  "Mirpur Khas": ["Mirpur Khas City"],
};

const sanitizePhoneDigits = (value: string): string => {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("92") && digits.length > PHONE_DIGITS) {
    return digits.slice(2, 2 + PHONE_DIGITS);
  }
  return digits.slice(0, PHONE_DIGITS);
};

const formatPhoneNumber = (digits: string): string => `${COUNTRY_CODE}${digits}`;

const getPhoneDigits = (value: unknown): string => {
  const raw = String(value ?? "").trim();
  if (!raw || raw === "null" || raw === "undefined") return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= PHONE_DIGITS) return digits.slice(-PHONE_DIGITS);
  return digits;
};

export default function ProfileSetup() {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("https://cdn-icons-png.flaticon.com/512/149/149071.png");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [phoneNo, setPhoneNo] = useState("");
  const [loading, setLoading] = useState(false);
  const [cityModalVisible, setCityModalVisible] = useState(false);
  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areaSearchText, setAreaSearchText] = useState("");

  /* ---------------- LOAD PROFILE ---------------- */
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from("users")
          .select("name, avatar_url, city, area, phone_no")
          .eq("user_id", user.id)
          .single();

        if (error) {
          console.error("Failed to load profile:", error);
          Alert.alert("Error", "Failed to load profile.");
          return;
        }

        const metadata = user.user_metadata ?? {};

        setName(data.name ?? metadata.name ?? "");
        setAvatar(data.avatar_url ?? "https://cdn-icons-png.flaticon.com/512/149/149071.png");
        setCity(data.city ?? metadata.city ?? "");
        setArea(data.area ?? metadata.area ?? "");
        setPhoneNo(getPhoneDigits(String(data.phone_no ?? metadata.phone_no ?? "")));
      } catch (err) {
        console.error("loadProfile error:", err);
      }
    };

    loadProfile();
  }, []);

  /* ---------------- SAVE PROFILE ---------------- */
  const handleSaveProfile = async () => {
    try {
      setLoading(true);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw new Error("Auth error: " + userError.message);
      if (!user) throw new Error("Not logged in.");

      const trimmedName   = name.trim();
      const trimmedCity   = city.trim();
      const trimmedArea   = area.trim();
      const phoneDigits   = sanitizePhoneDigits(phoneNo);
      const metadataPhone = formatPhoneNumber(phoneDigits);

      if (!trimmedName)                        throw new Error("Please enter your full name.");
      if (!trimmedCity)                        throw new Error("Please select your city.");
      if (!trimmedArea)                        throw new Error("Please select your area.");
      if (phoneDigits.length !== PHONE_DIGITS) throw new Error("Enter a valid 10-digit phone number.");

      // Update DB — no email field at all
      const { data: updatedRows, error: dbError } = await supabase
        .from("users")
        .update({
          name:       trimmedName,
          avatar_url: avatar,
          city:       trimmedCity,
          area:       trimmedArea,
          phone_no:   metadataPhone,
        })
        .eq("user_id", user.id)
        .select();

      if (dbError) throw new Error("DB error: " + dbError.message);
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error("Profile not saved — no matching user found.");
      }

      // Sync auth metadata — no email, no verification trigger
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          ...(user.user_metadata ?? {}),
          name:     trimmedName,
          city:     trimmedCity,
          area:     trimmedArea,
          phone_no: metadataPhone,
        },
      });
      if (authError) console.warn("Auth metadata update failed:", authError.message);

      setName(trimmedName);
      setCity(trimmedCity);
      setArea(trimmedArea);
      setPhoneNo(phoneDigits);

      Alert.alert("Success ✅", "Profile updated successfully.");

    } catch (err) {
      console.error("Save failed:", err);
      Alert.alert("Error", err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- RENDER ---------------- */
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image source={{ uri: avatar }} style={styles.avatar} />

      <Text style={styles.label}>Full Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Enter full name"
        placeholderTextColor="#9CA3AF"
      />

      <Text style={styles.label}>Phone Number</Text>
      <View style={styles.phoneRow}>
        <View style={styles.phoneCodeBox}>
          <Text style={styles.phoneCodeText}>{COUNTRY_CODE}</Text>
        </View>
        <TextInput
          style={[styles.input, styles.phoneInput]}
          value={phoneNo}
          onChangeText={(text) => setPhoneNo(sanitizePhoneDigits(text))}
          keyboardType="number-pad"
          placeholder="XXXXXXXXXX"
          placeholderTextColor="#9CA3AF"
          maxLength={PHONE_DIGITS}
        />
      </View>

      <Text style={styles.label}>City</Text>
      <TouchableOpacity
        style={styles.citySelector}
        onPress={() => setCityModalVisible(true)}
        activeOpacity={0.7}
      >
        <Text style={[styles.citySelectorText, !city && styles.placeholderText]}>
          {city || "Select your city"}
        </Text>
        <Ionicons name="chevron-down" size={20} color="#4F7EF7" />
      </TouchableOpacity>

      <Modal
        visible={cityModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setCityModalVisible(false)}
      >
        <View style={styles.dropdownModalOverlay}>
          <View style={styles.dropdownModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Your City</Text>
              <TouchableOpacity
                onPress={() => setCityModalVisible(false)}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={PAKISTAN_CITIES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.cityItem}
                  onPress={() => {
                    setCity(item);
                    setArea("");
                    setCityModalVisible(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cityItemText}>{item}</Text>
                  {city === item && <Ionicons name="checkmark" size={20} color="#4F7EF7" />}
                </TouchableOpacity>
              )}
              scrollEnabled={true}
            />
          </View>
        </View>
      </Modal>

      <Text style={styles.label}>Area</Text>
      <TouchableOpacity
        style={styles.pickerContainer}
        onPress={() => setAreaModalVisible(true)}
        activeOpacity={0.7}
      >
        <Text style={[styles.pickerText, !area && styles.placeholderText]}>
          {area || "Select area/town"}
        </Text>
        <Ionicons name="chevron-down" size={20} color="#111827" />
      </TouchableOpacity>

      <Modal
        transparent={true}
        visible={areaModalVisible}
        onRequestClose={() => { setAreaModalVisible(false); setAreaSearchText(""); }}
        animationType="fade"
      >
        <View style={styles.dropdownModalOverlay}>
          <View style={styles.dropdownModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Area/Town</Text>
              <TouchableOpacity
                onPress={() => { setAreaModalVisible(false); setAreaSearchText(""); }}
                style={styles.modalCloseButton}
              >
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search area/town"
              placeholderTextColor="#9CA3AF"
              value={areaSearchText}
              onChangeText={setAreaSearchText}
            />
            <FlatList
              data={(PAKISTAN_AREAS_BY_CITY[city] || []).filter((a) =>
                a.toLowerCase().includes(areaSearchText.toLowerCase())
              )}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setArea(item);
                    setAreaModalVisible(false);
                    setAreaSearchText("");
                  }}
                  style={styles.cityItem}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cityItemText}>{item}</Text>
                  {area === item && <Ionicons name="checkmark" size={20} color="#4F7EF7" />}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyListText}>
                  {city ? "No areas found" : "Select a city first"}
                </Text>
              }
            />
          </View>
        </View>
      </Modal>

      <CustomButton
        title={loading ? "Saving..." : "Save Profile"}
        onPress={handleSaveProfile}
        disabled={loading}
        style={styles.saveBtn}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 50,
    backgroundColor: "#fff",
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignSelf: "center",
    marginVertical: 30,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 6,
    color: "#111827",
  },
  input: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    fontSize: 16,
    color: "#111827",
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  phoneCodeBox: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: "#F9FAFB",
  },
  phoneCodeText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  phoneInput: {
    flex: 1,
    marginBottom: 0,
  },
  saveBtn: {
    marginTop: 10,
  },
  citySelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#F9FAFB",
    marginBottom: 16,
  },
  citySelectorText: {
    fontSize: 16,
    color: "#111827",
  },
  pickerContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#F9FAFB",
    marginBottom: 16,
  },
  pickerText: {
    fontSize: 16,
    color: "#111827",
  },
  placeholderText: {
    color: "#9CA3AF",
  },
  dropdownModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    justifyContent: "flex-end",
  },
  dropdownModalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: "60%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  modalCloseButton: {
    padding: 4,
  },
  cityItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  cityItemText: {
    fontSize: 16,
    color: "#111827",
  },
  searchInput: {
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111827",
    backgroundColor: "#fff",
  },
  emptyListText: {
    textAlign: "center",
    paddingVertical: 20,
    fontSize: 15,
    color: "#9CA3AF",
  },
});