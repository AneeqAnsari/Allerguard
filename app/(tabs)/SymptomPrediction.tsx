import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  FlatList,
  TextInput,
  Modal,
  Dimensions,
  PixelRatio,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";

import CustomButton from "../../components/CustomButton";
import BookUrgentConsultationModal from "../../components/BookUrgentConsultationModal";
import ExplanationModal from "../../components/ExplanationModal";
import {
  predictAllergies,
  fetchSymptomsForChips,
  fetchFoodsForChips,
  fetchAllAllergenNames,
  fetchSymptomsForAllergen,
  generateAllergenExplanation,
  PredictionResult,
  AllergenSymptomProfile,
  ExplanationData,
} from "../../lib/allergenPrediction";
import {
  COMMON_SYMPTOMS,
  COMMON_FOODS,
} from "../../constants/commonAllergyData";
import { colors, fonts } from "../../constants/colors";
import Header from "@/components/Header";


const { width: SW } = Dimensions.get("window");
const scale = SW / 390; 
const rs = (size: number) =>
  Math.round(PixelRatio.roundToNearestPixel(size * scale));


const CONFIDENCE_CONFIG = {
  high: {
    color: "#16a34a",
    bg: "#dcfce7",
    label: "High Confidence",
    icon: "checkmark-circle",
  },
  medium: {
    color: "#d97706",
    bg: "#fef9c3",
    label: "Moderate Confidence",
    icon: "alert-circle",
  },
  low: {
    color: "#dc2626",
    bg: "#fee2e2",
    label: "Low Confidence",
    icon: "information-circle",
  },
  none: {
    color: "#6b7280",
    bg: "#f3f4f6",
    label: "No Match",
    icon: "close-circle",
  },
};
const SEVERITY_COLORS = {
  mild: "#16a34a",
  moderate: "#d97706",
  severe: "#dc2626",
};

type AnalysisMode = "known-allergy" | "symptoms-foods";


interface DropdownModalProps {
  visible: boolean;
  title: string;
  items: string[];
  selected: string[];
  onToggle: (item: string) => void;
  onClose: () => void;
  icon: string;
  singleSelect?: boolean;
}

function DropdownModal({
  visible,
  title,
  items,
  selected,
  onToggle,
  onClose,
  icon,
  singleSelect = false,
}: DropdownModalProps) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () => items.filter((i) => i.toLowerCase().includes(query.toLowerCase())),
    [items, query],
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={dd.overlay}>
        <View style={dd.sheet}>
          <View style={dd.handle} />
          <View style={dd.header}>
            <Ionicons name={icon as any} size={rs(20)} color={colors.primary} />
            <Text style={dd.headerTitle}>{title}</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={rs(22)} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <View style={dd.searchRow}>
            <Ionicons name="search" size={rs(16)} color="#9ca3af" />
            <TextInput
              style={dd.searchInput}
              placeholder={`Search ${title.toLowerCase()}…`}
              placeholderTextColor="#9ca3af"
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery("")}>
                <Ionicons name="close-circle" size={rs(16)} color="#9ca3af" />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item}
            contentContainerStyle={{ paddingBottom: rs(24) }}
            ItemSeparatorComponent={() => <View style={dd.separator} />}
            renderItem={({ item }) => {
              const isSelected = selected.includes(item);
              return (
                <TouchableOpacity
                  style={[dd.row, isSelected && dd.rowSelected]}
                  onPress={() => {
                    onToggle(item);
                    if (singleSelect) onClose();
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[dd.rowText, isSelected && dd.rowTextSelected]}>
                    {item}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={rs(18)}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <Text style={dd.empty}>No results for "{query}"</Text>
            }
          />

          {!singleSelect && (
            <TouchableOpacity style={dd.doneBtn} onPress={onClose}>
              <Text style={dd.doneBtnText}>
                Done ({selected.length} selected)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}


export default function SymptomPrediction() {
  const [extraSymptoms, setExtraSymptoms] = useState<string[]>([]);
  const [extraFoods, setExtraFoods] = useState<string[]>([]);
  const [chipsLoading, setChipsLoading] = useState(true);
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode | null>(null);

  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [selectedFoods, setSelectedFoods] = useState<string[]>([]);

  const [symptomDropdownOpen, setSymptomDropdownOpen] = useState(false);
  const [foodDropdownOpen, setFoodDropdownOpen] = useState(false);
  const [allergenDropdownOpen, setAllergenDropdownOpen] = useState(false);

  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [urgentModalVisible, setUrgentModalVisible] = useState(false);

  const [allergenNames, setAllergenNames] = useState<string[]>([]);
  const [selectedAllergen, setSelectedAllergen] = useState<string | null>(null);
  const [symptomProfile, setSymptomProfile] =
    useState<AllergenSymptomProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [validationError, setValidationError] = useState<string | null>(null);

  const [explanationModalVisible, setExplanationModalVisible] = useState(false);
  const [selectedExplanation, setSelectedExplanation] =
    useState<ExplanationData | null>(null);
  const [showFoodExplanation, setShowFoodExplanation] = useState(false);

  const handleModeSelect = useCallback((mode: AnalysisMode) => {
    setAnalysisMode(mode);
    setResult(null);
    setValidationError(null);
    setSymptomProfile(null);
  }, []);

  const handleModeBack = useCallback(() => {
    setAnalysisMode(null);
    setResult(null);
    setValidationError(null);
    setSymptomProfile(null);
  }, []);

  useEffect(() => {
    if (result && !result.top_allergen) {
      console.log(
        "[SymptomPrediction] Not an allergic condition:",
        result.recommendation ?? "No recommendation",
      );
      setValidationError(null);
    }
  }, [result]);

  useEffect(() => {
    if (!loading) {
      setAnalysisStep(0);
      return;
    }
    const timer = setTimeout(() => {
      setAnalysisStep(1);
    }, 2000);
    return () => clearTimeout(timer);
  }, [loading]);

  /* ── Load DB extras + allergen names on mount ── */
  useEffect(() => {
    console.log(
      "[SymptomPrediction] Component mounted — loading chips + allergen names",
    );
    (async () => {
      try {
        const [dbSyms, dbFoods, dbAllergens] = await Promise.all([
          fetchSymptomsForChips(),
          fetchFoodsForChips(),
          fetchAllAllergenNames(),
        ]);

        const commonSymSet = new Set(
          COMMON_SYMPTOMS.map((s) => s.toLowerCase()),
        );
        const commonFdSet = new Set(COMMON_FOODS.map((f) => f.toLowerCase()));

        const filteredSyms = dbSyms.filter(
          (s) => !commonSymSet.has(s.toLowerCase()),
        );
        const filteredFoods = dbFoods.filter(
          (f) => !commonFdSet.has(f.toLowerCase()),
        );

        console.log(`[Chips] COMMON_SYMPTOMS count: ${COMMON_SYMPTOMS.length}`);
        console.log(`[Chips] COMMON_FOODS count:    ${COMMON_FOODS.length}`);
        console.log(
          `[Chips] Extra symptoms from DB (not in common list): ${filteredSyms.length}`,
          filteredSyms,
        );
        console.log(
          `[Chips] Extra foods from DB (not in common list):    ${filteredFoods.length}`,
          filteredFoods,
        );
        console.log(
          `[Chips] Allergen names loaded: ${dbAllergens.length}`,
          dbAllergens,
        );

        setExtraSymptoms(filteredSyms);
        setExtraFoods(filteredFoods);
        setAllergenNames(dbAllergens);
      } catch (e) {
        console.warn("[SymptomPrediction] Failed to load DB extras:", e);
      } finally {
        setChipsLoading(false);
      }
    })();
  }, []);

  /* ── Symptom helpers ── */
  const toggleSymptom = useCallback((name: string) => {
    setSelectedSymptoms((prev) => {
      const next = prev.includes(name)
        ? prev.filter((s) => s !== name)
        : [...prev, name];
      console.log(`[Toggle Symptom] "${name}" → selected symptoms now:`, next);
      return next;
    });
    setValidationError(null);
  }, []);

  /* ── Food helpers ── */
  const toggleFood = useCallback((food: string) => {
    setSelectedFoods((prev) => {
      const next = prev.includes(food)
        ? prev.filter((f) => f !== food)
        : [...prev, food];
      console.log(`[Toggle Food] "${food}" → selected foods now:`, next);
      return next;
    });
    setValidationError(null);
  }, []);

  /* ── Analyze ── */
  const handleAnalyze = async () => {
    console.log("\n▶▶▶ ANALYZE BUTTON PRESSED");
    console.log("[handleAnalyze] selectedSymptoms:", selectedSymptoms);
    console.log("[handleAnalyze] selectedFoods:   ", selectedFoods);

    if (selectedSymptoms.length === 0 && selectedFoods.length === 0) {
      console.warn("[handleAnalyze] Validation failed: nothing selected");
      setValidationError(
        "Please select at least one symptom and one food to analyze.",
      );
      return;
    }
    if (selectedSymptoms.length === 0) {
      console.warn("[handleAnalyze] Validation failed: no symptoms selected");
      setValidationError("Please select at least one symptom.");
      return;
    }
    if (selectedFoods.length === 0) {
      console.warn("[handleAnalyze] Validation failed: no foods selected");
      setValidationError(
        "Please select at least one food you recently consumed.",
      );
      return;
    }

    setValidationError(null);
    setLoading(true);
    setAnalysisStep(0);
    setResult(null);

    const startTime = Date.now();

    try {
      const raw = await predictAllergies(
        selectedSymptoms.map((name) => ({ name })),
        selectedFoods,
      );

      const elapsed = Date.now() - startTime;
      console.log(
        `\n[handleAnalyze] predictAllergies completed in ${elapsed}ms`,
      );
      console.log("[handleAnalyze] RAW RESULT:", JSON.stringify(raw, null, 2));

      if (raw.top_allergen) {
        console.log("\n✅ PREDICTION SUCCESS");
        console.log(`   Allergen   : ${raw.top_allergen.allergen_name}`);
        console.log(`   Probability: ${raw.top_allergen.probability}%`);
        console.log(`   Confidence : ${raw.confidence}`);
        console.log(`   Sym matches: ${raw.top_allergen.symptom_matches}`);
        console.log(`   Food matches: ${raw.top_allergen.food_matches}`);
        console.log(`   Matched symptoms:`, raw.top_allergen.matched_symptoms);
        console.log(`   Matched foods:   `, raw.top_allergen.matched_foods);
        console.log(
          `   Cross-reactive:  `,
          raw.top_allergen.cross_reactive_with,
        );
        console.log(`   Alerts:          `, raw.cross_reactivity_alerts);
        console.log(`   Unknown foods:   `, raw.unknown_foods);
      } else {
        console.warn("\n⚠️  NO MATCH RETURNED");
        console.warn("   Recommendation:", raw.recommendation);
        console.warn("   Unknown foods: ", raw.unknown_foods);
        console.warn(
          "   → Check allergenPrediction logs above for where matching failed",
        );
      }

      setResult(raw);
    } catch (e: any) {
      console.warn("[handleAnalyze] ❌ EXCEPTION during predictAllergies:", e);
      console.warn("   Message:", e?.message);
      console.warn("   Stack:  ", e?.stack);
    } finally {
      setLoading(false);
      setSelectedSymptoms([]);
      setSelectedFoods([]);
    }
  };

  /* ── Derived ── */
  const canAnalyze = selectedSymptoms.length > 0 && selectedFoods.length > 0;
  const conf = result ? CONFIDENCE_CONFIG[result.confidence] : null;
  const topAllergen = result?.top_allergen ?? null;

  const extraSymptomsSelectedCount = selectedSymptoms.filter(
    (s) => !COMMON_SYMPTOMS.includes(s),
  ).length;
  const extraFoodsSelectedCount = selectedFoods.filter(
    (f) => !COMMON_FOODS.includes(f),
  ).length;

 
  return (
    <SafeAreaView style={styles.safe}>
      <View>
        <Header />
      </View>
      <StatusBar barStyle="dark-content" backgroundColor="#f9fafb" />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {!analysisMode ? (
          <>
            <LinearGradient
              colors={["#ffffff", "#f4fbf7", "#eefbf2"]}
              style={styles.modeHero}
            >
              <View style={styles.modeEyebrow}>
                <Ionicons name="sparkles" size={rs(14)} color={colors.primary} />
                <Text style={styles.modeEyebrowText}>
                  Personalized allergy analysis
                </Text>
              </View>
              <Text style={styles.modeTitle}>How would you like to begin?</Text>
              <Text style={styles.modeSubtitle}>
                Start with the path that best matches what you already know. You
                can switch anytime.
              </Text>
            </LinearGradient>

            <View style={styles.modeGrid}>
              <TouchableOpacity
                style={[styles.modeCard, styles.modeCardKnown]}
                onPress={() => handleModeSelect("known-allergy")}
                activeOpacity={0.85}
              >
                <View style={styles.modeCardTopRow}>
                  <LinearGradient
                    colors={["#dcfce7", "#bbf7d0"]}
                    style={styles.modeIconBubble}
                  >
                    <Ionicons
                      name="search-circle-outline"
                      size={rs(24)}
                      color="#166534"
                    />
                  </LinearGradient>
                  <Text style={styles.modeCardTitle}>
                    Already aware of your allergies?
                  </Text>
                </View>
                <Text style={styles.modeCardText}>
                  Enter your allergy to predict possible symptoms you may
                  experience..
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeCard, styles.modeCardExplore]}
                onPress={() => handleModeSelect("symptoms-foods")}
                activeOpacity={0.85}
              >
                <View style={styles.modeCardTopRow}>
                  <LinearGradient
                    colors={["#dbeafe", "#bfdbfe"]}
                    style={styles.modeIconBubble}
                  >
                    <Ionicons
                      name="nutrition-outline"
                      size={rs(24)}
                      color="#1d4ed8"
                    />
                  </LinearGradient>
                  <Text style={styles.modeCardTitle}>
                    Not sure what you're allergic to?
                  </Text>
                </View>
                <Text style={styles.modeCardText}>
                  Provide the food you consumed and symptoms you experienced to
                  identify possible allergies.
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : chipsLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : analysisMode === "known-allergy" ? (
          <>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleModeBack}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={rs(16)} color={colors.primary} />
              <Text style={styles.backButtonText}>Change analysis type</Text>
            </TouchableOpacity>

            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons
                  name="search-circle"
                  size={rs(18)}
                  color={colors.primary}
                />
                <Text style={styles.cardTitle}>I already know my allergy</Text>
              </View>

              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => {
                  console.log("[UI] Opened allergen dropdown");
                  setAllergenDropdownOpen(true);
                }}
              >
                <Text style={styles.dropdownTriggerText}>
                  {selectedAllergen ?? "Select an allergy…"}
                </Text>
                <Ionicons name="chevron-down" size={rs(16)} color="#9ca3af" />
              </TouchableOpacity>

              {selectedAllergen && (
                <View style={{ marginTop: rs(12) }}>
                  <CustomButton
                    title="Show My Symptoms"
                    onPress={async () => {
                      console.log(
                        `[KnownAllergy] Fetching symptom profile for: "${selectedAllergen}"`,
                      );
                      setProfileLoading(true);
                      const profile =
                        await fetchSymptomsForAllergen(selectedAllergen);
                      console.log("[KnownAllergy] Profile result:", profile);
                      setSymptomProfile(profile);
                      setProfileLoading(false);
                    }}
                    isLoading={profileLoading}
                  />

                  {profileLoading && (
                    <View style={styles.analysisLoaderCard}>
                      <ActivityIndicator color={colors.primary} />
                      <Text style={styles.analysisLoaderTitle}>
                        Loading symptoms...
                      </Text>
                      <Text style={styles.analysisLoaderText}>
                        Please wait while we fetch your symptom profile.
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {symptomProfile && (
                <>
                  {(["mild", "moderate", "severe"] as const).map((level) =>
                    symptomProfile[level].length > 0 ? (
                      <View key={level} style={styles.evidenceBlock}>
                        <Text
                          style={[
                            styles.evidenceTitle,
                            { color: SEVERITY_COLORS[level] },
                          ]}
                        >
                          {level.charAt(0).toUpperCase() + level.slice(1)}
                        </Text>
                        <View style={styles.tagRow}>
                          {symptomProfile[level].map((s, i) => (
                            <View
                              key={i}
                              style={[
                                styles.evidenceTag,
                                { borderColor: SEVERITY_COLORS[level] },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.evidenceTagText,
                                  { color: SEVERITY_COLORS[level] },
                                ]}
                              >
                                {s}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null,
                  )}
                </>
              )}
            </View>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleModeBack}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={rs(16)} color={colors.primary} />
              <Text style={styles.backButtonText}>Change analysis type</Text>
            </TouchableOpacity>

            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="body" size={rs(18)} color={colors.primary} />
                <Text style={styles.cardTitle}>Symptoms Experienced</Text>
                {selectedSymptoms.length > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {selectedSymptoms.length}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.chipGrid}>
                {COMMON_SYMPTOMS.map((symptom) => {
                  const sel = selectedSymptoms.includes(symptom);
                  return (
                    <TouchableOpacity
                      key={symptom}
                      onPress={() => toggleSymptom(symptom)}
                      style={[styles.chip, sel && styles.chipSelected]}
                      activeOpacity={0.75}
                    >
                      {sel && (
                        <Ionicons
                          name="checkmark"
                          size={rs(12)}
                          color="#fff"
                          style={{ marginRight: rs(4) }}
                        />
                      )}
                      <Text style={[styles.chipText, sel && { color: "#fff" }]}>
                        {symptom}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {extraSymptoms.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.dropdownTrigger,
                    extraSymptomsSelectedCount > 0 &&
                      styles.dropdownTriggerActive,
                  ]}
                  onPress={() => {
                    console.log("[UI] Opened extra symptoms dropdown");
                    setSymptomDropdownOpen(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={rs(17)}
                    color={
                      extraSymptomsSelectedCount > 0
                        ? colors.primary
                        : "#6b7280"
                    }
                  />
                  <Text
                    style={[
                      styles.dropdownTriggerText,
                      extraSymptomsSelectedCount > 0 && {
                        color: colors.primary,
                      },
                    ]}
                  >
                    More symptoms from database
                  </Text>
                  {extraSymptomsSelectedCount > 0 && (
                    <View style={styles.triggerBadge}>
                      <Text style={styles.triggerBadgeText}>
                        +{extraSymptomsSelectedCount}
                      </Text>
                    </View>
                  )}
                  <Ionicons name="chevron-down" size={rs(16)} color="#9ca3af" />
                </TouchableOpacity>
              )}

              {selectedSymptoms.length > 0 && (
                <View style={styles.selectedList}>
                  {selectedSymptoms.map((name) => (
                    <View key={name} style={styles.selectedTag}>
                      <Text style={styles.selectedTagText}>{name}</Text>
                      <TouchableOpacity onPress={() => toggleSymptom(name)}>
                        <Ionicons name="close" size={rs(14)} color="#374151" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <Text style={styles.hint}>Tap to select symptoms</Text>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Ionicons name="nutrition" size={rs(18)} color={colors.primary} />
                <Text style={styles.cardTitle}>Foods Recently Consumed</Text>
                {selectedFoods.length > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{selectedFoods.length}</Text>
                  </View>
                )}
              </View>

              <View style={styles.chipGrid}>
                {COMMON_FOODS.map((food) => {
                  const sel = selectedFoods.includes(food);
                  return (
                    <TouchableOpacity
                      key={food}
                      onPress={() => toggleFood(food)}
                      style={[styles.chip, sel && styles.chipSelectedFood]}
                      activeOpacity={0.75}
                    >
                      {sel && (
                        <Ionicons
                          name="checkmark"
                          size={rs(12)}
                          color="#fff"
                          style={{ marginRight: rs(4) }}
                        />
                      )}
                      <Text style={[styles.chipText, sel && { color: "#fff" }]}>
                        {food}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {extraFoods.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.dropdownTrigger,
                    extraFoodsSelectedCount > 0 && styles.dropdownTriggerActive,
                  ]}
                  onPress={() => {
                    console.log("[UI] Opened extra foods dropdown");
                    setFoodDropdownOpen(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={rs(17)}
                    color={
                      extraFoodsSelectedCount > 0 ? colors.primary : "#6b7280"
                    }
                  />
                  <Text
                    style={[
                      styles.dropdownTriggerText,
                      extraFoodsSelectedCount > 0 && { color: colors.primary },
                    ]}
                  >
                    More foods from database
                  </Text>
                  {extraFoodsSelectedCount > 0 && (
                    <View style={styles.triggerBadge}>
                      <Text style={styles.triggerBadgeText}>
                        +{extraFoodsSelectedCount}
                      </Text>
                    </View>
                  )}
                  <Ionicons name="chevron-down" size={rs(16)} color="#9ca3af" />
                </TouchableOpacity>
              )}

              {selectedFoods.length > 0 && (
                <View style={styles.selectedList}>
                  {selectedFoods.map((f) => (
                    <View key={f} style={styles.foodTag}>
                      <Ionicons name="leaf" size={rs(12)} color="#065f46" />
                      <Text style={styles.foodTagText}>{f}</Text>
                      <TouchableOpacity onPress={() => toggleFood(f)}>
                        <Ionicons name="close" size={rs(14)} color="#065f46" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {validationError && (
              <View style={styles.validationBox}>
                <Ionicons
                  name="alert-circle-outline"
                  size={rs(16)}
                  color="#dc2626"
                />
                <Text style={styles.validationText}>{validationError}</Text>
              </View>
            )}

            <CustomButton
              title="Analyze Allergies"
              onPress={handleAnalyze}
              isLoading={loading}
              disabled={loading}
            />

            {loading && (
              <View style={styles.analysisLoaderCard}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.analysisLoaderTitle}>
                  {analysisStep === 0 ? "Analyzing..." : "Please wait..."}
                </Text>
                <Text style={styles.analysisLoaderText}>
                  We are reviewing your selected symptoms and foods.
                </Text>
              </View>
            )}

            {!canAnalyze && !validationError && (
              <Text style={styles.analyzeHint}>
                Select at least one symptom and one food to analyze
              </Text>
            )}

            {result && conf && topAllergen && (
              <View style={[styles.resultCard, { borderColor: conf.color }]}>
                <Text style={styles.resultLabel}>Most Likely Allergen</Text>
                <Text style={[styles.resultAllergen, { color: conf.color }]}>
                  {topAllergen.allergen_name}
                </Text>

                <View style={styles.probBarWrapper}>
                  <View style={styles.probBarBg}>
                    <View
                      style={[
                        styles.probBarFill,
                        {
                          width: `${topAllergen.probability}%`,
                          backgroundColor: conf.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.probPct, { color: conf.color }]}>
                    {topAllergen.probability}%
                  </Text>
                </View>

                {/* <TouchableOpacity
                  style={[styles.whyButton, { borderColor: conf.color }]}
                  onPress={() => {
                    const explanation = generateAllergenExplanation(
                      topAllergen.allergen_name,
                      topAllergen.probability,
                      topAllergen.matched_symptoms,
                      topAllergen.matched_foods,
                      topAllergen.cross_reactive_with,
                      result.confidence,
                    );
                    setSelectedExplanation(explanation);
                    setExplanationModalVisible(true);
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.whyButtonText, { color: conf.color }]}>
                    Why {topAllergen.probability}%?
                  </Text>
                </TouchableOpacity> */}

                {topAllergen.matched_symptoms.length > 0 && (
                  <View style={styles.evidenceBlock}>
                    <Text style={styles.evidenceTitle}>Matched Symptoms</Text>
                    <View style={styles.tagRow}>
                      {topAllergen.matched_symptoms.map((s, i) => {
                        const severity = (s as any).severity ?? "moderate";
                        return (
                          <View
                            key={i}
                            style={[
                              styles.evidenceTag,
                              {
                                borderColor:
                                  SEVERITY_COLORS[
                                    severity as keyof typeof SEVERITY_COLORS
                                  ] ?? "#e5e7eb",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.evidenceTagText,
                                {
                                  color:
                                    SEVERITY_COLORS[
                                      severity as keyof typeof SEVERITY_COLORS
                                    ] ?? "#374151",
                                },
                              ]}
                            >
                              {s.symptom}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                )}

                {topAllergen.matched_foods.length > 0 && (
                  <View style={styles.evidenceBlock}>
                    <Text style={styles.evidenceTitle}>Triggering Foods</Text>
                    <View style={styles.tagRow}>
                      {topAllergen.matched_foods.map((f, i) => (
                        <View key={i} style={styles.foodEvidenceTag}>
                          <Text style={styles.foodEvidenceText}>{f}</Text>
                        </View>
                      ))}
                    </View>

                    {selectedFoods.length > 1 && (
                      <TouchableOpacity
                        style={styles.foodExplanationButton}
                        onPress={() =>
                          setShowFoodExplanation(!showFoodExplanation)
                        }
                        activeOpacity={0.7}
                      >
                        <Text style={styles.foodExplanationButtonText}>
                          Why were other foods ignored?
                        </Text>
                        <Ionicons
                          name={
                            showFoodExplanation ? "chevron-up" : "chevron-down"
                          }
                          size={rs(16)}
                          color={colors.primary}
                        />
                      </TouchableOpacity>
                    )}

                    {showFoodExplanation && selectedFoods.length > 1 && (
                      <View style={styles.foodExplanationExpanded}>
                        <View style={styles.foodExplanationContent}>
                          <Ionicons
                            name="information-circle"
                            size={rs(18)}
                            color={colors.primary}
                          />
                          <Text style={styles.foodExplanationText}>
                            The allergen was identified based on your symptoms.
                            We then checked all foods you reported against this
                            allergen. Only foods that are known triggers are
                            shown above.
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                )}

                <View style={styles.recBox}>
                  <Ionicons
                    name="information-circle-outline"
                    size={rs(16)}
                    color="#1d4ed8"
                  />
                  <Text style={styles.recText}>{result.recommendation}</Text>
                </View>

                <View style={styles.ctaSection}>
                  <TouchableOpacity
                    style={styles.ctaButton}
                    onPress={() => {
                      console.log(
                        "[UI] User tapped Schedule Urgent Appointment",
                      );
                      setUrgentModalVisible(true);
                    }}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="calendar" size={rs(20)} color="#fff" />
                    <Text style={styles.ctaText}>
                      Schedule Urgent Appointment
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {result && !result.top_allergen && (
              <View style={styles.noMatchCard}>
                <View style={styles.noMatchHeader}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={rs(18)}
                    color="#b45309"
                  />
                  <Text style={styles.noMatchTitle}>
                    Not an allergic condition
                  </Text>
                </View>
                <Text style={styles.noMatchSub}>
                  The symptoms and foods you have entered could not be mapped to
                  any known allergen profile. This does not rule out an allergic
                  condition. Please consult a qualified allergist or physician
                  for a comprehensive evaluation.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <DropdownModal
        visible={allergenDropdownOpen}
        title="Select Allergy"
        items={allergenNames}
        selected={selectedAllergen ? [selectedAllergen] : []}
        onToggle={(item) => {
          console.log(`[KnownAllergy] Selected allergen: "${item}"`);
          setSelectedAllergen(item);
          setSymptomProfile(null);
        }}
        onClose={() => setAllergenDropdownOpen(false)}
        icon="search-circle-outline"
        singleSelect
      />

      <DropdownModal
        visible={symptomDropdownOpen}
        title="All Symptoms"
        items={extraSymptoms}
        selected={selectedSymptoms}
        onToggle={toggleSymptom}
        onClose={() => setSymptomDropdownOpen(false)}
        icon="body-outline"
      />

      <DropdownModal
        visible={foodDropdownOpen}
        title="All Foods"
        items={extraFoods}
        selected={selectedFoods}
        onToggle={toggleFood}
        onClose={() => setFoodDropdownOpen(false)}
        icon="nutrition-outline"
      />

      <ExplanationModal
        visible={explanationModalVisible}
        explanation={selectedExplanation}
        onClose={() => setExplanationModalVisible(false)}
      />

      <BookUrgentConsultationModal
        visible={urgentModalVisible}
        onClose={() => setUrgentModalVisible(false)}
        onSuccess={(data) => {
          console.log(
            "[UrgentModal] Booking successful, navigating with params:",
            data,
          );
          setUrgentModalVisible(false);
          router.push({ pathname: "/urgentRequestStatus", params: data });
        }}
      />
    </SafeAreaView>
  );
}

/* ══════════════════════════════════════════
   Styles
══════════════════════════════════════════ */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f9fafb" },
  container: { padding: rs(20), paddingBottom: rs(120) },

  modeHero: {
    borderRadius: rs(28),
    paddingVertical: rs(24),
    paddingHorizontal: rs(18),
    marginBottom: rs(16),
    borderWidth: 1,
    borderColor: "#dbeadf",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  modeEyebrow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: rs(6),
    backgroundColor: "#ecfdf5",
    borderRadius: 999,
    paddingHorizontal: rs(12),
    paddingVertical: rs(6),
    marginBottom: rs(14),
    borderWidth: 1,
    borderColor: "#d1fae5",
  },
  modeEyebrowText: {
    fontSize: rs(11),
    fontFamily: fonts.poppinsSemiBold,
    color: "#166534",
  },
  modeTitle: {
    fontSize: rs(22),
    paddingTop: rs(10),
    fontFamily: fonts.poppinsBold,
    color: "#111827",
    textAlign: "center",
    lineHeight: rs(30),
  },
  modeSubtitle: {
    fontSize: rs(13),
    fontFamily: fonts.poppins,
    color: "#6b7280",
    textAlign: "center",
    marginTop: rs(10),
    lineHeight: rs(20),
  },
  modeGrid: {
    gap: rs(14),
    marginBottom: rs(6),
  },
  modeCard: {
    marginTop: rs(16),
    borderRadius: rs(24),
    padding: rs(18),
    borderWidth: 1,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
    overflow: "hidden",
  },
  modeCardKnown: {
    backgroundColor: "#ffffff",
    borderColor: "#d8f1df",
  },
  modeCardExplore: {
    backgroundColor: "#ffffff",
    borderColor: "#dbeafe",
  },
  modeCardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: rs(14),
    gap: rs(12),
  },
  modeIconBubble: {
    width: rs(50),
    height: rs(50),
    borderRadius: rs(18),
    alignItems: "center",
    justifyContent: "center",
  },
  modeBadge: {
    backgroundColor: "#ecfdf5",
    borderRadius: 999,
    paddingHorizontal: rs(10),
    paddingVertical: rs(6),
    borderWidth: 1,
    borderColor: "#d1fae5",
  },
  modeBadgeBlue: {
    backgroundColor: "#eff6ff",
    borderColor: "#dbeafe",
  },
  modeBadgeText: {
    fontSize: rs(10),
    fontFamily: fonts.poppinsSemiBold,
    color: "#166534",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  modeBadgeTextBlue: {
    color: "#1d4ed8",
  },
  modeCardTitle: {
    flex: 1,
    fontSize: rs(15),
    fontFamily: fonts.poppinsSemiBold,
    color: "#111827",
    marginTop: rs(2),
    flexWrap: "wrap",
  },
  modeCardText: {
    fontSize: rs(13),
    fontFamily: fonts.poppins,
    color: "#6b7280",
    marginTop: rs(8),
    lineHeight: rs(20),
  },
  modeCardFooter: {
    marginTop: rs(16),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: rs(12),
    borderTopWidth: 1,
    borderTopColor: "#eef2f7",
  },
  modeCardFooterText: {
    fontSize: rs(11),
    fontFamily: fonts.poppinsMedium,
    color: "#6b7280",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(8),
    alignSelf: "center",
    marginBottom: rs(14),
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: 999,
    backgroundColor: "#eefdf3",
    borderWidth: 1,
    borderColor: "#d8f1df",
  },
  backButtonText: {
    fontSize: rs(13),
    fontFamily: fonts.poppinsMedium,
    color: "#166534",
  },

  header: { alignItems: "flex-start", marginBottom: rs(10) },
  headerIcon: {
    width: rs(56),
    height: rs(56),
    borderRadius: rs(28),
    backgroundColor: "#ecfdf5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: rs(12),
  },
  title: {
    fontSize: rs(15),
    fontFamily: fonts.poppinsBold,
    color: "#111827",
    textAlign: "left",
  },
  subtitle: {
    fontSize: rs(13),
    fontFamily: fonts.poppins,
    color: "#6b7280",
    textAlign: "left",
    marginTop: rs(4),
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: rs(16),
    padding: rs(16),
    marginBottom: rs(16),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: rs(8),
    gap: rs(8),
  },
  cardTitle: {
    flex: 1,
    fontSize: rs(14),
    fontFamily: fonts.poppinsSemiBold,
    color: "#111827",
  },
  badge: {
    backgroundColor: colors.primary,
    borderRadius: rs(10),
    paddingHorizontal: rs(8),
    paddingVertical: rs(2),
  },
  badgeText: {
    color: "#fff",
    fontSize: rs(11),
    fontFamily: fonts.poppinsSemiBold,
  },

  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: rs(8) },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingHorizontal: rs(10),
    paddingVertical: rs(6),
    borderRadius: rs(20),
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipSelectedFood: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: rs(12),
    fontFamily: fonts.poppinsMedium,
    color: "#374151",
  },

  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(8),
    marginTop: rs(12),
    padding: rs(10),
    borderRadius: rs(10),
    borderWidth: 1.5,
    borderColor: "#e5e7eb",
    borderStyle: "dashed",
    backgroundColor: "#fafafa",
  },
  dropdownTriggerActive: {
    borderColor: colors.primary,
    backgroundColor: "#ecfdf5",
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: rs(13),
    fontFamily: fonts.poppinsMedium,
    color: "#6b7280",
  },
  triggerBadge: {
    backgroundColor: colors.primary,
    borderRadius: rs(10),
    paddingHorizontal: rs(7),
    paddingVertical: rs(1),
  },
  triggerBadgeText: {
    color: "#fff",
    fontSize: rs(11),
    fontFamily: fonts.poppinsSemiBold,
  },

  selectedList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: rs(6),
    marginTop: rs(12),
  },
  selectedTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(6),
    backgroundColor: "#f0fdf4",
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: rs(20),
    paddingHorizontal: rs(10),
    paddingVertical: rs(5),
  },
  selectedTagText: {
    fontSize: rs(12),
    fontFamily: fonts.poppinsMedium,
    color: "#374151",
  },

  foodTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(5),
    backgroundColor: "#ecfdf5",
    borderRadius: rs(20),
    paddingHorizontal: rs(10),
    paddingVertical: rs(5),
    borderWidth: 1,
    borderColor: "#6ee7b7",
  },
  foodTagText: {
    fontSize: rs(12),
    fontFamily: fonts.poppinsMedium,
    color: "#065f46",
  },

  hint: {
    fontSize: rs(11),
    fontFamily: fonts.poppins,
    color: "#9ca3af",
    marginTop: rs(10),
    textAlign: "center",
  },

  validationBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(8),
    backgroundColor: "#fef2f2",
    borderRadius: rs(10),
    padding: rs(12),
    borderWidth: 1,
    borderColor: "#fecaca",
    marginBottom: rs(12),
  },
  validationText: {
    flex: 1,
    fontSize: rs(13),
    fontFamily: fonts.poppinsMedium,
    color: "#dc2626",
  },
  analyzeHint: {
    fontSize: rs(12),
    color: "#9ca3af",
    fontFamily: fonts.poppins,
    textAlign: "center",
    marginTop: rs(6),
  },

  analysisLoaderCard: {
    alignItems: "center",
    backgroundColor: "#f0fdf4",
    borderRadius: rs(14),
    borderWidth: 1,
    borderColor: "#bbf7d0",
    paddingVertical: rs(16),
    paddingHorizontal: rs(14),
    marginTop: rs(12),
    gap: rs(8),
  },
  analysisLoaderTitle: {
    fontSize: rs(15),
    fontFamily: fonts.poppinsSemiBold,
    color: "#166534",
  },
  analysisLoaderText: {
    fontSize: rs(12),
    fontFamily: fonts.poppins,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: rs(18),
  },

  resultCard: {
    backgroundColor: "#fff",
    borderRadius: rs(16),
    padding: rs(20),
    marginTop: rs(20),
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  confidenceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(6),
    alignSelf: "flex-start",
    borderRadius: rs(20),
    paddingHorizontal: rs(12),
    paddingVertical: rs(5),
    marginBottom: rs(16),
  },
  confidenceText: { fontSize: rs(12), fontFamily: fonts.poppinsSemiBold },
  resultLabel: {
    fontSize: rs(12),
    fontFamily: fonts.poppins,
    color: "#6b7280",
    marginBottom: rs(4),
  },
  resultAllergen: {
    fontSize: rs(24),
    fontFamily: fonts.poppinsBold,
    marginBottom: rs(12),
  },

  probBarWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(10),
    marginBottom: rs(20),
  },
  probBarBg: {
    flex: 1,
    height: rs(8),
    backgroundColor: "#f3f4f6",
    borderRadius: rs(4),
    overflow: "hidden",
  },
  probBarFill: { height: "100%", borderRadius: rs(4) },
  probPct: {
    fontSize: rs(15),
    fontFamily: fonts.poppinsBold,
    minWidth: rs(44),
    textAlign: "right",
  },

  whyButton: {
    marginBottom: rs(20),
    paddingVertical: rs(10),
    paddingHorizontal: rs(14),
    borderRadius: rs(8),
    borderWidth: 1.5,
    alignItems: "center",
  },
  whyButtonText: {
    fontSize: rs(13),
    fontFamily: fonts.poppinsSemiBold,
  },

  evidenceBlock: { marginBottom: rs(14) },
  evidenceTitle: {
    fontSize: rs(13),
    fontFamily: fonts.poppinsSemiBold,
    color: "#374151",
    marginBottom: rs(8),
  },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: rs(6) },
  evidenceTag: {
    borderWidth: 1,
    borderRadius: rs(16),
    paddingHorizontal: rs(10),
    paddingVertical: rs(4),
  },
  evidenceTagText: { fontSize: rs(12), fontFamily: fonts.poppinsMedium },
  foodEvidenceTag: {
    backgroundColor: "#ecfdf5",
    borderRadius: rs(16),
    paddingHorizontal: rs(10),
    paddingVertical: rs(4),
    borderWidth: 1,
    borderColor: "#6ee7b7",
  },
  foodEvidenceText: {
    fontSize: rs(12),
    fontFamily: fonts.poppinsMedium,
    color: "#065f46",
  },

  foodExplanationButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: rs(12),
    paddingVertical: rs(10),
    marginTop: rs(10),
    backgroundColor: "#f0fdf4",
    borderRadius: rs(8),
    borderWidth: 1,
    borderColor: "#dcfce7",
  },
  foodExplanationButtonText: {
    fontSize: rs(12),
    fontFamily: fonts.poppinsSemiBold,
    color: colors.primary,
    flex: 1,
  },
  foodExplanationExpanded: {
    backgroundColor: "#f0fdf4",
    borderRadius: rs(8),
    padding: rs(12),
    marginTop: rs(10),
    gap: rs(10),
  },
  foodExplanationContent: {
    flexDirection: "row",
    gap: rs(10),
    alignItems: "flex-start",
  },
  foodExplanationText: {
    fontSize: rs(12),
    fontFamily: fonts.poppins,
    color: "#166534",
    flex: 1,
    lineHeight: rs(18),
  },
  foodExplanationNote: {
    backgroundColor: "#dcfce7",
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    paddingHorizontal: rs(10),
    paddingVertical: rs(8),
    borderRadius: rs(4),
  },
  foodExplanationNoteText: {
    fontSize: rs(11),
    fontFamily: fonts.poppins,
    color: "#166534",
    lineHeight: rs(16),
  },

  alertBox: {
    flexDirection: "row",
    gap: rs(8),
    alignItems: "flex-start",
    backgroundColor: "#fffbeb",
    borderRadius: rs(10),
    padding: rs(12),
    marginBottom: rs(12),
    borderWidth: 1,
    borderColor: "#fde68a",
  },
  alertText: {
    flex: 1,
    fontSize: rs(12),
    fontFamily: fonts.poppins,
    color: "#92400e",
  },

  recBox: {
    flexDirection: "row",
    gap: rs(8),
    alignItems: "flex-start",
    backgroundColor: "#eff6ff",
    borderRadius: rs(10),
    padding: rs(12),
    marginBottom: rs(20),
    borderWidth: 1,
    borderColor: "#bfdbfe",
  },
  recText: {
    flex: 1,
    fontSize: rs(12),
    fontFamily: fonts.poppins,
    color: "#1e40af",
  },

  ctaSection: { marginTop: rs(4) },
  ctaButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#dc2626",
    paddingVertical: rs(14),
    borderRadius: rs(12),
    gap: rs(10),
    shadowColor: "#dc2626",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  ctaText: {
    color: "#fff",
    fontSize: rs(14),
    fontFamily: fonts.poppinsSemiBold,
  },

  noMatchCard: {
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: rs(16),
    padding: rs(28),
    marginTop: rs(20),
    gap: rs(10),
    borderWidth: 1.5,
    borderColor: "#fde68a",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  noMatchHeader: { flexDirection: "row", alignItems: "center", gap: rs(8) },
  noMatchTitle: {
    fontSize: rs(17),
    fontFamily: fonts.poppinsBold,
    color: "#92400e",
  },
  noMatchSub: {
    fontSize: rs(13),
    fontFamily: fonts.poppins,
    color: "#6b7280",
    textAlign: "center",
    lineHeight: rs(20),
  },
});

const dd = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: rs(24),
    borderTopRightRadius: rs(24),
    maxHeight: "80%",
    paddingHorizontal: rs(20),
    paddingBottom: rs(8),
  },
  handle: {
    width: rs(40),
    height: rs(4),
    borderRadius: rs(2),
    backgroundColor: "#d1d5db",
    alignSelf: "center",
    marginTop: rs(12),
    marginBottom: rs(16),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(10),
    marginBottom: rs(14),
  },
  headerTitle: {
    flex: 1,
    fontSize: rs(15),
    fontFamily: fonts.poppinsSemiBold,
    color: "#111827",
  },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(8),
    backgroundColor: "#f3f4f6",
    borderRadius: rs(10),
    paddingHorizontal: rs(12),
    paddingVertical: rs(8),
    marginBottom: rs(12),
  },
  searchInput: {
    flex: 1,
    fontSize: rs(14),
    fontFamily: fonts.poppins,
    color: "#111827",
    padding: 0,
  },

  separator: { height: 1, backgroundColor: "#f3f4f6" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: rs(13),
    paddingHorizontal: rs(4),
  },
  rowSelected: { backgroundColor: "#f0fdf4" },
  rowText: { fontSize: rs(14), fontFamily: fonts.poppins, color: "#374151" },
  rowTextSelected: {
    fontFamily: fonts.poppinsSemiBold,
    color: colors.primary,
  },

  empty: {
    textAlign: "center",
    color: "#9ca3af",
    fontFamily: fonts.poppins,
    fontSize: rs(13),
    marginTop: rs(24),
  },

  doneBtn: {
    backgroundColor: colors.primary,
    borderRadius: rs(12),
    paddingVertical: rs(14),
    alignItems: "center",
    marginVertical: rs(12),
  },
  doneBtnText: {
    color: "#fff",
    fontSize: rs(15),
    fontFamily: fonts.poppinsSemiBold,
  },
});