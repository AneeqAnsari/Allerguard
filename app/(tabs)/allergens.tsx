
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  Easing,
  Alert,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "@/supabase";
import CustomButton from "@/components/CustomButton";
import Header from "@/components/Header";
import AllergyBanner from "../AllergyBanner";
import { useAllergens } from "@/context/AllergenContext";
import { invalidateResolvedCache } from "@/lib/allergenCache";
import { Eye, X, ShieldAlert, Info, Plus, Check, Zap } from "lucide-react-native";
import { colors } from "@/constants/colors";

interface Allergen {
  allergen_id: number;
  allergy_name: string;
  summary?: string;
  severity?: string;
}

interface SelectedAllergenData {
  severity: "mild" | "moderate" | "severe";
  crossContamination: boolean;
}

const SEVERITY_META: Record<string, {
  bg: string; text: string; border: string;
  gradient: string[]; dotColor: string; label: string;
}> = {
  mild: {
    bg: "#FFFBEB", text: "#D97706", border: "#FDE68A",
    gradient: ["#FFFBEB", "#FEF3C7"], dotColor: "#FBBF24", label: "Mild",
  },
  moderate: {
    bg: "#FFF7ED", text: "#EA580C", border: "#FED7AA",
    gradient: ["#FFF7ED", "#FFEDD5"], dotColor: "#F97316", label: "Moderate",
  },
  severe: {
    bg: "#FEF2F2", text: "#DC2626", border: "#FECACA",
    gradient: ["#FEF2F2", "#FEE2E2"], dotColor: "#EF4444", label: "Severe",
  },
};

/* ─────────────────────────────────────────────
   Allergen Row — no checkbox, clean tap → modal
───────────────────────────────────────────── */
const AllergenRow = ({
  allergen, onPress, onInfoPress, delay,
}: {
  allergen: Allergen;
  onPress: () => void;
  onInfoPress: () => void;
  delay: number;
}) => {
  const rowAnim   = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(rowAnim, {
      toValue: 1, duration: 380, delay,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, []);

  const onPressIn  = () => Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(scaleAnim, { toValue: 1,    useNativeDriver: true }).start();

  const sev  = allergen.severity?.toLowerCase();
  const meta = sev ? SEVERITY_META[sev] : null;

  return (
    <Animated.View style={{
      opacity: rowAnim,
      transform: [
        { translateY: rowAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
        { scale: scaleAnim },
      ],
    }}>
      <TouchableOpacity
        style={styles.allergenRow}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        activeOpacity={1}
      >
        {/* Left accent bar */}
        <View style={[styles.rowAccent, { backgroundColor: meta?.dotColor ?? colors.primary }]} />

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.allergenName}>{allergen.allergy_name}</Text>
          {meta && (
            <View style={[styles.severityBadge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
              <View style={[styles.severityDot, { backgroundColor: meta.dotColor }]} />
              <Text style={[styles.severityBadgeText, { color: meta.text }]}>{meta.label} Risk</Text>
            </View>
          )}
        </View>

        {/* Info button */}
        <TouchableOpacity style={styles.eyeBtn} onPress={onInfoPress} activeOpacity={0.7}>
          <Eye size={14} color="#9CA3AF" strokeWidth={2.2} />
        </TouchableOpacity>

        {/* Add arrow */}
        <View style={styles.addChip}>
          <Plus size={12} color={colors.primary} strokeWidth={2.5} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

/* ─────────────────────────────────────────────
   Main Screen
───────────────────────────────────────────── */
export default function Allergens() {
  const [allergens, setAllergens]               = useState<Allergen[]>([]);
  const [loading, setLoading]                   = useState(true);
  const [modalData, setModalData]               = useState<SelectedAllergenData>({ severity: "moderate", crossContamination: true });
  const [currentAllergenId, setCurrentAllergenId] = useState<number | null>(null);
  const [modalVisible, setModalVisible]         = useState(false);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [infoAllergen, setInfoAllergen]         = useState<Allergen | null>(null);
  const [saving, setSaving]                     = useState(false);

  const { userAllergenIds, addUserAllergy } = useAllergens();
useEffect(() => {
  invalidateResolvedCache();
}, [userAllergenIds]);
  const headerAnim    = useRef(new Animated.Value(0)).current;
  const infoModalAnim = useRef(new Animated.Value(0)).current;
  const bannerAnim    = useRef(new Animated.Value(1)).current;
  const bannerShine   = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("allergens")
        .select("allergen_id, allergy_name, summary, severity")
        .order("allergy_name");
      if (error) Alert.alert("Error", "Failed to load allergens");
      else setAllergens(data || []);
      setLoading(false);
    })();

    Animated.timing(headerAnim, {
      toValue: 1, duration: 600,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();

    Animated.loop(Animated.sequence([
      Animated.timing(bannerAnim, { toValue: 1.03, duration: 4500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(bannerAnim, { toValue: 1,    duration: 4500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ])).start();

    Animated.loop(Animated.sequence([
      Animated.delay(3500),
      Animated.timing(bannerShine, { toValue: 440, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(bannerShine, { toValue: -300, duration: 0, useNativeDriver: true }),
    ])).start();
  }, []);

  /* ── Info modal ── */
  const openInfoModal = (allergen: Allergen) => {
    setInfoAllergen(allergen);
    setInfoModalVisible(true);
    infoModalAnim.setValue(0);
    Animated.spring(infoModalAnim, { toValue: 1, useNativeDriver: true, tension: 70, friction: 11 }).start();
  };
  const closeInfoModal = () => {
    Animated.timing(infoModalAnim, { toValue: 0, duration: 170, useNativeDriver: true })
      .start(() => setInfoModalVisible(false));
  };

  /* ── Configure modal — fresh defaults every open ── */
  const openConfigModal = (allergen_id: number) => {
    setCurrentAllergenId(allergen_id);
    setModalData({ severity: "moderate", crossContamination: true });
    setModalVisible(true);
  };

  const updateSeverity = (severity: SelectedAllergenData["severity"]) =>
    setModalData(prev => ({ ...prev, severity }));

  const toggleCrossContamination = () =>
    setModalData(prev => ({ ...prev, crossContamination: !prev.crossContamination }));

  const saveAllergen = async () => {
    if (currentAllergenId === null) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { Alert.alert("Not logged in"); setSaving(false); return; }

    const { severity, crossContamination } = modalData;
    const { data: upserted, error } = await supabase
      .from("user_allergies")
      .upsert({
        user_id: user.id,
        allergen_id: currentAllergenId,
        severity,
        cross_contamination: crossContamination,
      }, { onConflict: ["user_id", "allergen_id"] })
      .select(`user_allergy_id, allergen_id, severity, cross_contamination, allergens (allergen_id, allergy_name)`)
      .single();

    setSaving(false);
    if (error) { Alert.alert("Error", "Could not save allergen"); return; }
    if (upserted) { addUserAllergy(upserted as any); invalidateResolvedCache(); }
    setModalVisible(false);
    setCurrentAllergenId(null);
  };

  const allergensToShow = allergens.filter(a => !userAllergenIds.includes(a.allergen_id));
  const currentAllergen = allergens.find(a => a.allergen_id === currentAllergenId);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <Header />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner */}
        <View style={styles.bannerWrapper}>
          <Animated.View style={{ transform: [{ scale: bannerAnim }], overflow: "hidden" }}>
            <AllergyBanner imageSource={require("../images/majorallergens.webp")} opacity={0.18} />
            <Animated.View style={[styles.bannerShine, { transform: [{ translateX: bannerShine }] }]} />
          </Animated.View>
          <LinearGradient colors={["transparent", "#fff"]} style={styles.bannerFade} />
        </View>

        {/* Heading */}
        <Animated.View style={[styles.headingRow, {
          opacity: headerAnim,
          transform: [{ translateY: headerAnim.interpolate({ inputRange: [0,1], outputRange: [-14, 0] }) }],
        }]}>
          <View>
            <Text style={styles.sectionTitle}>Common Allergies</Text>
            <Text style={styles.sectionSubtitle}>
              {loading ? "Loading…" : `${allergensToShow.length} allergen${allergensToShow.length !== 1 ? "s" : ""} to add`}
            </Text>
          </View>
          {!loading && (
            <LinearGradient colors={[colors.primary + "22", colors.primary + "10"]} style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{allergensToShow.length}</Text>
            </LinearGradient>
          )}
        </Animated.View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading allergens…</Text>
          </View>
        ) : allergensToShow.length === 0 ? (
          <View style={styles.emptyContainer}>
            <LinearGradient colors={[colors.primary + "15", colors.primary + "05"]} style={styles.emptyIconBg}>
              <ShieldAlert size={30} color={colors.primary} strokeWidth={1.5} />
            </LinearGradient>
            <Text style={styles.noAllergensText}>All allergens added to your profile.</Text>
          </View>
        ) : (
          <View style={styles.allergensList}>
            {allergensToShow.map((allergen, index) => (
              <AllergenRow
                key={allergen.allergen_id}
                allergen={allergen}
                onPress={() => openConfigModal(allergen.allergen_id)}
                onInfoPress={() => openInfoModal(allergen)}
                delay={index * 35}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* ─── Configure Modal ─── */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {currentAllergen ? (
              <>
                <View style={styles.modalHandle} />

                {/* Title row */}
                <View style={styles.modalTitleRow}>
                  <Text style={styles.modalTitle}>Add Allergen</Text>
                  <TouchableOpacity style={styles.modalCloseBtn} onPress={() => { invalidateResolvedCache(); setModalVisible(false); }}>
                    <X size={15} color="#6B7280" strokeWidth={2.5} />
                  </TouchableOpacity>
                </View>

                {/* Allergen pill */}
                <LinearGradient
                  colors={[colors.primary + "14", colors.primary + "07"]}
                  style={styles.allergenNamePill}
                >
                  <ShieldAlert size={15} color={colors.primary} strokeWidth={2} />
                  <Text style={styles.selectedAllergenName}>{currentAllergen.allergy_name}</Text>
                </LinearGradient>

                {/* Severity */}
                <Text style={styles.sectionLabel}>Reaction Severity</Text>
                {([
                  { label: "Mild",     value: "mild",     color: "#FBBF24", desc: "Minor discomfort",    g: ["#FFFCE8","#FEF3C7"] as [string,string] },
                  { label: "Moderate", value: "moderate", color: "#F97316", desc: "Noticeable symptoms", g: ["#FFF4E8","#FFEDD5"] as [string,string] },
                  { label: "Severe",   value: "severe",   color: "#EF4444", desc: "Life-threatening",    g: ["#FFF2F2","#FEE2E2"] as [string,string] },
                ] as const).map(({ label, value, color, desc, g }) => {
                  const selected = modalData.severity === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      style={[styles.severityCard, selected && { borderColor: color }]}
                      onPress={() => updateSeverity(value)}
                      activeOpacity={0.75}
                    >
                      {selected && (
                        <LinearGradient colors={g} style={StyleSheet.absoluteFill} borderRadius={12} />
                      )}
                      <View style={[styles.severityColorBar, { backgroundColor: color }]} />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.severityLabel, { color: selected ? color : "#374151" }]}>{label}</Text>
                        <Text style={styles.severityDesc}>{desc}</Text>
                      </View>
                      <View style={[
                        styles.severityRadio,
                        selected && { backgroundColor: color, borderColor: color },
                      ]}>
                        {selected && <Check size={10} color="#fff" strokeWidth={3} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {/* Cross contamination */}
                <View style={styles.crossRow}>
                  <View style={styles.crossRowLeft}>
                    <Zap size={14} color="#6B7280" strokeWidth={2} />
                    <View style={{ marginLeft: 10 }}>
                      <Text style={styles.crossLabel}>Cross-Contamination Alerts</Text>
                      <Text style={styles.crossSub}>Warn for "may contain" traces</Text>
                    </View>
                      <CustomButton
                    variant="toggle"
                   style={{ marginLeft: 25 }}
                    isActive={modalData.crossContamination}
                    onPress={toggleCrossContamination}
                  />
                  </View>
                
                </View>

                {/* Buttons */}
                <View style={styles.modalBtnRow}>
                  <TouchableOpacity
                    style={[styles.cancelBtn]}
                    onPress={() => setModalVisible(false)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                    onPress={saveAllergen}
                    disabled={saving}
                    activeOpacity={0.85}
                  >
                    <LinearGradient colors={["#047857", "#059669"]} style={styles.saveBtnGrad} borderRadius={12}>
                      {saving ? (
                        <Text style={styles.saveBtnText}>Saving…</Text>
                      ) : (
                        <>
                          <Check size={14} color="#fff" strokeWidth={2.5} />
                          <Text style={styles.saveBtnText}>Save Allergen</Text>
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* ─── Info Modal ─── */}
      <Modal
        visible={infoModalVisible}
        animationType="none"
        transparent
        onRequestClose={closeInfoModal}
      >
        <View style={styles.infoOverlay}>
          <Animated.View style={[styles.infoModal, {
            opacity: infoModalAnim,
            transform: [{ scale: infoModalAnim.interpolate({ inputRange: [0,1], outputRange: [0.87,1] }) }],
          }]}>
            {infoAllergen && (() => {
              const sev  = infoAllergen.severity?.toLowerCase();
              const meta = sev ? SEVERITY_META[sev] : null;
              return (
                <>
                  <LinearGradient
                    colors={meta ? meta.gradient as [string,string] : ["#F0FDF4","#DCFCE7"]}
                    style={styles.infoTopBand}
                  >
                    <View style={[styles.infoIconRing, {
                      borderColor: meta?.border ?? "#BBF7D0",
                      backgroundColor: "#fff",
                    }]}>
                      <ShieldAlert size={24} color={meta?.text ?? "#047857"} strokeWidth={1.8} />
                    </View>
                    <TouchableOpacity style={styles.infoClose} onPress={closeInfoModal} activeOpacity={0.7}>
                      <X size={14} color="#9CA3AF" strokeWidth={2.5} />
                    </TouchableOpacity>
                  </LinearGradient>

                  <View style={styles.infoBody}>
                    <Text style={styles.infoName}>{infoAllergen.allergy_name}</Text>
                    {meta && (
                      <View style={[styles.infoChip, { backgroundColor: meta.bg, borderColor: meta.border }]}>
                        <View style={[styles.infoChipDot, { backgroundColor: meta.dotColor }]} />
                        <Text style={[styles.infoChipText, { color: meta.text }]}>{meta.label} Risk</Text>
                      </View>
                    )}

                    <View style={styles.infoDivider} />

                    <View style={styles.infoSummaryCard}>
                      <View style={styles.infoSummaryLabel}>
                        <Info size={11} color="#9CA3AF" strokeWidth={2} />
                        <Text style={styles.infoSummaryLabelText}>About this allergen</Text>
                      </View>
                      <Text style={styles.infoSummaryText}>
                        {infoAllergen.summary?.trim()
                          ? infoAllergen.summary
                          : "No additional details available for this allergen."}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.infoAddBtn}
                      onPress={() => { closeInfoModal(); setTimeout(() => openConfigModal(infoAllergen.allergen_id), 200); }}
                      activeOpacity={0.85}
                    >
                      <LinearGradient colors={["#047857","#059669"]} style={styles.infoAddGrad} borderRadius={12}>
                        <Plus size={14} color="#fff" strokeWidth={2.5} />
                        <Text style={styles.infoAddText}>Add to My Profile</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea:   { flex: 1, backgroundColor: "#fff" },
  scrollView: { paddingHorizontal: 18 },

  bannerWrapper: { position: "relative", marginHorizontal: -18, marginBottom: 6 },
  bannerShine: {
    position: "absolute", top: 0, bottom: 0, width: 100,
    backgroundColor: "rgba(255,255,255,0.18)",
    transform: [{ skewX: "-12deg" }],
  },
  bannerFade: { position: "absolute", bottom: 0, left: 0, right: 0, height: 44 },

  headingRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", marginBottom: 18, marginTop: 2,
  },
  sectionTitle:    { fontSize: 19, fontWeight: "800", color: "#111827", letterSpacing: 0.1 },
  sectionSubtitle: { fontSize: 12, color: "#9CA3AF", marginTop: 3, fontWeight: "500" },
  countBadge: {
    minWidth: 38, height: 38, borderRadius: 19,
    justifyContent: "center", alignItems: "center", paddingHorizontal: 13,
  },
  countBadgeText: { fontSize: 15, fontWeight: "800", color: colors.primary },

  loadingContainer: { alignItems: "center", paddingVertical: 36 },
  loadingText:      { color: "#9CA3AF", fontSize: 14, fontStyle: "italic" },
  emptyContainer:   { alignItems: "center", paddingVertical: 40, gap: 14 },
  emptyIconBg: {
    width: 76, height: 76, borderRadius: 38,
    alignItems: "center", justifyContent: "center",
  },
  noAllergensText:  { color: "#6B7280", fontStyle: "italic", fontSize: 13, textAlign: "center" },

  allergensList: { gap: 9, marginBottom: 24 },

  allergenRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#FAFAFA",
    borderRadius: 16, borderWidth: 1.5, borderColor: "#F0F0F0",
    paddingVertical: 13, paddingRight: 12, paddingLeft: 0,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
    overflow: "hidden",
  },
  rowAccent: { width: 4, height: "100%", borderRadius: 2, marginLeft: 0, marginRight: 0 },
  allergenName: { fontSize: 13.5, color: "#1F2937", fontWeight: "700", marginBottom: 3 },
  severityBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 20, borderWidth: 1,
  },
  severityDot: { width: 5, height: 5, borderRadius: 2.5 },
  severityBadgeText: { fontSize: 10, fontWeight: "700" },

  eyeBtn: {
    width: 32, height: 32, borderRadius: 9,
    backgroundColor: "#F3F4F6",
    justifyContent: "center", alignItems: "center", marginLeft: 6,
  },
  addChip: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: colors.primary + "14",
    justifyContent: "center", alignItems: "center", marginLeft: 6,
  },

  // ── Configure Modal ──
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    marginBottom: 130, 
    marginHorizontal: 18,
  },
  modalContent: {
    backgroundColor: "#fff", borderRadius: 24, overflow: "hidden",
    padding: 20, paddingTop: 10, paddingBottom: 26,
    shadowColor: "#000", shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.12, shadowRadius: 24, elevation: 12,
  },
  modalHandle: {
    width: 30, height: 4, borderRadius: 2,
    backgroundColor: "#E5E7EB", alignSelf: "center", marginBottom: 20,
  },
  modalTitleRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", marginBottom: 14,
  },
  modalTitle:    { fontSize: 20, fontWeight: "800", color: "#111827" },
  modalCloseBtn: {
    width: 30, height: 30, borderRadius: 9,
    backgroundColor: "#F3F4F6",
    alignItems: "center", justifyContent: "center",
  },

  allergenNamePill: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingVertical: 11,
    borderRadius: 12, marginBottom: 20,
  },
  selectedAllergenName: { fontWeight: "700", fontSize: 14, color: colors.primary },

  sectionLabel: {
    fontWeight: "700", fontSize: 12, color: "#9CA3AF",
    textTransform: "uppercase", letterSpacing: 0.9, marginBottom: 10,
  },

  severityCard: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 13, paddingHorizontal: 14,
    borderWidth: 1.5, borderColor: "#EFEFEF",
    borderRadius: 12, marginBottom: 8, overflow: "hidden",
    backgroundColor: "#fff",
  },
  severityColorBar: { width: 4, height: 32, borderRadius: 2 },
  severityLabel:    { fontSize: 13.5, fontWeight: "700" },
  severityDesc:     { fontSize: 11, color: "#9CA3AF", marginTop: 1 },
  severityRadio: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: "#D1D5DB",
    alignItems: "center", justifyContent: "center",
    backgroundColor: "#fff",
  },

  crossRow: {
    flexDirection: "row",  justifyContent: "space-between",
    backgroundColor: "#F9FAFB", borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 12,
    borderWidth: 1, borderColor: "#F0F0F0", marginTop: 10,
  },
  crossRowLeft:  { flexDirection: "row", alignItems: "center", flex: 1 },
  crossLabel:    { fontWeight: "700", fontSize: 13, color: "#374151" },
  crossSub:      { fontSize: 11, color: "#9CA3AF", marginTop: 1 },

  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  cancelBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 12,
    backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center",
  },
  cancelBtnText: { fontWeight: "700", fontSize: 14, color: "#6B7280" },
  saveBtn:       { flex: 1.6, borderRadius: 12, overflow: "hidden" },
  saveBtnGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 7, paddingVertical: 14,
  },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  // ── Info Modal ──
  infoOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.48)",
    justifyContent: "center", alignItems: "center", padding: 22,
  },
  infoModal: {
    width: "100%", backgroundColor: "#fff",
    borderRadius: 24, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.22, shadowRadius: 24, elevation: 14,
  },
  infoTopBand: {
    height: 80, alignItems: "center", justifyContent: "center",
    position: "relative",
  },
  infoIconRing: {
    width: 56, height: 56, borderRadius: 28,
    borderWidth: 2, alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.08, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8,
  },
  infoClose: {
    position: "absolute", top: 12, right: 12,
    width: 30, height: 30, borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center", justifyContent: "center",
  },

  infoBody: { padding: 22, paddingTop: 16 },
  infoName: { fontSize: 18, fontWeight: "800", color: "#111827", textAlign: "center", marginBottom: 8 },
  infoChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    alignSelf: "center", paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1, marginBottom: 4,
  },
  infoChipDot:  { width: 6, height: 6, borderRadius: 3 },
  infoChipText: { fontSize: 11, fontWeight: "700" },

  infoDivider: { height: 1, backgroundColor: "#F3F4F6", marginVertical: 16 },

  infoSummaryCard: {
    backgroundColor: "#F9FAFB", borderRadius: 12,
    padding: 15, borderWidth: 1, borderColor: "#F0F0F0", marginBottom: 18,
  },
  infoSummaryLabel: {
    flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 8,
  },
  infoSummaryLabelText: {
    fontSize: 10, fontWeight: "800", color: "#9CA3AF",
    textTransform: "uppercase", letterSpacing: 0.9,
  },
  infoSummaryText: { fontSize: 13, color: "#374151", lineHeight: 21 },

  infoAddBtn: { borderRadius: 12, overflow: "hidden" },
  infoAddGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 7, paddingVertical: 14,
  },
  infoAddText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});