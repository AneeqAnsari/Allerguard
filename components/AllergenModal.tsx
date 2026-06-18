// import React, { useRef, useEffect } from "react";
// import {
//   Modal,
//   View,
//   Text,
//   TouchableOpacity,
//   StyleSheet,
//   ScrollView,
//   Animated,
//   Easing,
// } from "react-native";
// import { LinearGradient } from "expo-linear-gradient";
// import { ShieldAlert, X, AlertTriangle, Zap } from "lucide-react-native";
// // ADD to existing imports:
// import { invalidateResolvedCache } from "../lib/allergenCache";

// interface Props {
//   visible: boolean;
//   allergens: any[]; // YOUR DATA (userAllergies)
//   onClose: () => void;
//   removeAllergy: (id: string) => void;
//   loading?: boolean;
//   loadingAllergies?: boolean;
// }

// const SEVERITY_CONFIG: any = {
//   mild: {
//     bg: "#FFFBEB",
//     text: "#D97706",
//     border: "#FDE68A",
//     barColor: "#FBBF24",
//     gradient: ["#FFFCE8", "#FEF3C7"],
//     label: "Mild",
//   },
//   moderate: {
//     bg: "#FFF7ED",
//     text: "#EA580C",
//     border: "#FED7AA",
//     barColor: "#F97316",
//     gradient: ["#FFF4E8", "#FFEDD5"],
//     label: "Moderate",
//   },
//   severe: {
//     bg: "#FEF2F2",
//     text: "#DC2626",
//     border: "#FECACA",
//     barColor: "#EF4444",
//     gradient: ["#FFF2F2", "#FEE2E2"],
//     label: "Severe",
//   },
// };

// const AllergenItem = ({
//   item,
//   index,
//   removeAllergy,
//   loading,
// }: any) => {
//   const anim = useRef(new Animated.Value(0)).current;

//   useEffect(() => {
//     Animated.timing(anim, {
//       toValue: 1,
//       duration: 340,
//       delay: index * 60,
//       easing: Easing.out(Easing.cubic),
//       useNativeDriver: true,
//     }).start();
//   }, []);

//   const sev = item.severity?.toLowerCase() ?? "mild";
//   const config = SEVERITY_CONFIG[sev] || SEVERITY_CONFIG.mild;

//   return (
//     <Animated.View
//       style={{
//         opacity: anim,
//         transform: [
//           {
//             translateY: anim.interpolate({
//               inputRange: [0, 1],
//               outputRange: [10, 0],
//             }),
//           },
//         ],
//       }}
//     >
//       <View style={styles.allergenCard}>
//         <View style={[styles.colorBar, { backgroundColor: config.barColor }]} />

//         <View style={styles.cardBody}>
//           <View style={styles.cardTopRow}>
//             <ShieldAlert size={14} color={config.text} />
//             <Text style={styles.allergenName}>
//               {item.allergens?.allergy_name}
//             </Text>
//           </View>

//           <View style={styles.cardTagRow}>
//             <View
//               style={[
//                 styles.chip,
//                 { backgroundColor: config.bg, borderColor: config.border },
//               ]}
//             >
//               <Text style={[styles.chipText, { color: config.text }]}>
//                 {config.label} Risk
//               </Text>
//             </View>

//             {item.cross_contamination && (
//               <View style={styles.crossChip}>
//                 <Zap size={10} color="#6366F1" />
//                 <Text style={styles.crossChipText}>Cross-contam.</Text>
//               </View>
//             )}
//           </View>
//         </View>

//         {/* REMOVE BUTTON */}
//         <TouchableOpacity
//           style={styles.removeBtn}
//           onPress={() =>  { invalidateResolvedCache(); removeAllergy(item.user_allergy_id); }}
//           disabled={loading}
//         >
//           <X size={16} color="#EF4444" />
//         </TouchableOpacity>
//       </View>
//     </Animated.View>
//   );
// };

// const AllergenModal: React.FC<Props> = ({
//   visible,
//   allergens,
//   onClose,
//   removeAllergy,
//   loading,
//   loadingAllergies,
// }) => {
//   const backdropAnim = useRef(new Animated.Value(0)).current;
//   const cardAnim = useRef(new Animated.Value(0)).current;

//   useEffect(() => {
//     if (visible) {
//       backdropAnim.setValue(0);
//       cardAnim.setValue(0);

//       Animated.parallel([
//         Animated.timing(backdropAnim, {
//           toValue: 1,
//           duration: 240,
//           useNativeDriver: true,
//         }),
//         Animated.spring(cardAnim, {
//           toValue: 1,
//           tension: 65,
//           friction: 11,
//           useNativeDriver: true,
//         }),
//       ]).start();
//     }
//   }, [visible]);

//   const handleClose = () => {
//     Animated.parallel([
//       Animated.timing(backdropAnim, {
//         toValue: 0,
//         duration: 180,
//         useNativeDriver: true,
//       }),
//       Animated.timing(cardAnim, {
//         toValue: 0,
//         duration: 160,
//         useNativeDriver: true,
//       }),
//     ]).start(onClose);
//   };

//   const hasSevere = allergens.some(
//     (a) => a.severity?.toLowerCase() === "severe"
//   );
//   const hasModerate = allergens.some(
//     (a) => a.severity?.toLowerCase() === "moderate"
//   );

//   const alertLevel = hasSevere
//     ? "severe"
//     : hasModerate
//     ? "moderate"
//     : "mild";

//   const alertConfig = SEVERITY_CONFIG[alertLevel];

//   return (
//     <Modal transparent animationType="none" visible={visible}>
//       <Animated.View style={[styles.overlay, { opacity: backdropAnim }]}>
//         <TouchableOpacity
//           style={StyleSheet.absoluteFill}
//           onPress={handleClose}
//         />
//       </Animated.View>

//       <View style={styles.outerCentering}>
//         <Animated.View
//           style={[
//             styles.card,
//             {
//               opacity: cardAnim,
//               transform: [
//                 {
//                   scale: cardAnim.interpolate({
//                     inputRange: [0, 1],
//                     outputRange: [0.88, 1],
//                   }),
//                 },
//               ],
//             },
//           ]}
//         >
//           {/* HEADER */}
//           <LinearGradient colors={alertConfig.gradient} style={styles.topBand}>
//             <View style={styles.iconRing}>
//               {hasSevere ? (
//                 <AlertTriangle size={22} color={alertConfig.text} />
//               ) : (
//                 <ShieldAlert size={22} color={alertConfig.text} />
//               )}
//             </View>

//             <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
//               <X size={14} color="#6B7280" />
//             </TouchableOpacity>
//           </LinearGradient>

//           {/* BODY */}
//           <View style={styles.body}>
//             <Text style={styles.title}>Your Allergies</Text>

//             {loadingAllergies && (
//               <Text style={styles.infoText}>Loading...</Text>
//             )}

//             {!loadingAllergies && allergens.length === 0 && (
//               <Text style={styles.infoText}>No allergies saved</Text>
//             )}

//             <ScrollView style={styles.listScroll}>
//               {allergens.map((item, i) => (
//                 <AllergenItem
//                   key={item.user_allergy_id}
//                   item={item}
//                   index={i}
//                   removeAllergy={removeAllergy}
//                   loading={loading}
//                 />
//               ))}
//             </ScrollView>

//             <TouchableOpacity style={styles.closeFullBtn} onPress={handleClose}>
//               <LinearGradient
//                 colors={["#047857", "#059669"]}
//                 style={styles.closeFullGrad}
//               >
//                 <Text style={styles.closeFullText}>Close</Text>
//               </LinearGradient>
//             </TouchableOpacity>
//           </View>
//         </Animated.View>
//       </View>
//     </Modal>
//   );
// };

// export default AllergenModal;

// const styles = StyleSheet.create({
//   overlay: {
//     ...StyleSheet.absoluteFillObject,
//     backgroundColor: "rgba(0,0,0,0.5)",
//   },

//   outerCentering: {
//     flex: 1,
//     justifyContent: "center",
//     alignItems: "center",
//     padding: 22,
//   },

//   card: {
//     width: "100%",
//     backgroundColor: "#fff",
//     borderRadius: 26,
//     overflow: "hidden",
//     shadowColor: "#000",
//     shadowOffset: { width: 0, height: 16 },
//     shadowOpacity: 0.22,
//     shadowRadius: 28,
//     elevation: 14,
//     maxHeight: "80%",
//   },

//   /* HEADER */
//   topBand: {
//     height: 88,
//     alignItems: "center",
//     justifyContent: "center",
//     position: "relative",
//   },

//   iconRing: {
//     width: 58,
//     height: 58,
//     borderRadius: 29,
//     borderWidth: 2,
//     alignItems: "center",
//     justifyContent: "center",
//     borderColor: "#E5E7EB",
//     backgroundColor: "#fff",
//   },

//   closeBtn: {
//     position: "absolute",
//     top: 12,
//     right: 14,
//     width: 30,
//     height: 30,
//     borderRadius: 10,
//     backgroundColor: "rgba(255,255,255,0.75)",
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   /* BODY */
//   body: {
//     padding: 22,
//     paddingTop: 18,
//   },

//   title: {
//     fontSize: 18,
//     fontWeight: "800",
//     color: "#111827",
//     textAlign: "center",
//     marginBottom: 12,
//   },

//   infoText: {
//     textAlign: "center",
//     color: "#6B7280",
//     fontStyle: "italic",
//     marginBottom: 10,
//   },

//   listScroll: {
//     maxHeight: 280,
//     marginBottom: 16,
//   },

//   /* CARD ITEM */
//   allergenCard: {
//     flexDirection: "row",
//     alignItems: "center",
//     backgroundColor: "#F9FAFB",
//     borderRadius: 14,
//     borderWidth: 1.5,
//     borderColor: "#F0F0F0",
//     overflow: "hidden",
//     marginBottom: 8,
//   },

//   colorBar: {
//     width: 4,
//     alignSelf: "stretch",
//   },

//   cardBody: {
//     flex: 1,
//     paddingVertical: 11,
//     paddingLeft: 12,
//     paddingRight: 8,
//   },

//   cardTopRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 7,
//     marginBottom: 6,
//   },

//   allergenName: {
//     fontSize: 13.5,
//     fontWeight: "700",
//     color: "#1F2937",
//   },

//   cardTagRow: {
//     flexDirection: "row",
//     flexWrap: "wrap",
//     gap: 6,
//   },

//   chip: {
//     paddingHorizontal: 8,
//     paddingVertical: 3,
//     borderRadius: 20,
//     borderWidth: 1,
//   },

//   chipText: {
//     fontSize: 10,
//     fontWeight: "700",
//   },

//   crossChip: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 4,
//     paddingHorizontal: 8,
//     paddingVertical: 3,
//     borderRadius: 20,
//     borderWidth: 1,
//     backgroundColor: "#EEF2FF",
//     borderColor: "#C7D2FE",
//   },

//   crossChipText: {
//     fontSize: 10,
//     fontWeight: "700",
//     color: "#6366F1",
//   },

//   /* ❗ REMOVE BUTTON (IMPORTANT ADDITION) */
//   removeBtn: {
//     marginRight: 12,
//     padding: 6,
//     borderRadius: 20,
//     backgroundColor: "#FEF2F2",
//     justifyContent: "center",
//     alignItems: "center",
//   },

//   /* FOOTER BUTTON */
//   closeFullBtn: {
//     borderRadius: 13,
//     overflow: "hidden",
//   },

//   closeFullGrad: {
//     paddingVertical: 14,
//     alignItems: "center",
//     justifyContent: "center",
//   },

//   closeFullText: {
//     color: "#fff",
//     fontWeight: "800",
//     fontSize: 15,
//   },
// });

import React, { useRef, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Easing,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ShieldAlert, X, AlertTriangle, Zap } from "lucide-react-native";
// ADD to existing imports:
import { invalidateResolvedCache } from "../lib/allergenCache";

interface Props {
  visible: boolean;
  allergens: any[]; // YOUR DATA (userAllergies)
  onClose: () => void;
  removeAllergy: (id: string) => void;
  loading?: boolean;
  loadingAllergies?: boolean;
}

const SEVERITY_CONFIG: any = {
  mild: {
    bg: "#FFFBEB",
    text: "#D97706",
    border: "#FDE68A",
    barColor: "#FBBF24",
    gradient: ["#FFFCE8", "#FEF3C7"],
    label: "Mild",
  },
  moderate: {
    bg: "#FFF7ED",
    text: "#EA580C",
    border: "#FED7AA",
    barColor: "#F97316",
    gradient: ["#FFF4E8", "#FFEDD5"],
    label: "Moderate",
  },
  severe: {
    bg: "#FEF2F2",
    text: "#DC2626",
    border: "#FECACA",
    barColor: "#EF4444",
    gradient: ["#FFF2F2", "#FEE2E2"],
    label: "Severe",
  },
};

const AllergenItem = ({
  item,
  index,
  removeAllergy,
  loading,
}: any) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 340,
      delay: index * 60,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  const sev = item.severity?.toLowerCase() ?? "mild";
  const config = SEVERITY_CONFIG[sev] || SEVERITY_CONFIG.mild;

  return (
    <Animated.View
      style={{
        opacity: anim,
        transform: [
          {
            translateY: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [10, 0],
            }),
          },
        ],
      }}
    >
      <View style={styles.allergenCard}>
        <View style={[styles.colorBar, { backgroundColor: config.barColor }]} />

        <View style={styles.cardBody}>
          <View style={styles.cardTopRow}>
            <ShieldAlert size={14} color={config.text} />
            <Text style={styles.allergenName}>
              {item.allergens?.allergy_name}
            </Text>
          </View>

          <View style={styles.cardTagRow}>
            <View
              style={[
                styles.chip,
                { backgroundColor: config.bg, borderColor: config.border },
              ]}
            >
              <Text style={[styles.chipText, { color: config.text }]}>
                {config.label} Risk
              </Text>
            </View>

            {item.cross_contamination && (
              <View style={styles.crossChip}>
                <Zap size={10} color="#6366F1" />
                <Text style={styles.crossChipText}>Cross-contam.</Text>
              </View>
            )}
          </View>
        </View>

        {/* REMOVE BUTTON */}
        <TouchableOpacity
          style={styles.removeBtn}
          onPress={() =>  { invalidateResolvedCache(); removeAllergy(item.user_allergy_id); }}
          disabled={loading}
        >
          <X size={16} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const AllergenModal: React.FC<Props> = ({
  visible,
  allergens,
  onClose,
  removeAllergy,
  loading,
  loadingAllergies,
}) => {
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      backdropAnim.setValue(0);
      cardAnim.setValue(0);

      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.spring(cardAnim, {
          toValue: 1,
          tension: 65,
          friction: 11,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(cardAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(onClose);
  };

  const hasSevere = allergens.some(
    (a) => a.severity?.toLowerCase() === "severe"
  );
  const hasModerate = allergens.some(
    (a) => a.severity?.toLowerCase() === "moderate"
  );

  const alertLevel = hasSevere
    ? "severe"
    : hasModerate
    ? "moderate"
    : "mild";

  const alertConfig = SEVERITY_CONFIG[alertLevel];

  return (
    <Modal transparent animationType="none" visible={visible}>
      <Animated.View style={[styles.overlay, { opacity: backdropAnim }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
        />
      </Animated.View>

      <View style={styles.outerCentering}>
        <Animated.View
          style={[
            styles.card,
            {
              opacity: cardAnim,
              transform: [
                {
                  scale: cardAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.88, 1],
                  }),
                },
              ],
            },
          ]}
        >
          {/* HEADER */}
          <LinearGradient colors={alertConfig.gradient} style={styles.topBand}>
            <View style={styles.iconRing}>
              {hasSevere ? (
                <AlertTriangle size={22} color={alertConfig.text} />
              ) : (
                <ShieldAlert size={22} color={alertConfig.text} />
              )}
            </View>

            <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
              <X size={14} color="#6B7280" />
            </TouchableOpacity>
          </LinearGradient>

          {/* BODY */}
          <View style={styles.body}>
            <Text style={styles.title}>Your Allergies</Text>

            {loadingAllergies && (
              <Text style={styles.infoText}>Loading...</Text>
            )}

            {!loadingAllergies && allergens.length === 0 && (
              <Text style={styles.infoText}>No allergies saved</Text>
            )}

            <ScrollView style={styles.listScroll}>
              {allergens.map((item, i) => (
                <AllergenItem
                  key={item.user_allergy_id}
                  item={item}
                  index={i}
                  removeAllergy={removeAllergy}
                  loading={loading}
                />
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.closeFullBtn} onPress={handleClose}>
              <LinearGradient
                colors={["#047857", "#059669"]}
                style={styles.closeFullGrad}
              >
                <Text style={styles.closeFullText}>Close</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default AllergenModal;

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },

  outerCentering: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 22,
  },

  card: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 26,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 14,
    maxHeight: "80%",
  },

  /* HEADER */
  topBand: {
    height: 88,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },

  iconRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    borderColor: "#E5E7EB",
    backgroundColor: "#fff",
  },

  closeBtn: {
    position: "absolute",
    top: 12,
    right: 14,
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },

  /* BODY */
  body: {
    padding: 22,
    paddingTop: 18,
  },

  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 12,
  },

  infoText: {
    textAlign: "center",
    color: "#6B7280",
    fontStyle: "italic",
    marginBottom: 10,
  },

  listScroll: {
    maxHeight: 280,
    marginBottom: 16,
  },

  /* CARD ITEM */
  allergenCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#F0F0F0",
    overflow: "hidden",
    marginBottom: 8,
  },

  colorBar: {
    width: 4,
    alignSelf: "stretch",
  },

  cardBody: {
    flex: 1,
    paddingVertical: 11,
    paddingLeft: 12,
    paddingRight: 8,
  },

  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 6,
  },

  allergenName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1F2937",
  },

  cardTagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  chip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },

  chipText: {
    fontSize: 10,
    fontWeight: "700",
  },

  crossChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: "#EEF2FF",
    borderColor: "#C7D2FE",
  },

  crossChipText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#6366F1",
  },

 
  removeBtn: {
    marginRight: 12,
    padding: 6,
    borderRadius: 20,
    backgroundColor: "#FEF2F2",
    justifyContent: "center",
    alignItems: "center",
  },

  /* FOOTER BUTTON */
  closeFullBtn: {
    borderRadius: 13,
    overflow: "hidden",
  },

  closeFullGrad: {
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  closeFullText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 15,
  },
});