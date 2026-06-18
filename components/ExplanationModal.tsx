import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '@/constants/colors';
import type { ExplanationData } from '@/lib/allergenPrediction';

interface ExplanationModalProps {
  visible: boolean;
  explanation: ExplanationData | null;
  onClose: () => void;
}

export default function ExplanationModal({
  visible,
  explanation,
  onClose,
}: ExplanationModalProps) {
  const [showFoodExplanation, setShowFoodExplanation] = React.useState(false);
  
  if (!explanation) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {/* Overlay */}
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{explanation.title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Main Explanation */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>How We Made This Match</Text>
              <Text style={styles.explanationText}>{explanation.mainExplanation}</Text>
            </View>

            {/* Confidence Level */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Match Confidence</Text>
              <View style={[
                styles.confidenceBadge,
                {
                  backgroundColor:
                    explanation.confidence === 'Strong Match'
                      ? '#D4EDDA'
                      : explanation.confidence === 'Moderate Match'
                        ? '#FFF3CD'
                        : explanation.confidence === 'Possible Match'
                          ? '#E7D4F5'
                          : '#F8D7DA',
                }
              ]}>
                <Text style={[
                  styles.confidenceText,
                  {
                    color:
                      explanation.confidence === 'Strong Match'
                        ? '#155724'
                        : explanation.confidence === 'Moderate Match'
                          ? '#856404'
                          : explanation.confidence === 'Possible Match'
                            ? '#663399'
                            : '#721C24',
                  }
                ]}>
                  {explanation.confidence}
                </Text>
              </View>
            </View>

            {/* Matched Symptoms */}
            {/* {explanation.matchedSymptoms.length > 0 && (
              <View style={styles.section}>
               
                <View style={styles.list}>
                  {explanation.matchedSymptoms.map((symptom, idx) => (
                    <View key={idx} style={styles.listItem}>
                      <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                      <Text style={styles.listItemText}>
                        {symptom.symptom}
                        {symptom.severity && (
                          <Text style={styles.severity}> ({symptom.severity})</Text>
                        )}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )} */}

            {/* Matched Foods */}
            {explanation.matchedFoods.length > 0 &&
              explanation.matchedFoods[0] !== 'None identified' && (
                <View>
                  <View style={styles.section}>
                    <Text style={styles.sectionLabel}>✅ Trigger Foods (Matched)</Text>
                    <View style={styles.list}>
                      {explanation.matchedFoods.map((food, idx) => (
                        <View key={idx} style={styles.listItem}>
                          <Ionicons name="checkmark-circle" size={18} color="#22c55e" />
                          <Text style={styles.listItemText}>{food}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Food Explanation Button */}
                  <TouchableOpacity
                    style={styles.explanationButton}
                    onPress={() => setShowFoodExplanation(!showFoodExplanation)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.explanationButtonText}>
                      Why were other foods ignored?
                    </Text>
                    <Ionicons
                      name={showFoodExplanation ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color="#0ea5e9"
                    />
                  </TouchableOpacity>

                  {/* Expandable Explanation */}
                  {showFoodExplanation && (
                    <View style={styles.expandedExplanation}>
                      <View style={styles.explanationContent}>
                        <Ionicons name="information-circle" size={20} color="#0ea5e9" />
                        <Text style={styles.explanationText}>
                          The allergen was identified based on your symptoms. We then checked all foods you reported against this allergen. Only foods that are known triggers for {explanation.matchedFoods.length === 1 ? 'this allergen' : 'these allergens'} are shown above.
                        </Text>
                      </View>
                      <View style={styles.explanationNote}>
                        <Text style={styles.explanationNoteText}>
                          Other foods you selected were checked but are not linked to the detected allergen in our medical database.
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              )}

            {/* Cross Reactivity */}
            {explanation.crossReactivities.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>⚠️ Cross Reactivity Alert</Text>
                <View style={styles.alertBox}>
                  <Text style={styles.alertText}>
                    This allergen may also react with:{' '}
                    {explanation.crossReactivities.join(', ')}
                  </Text>
                </View>
              </View>
            )}

            {/* Disclaimer */}
            <View style={styles.section}>
              <View style={styles.disclaimerBox}>
                <Ionicons name="information-circle" size={20} color="#666" />
                <Text style={styles.disclaimerText}>{explanation.disclaimer}</Text>
              </View>
            </View>

            {/* Spacing at bottom */}
            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Close Button */}
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>Got It</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingTop: 20,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: fonts.poppinsBold,
    color: colors.text,
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    maxHeight: '85%',
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: fonts.poppinsSemiBold,
    color: colors.text,
    marginBottom: 10,
  },
  explanationText: {
    fontSize: 14,
    fontFamily: fonts.poppins,
    color: '#555555',
    lineHeight: 22,
  },
  confidenceBadge: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  confidenceText: {
    fontFamily: fonts.poppinsSemiBold,
    fontSize: 14,
  },
  list: {
    gap: 10,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  listItemText: {
    fontSize: 13,
    fontFamily: fonts.poppins,
    color: '#333333',
    flex: 1,
  },
  severity: {
    fontSize: 12,
    fontFamily: fonts.poppins,
    color: '#999999',
  },
  alertBox: {
    backgroundColor: '#FEF3CD',
    borderLeftWidth: 4,
    borderLeftColor: '#FFC107',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 6,
  },
  alertText: {
    fontSize: 13,
    fontFamily: fonts.poppins,
    color: '#856404',
    lineHeight: 20,
  },
  disclaimerBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'flex-start',
  },
  disclaimerText: {
    fontSize: 12,
    fontFamily: fonts.poppins,
    color: '#555555',
    flex: 1,
    lineHeight: 18,
  },
  closeButton: {
    backgroundColor: colors.primary,
    marginHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontFamily: fonts.poppinsSemiBold,
    fontSize: 16,
  },
  explanationButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginHorizontal: -20,
    marginBottom: 16,
    marginLeft: -20,
    marginRight: -20,
    backgroundColor: '#F0F9FF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderTopColor: '#E0F2FE',
    borderBottomColor: '#E0F2FE',
    
  },
  explanationButtonText: {
    fontSize: 13,
    fontFamily: fonts.poppinsSemiBold,
    color: '#0ea5e9',
    flex: 1,
  },
  expandedExplanation: {
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  explanationContent: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
//   explanationText: {
//     fontSize: 13,
//     fontFamily: fonts.poppins,
//     color: '#0c4a6e',
//     flex: 1,
//     lineHeight: 20,
//   },
  explanationNote: {
    backgroundColor: '#E0F2FE',
    borderLeftWidth: 3,
    borderLeftColor: '#0ea5e9',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 4,
  },
  explanationNoteText: {
    fontSize: 12,
    fontFamily: fonts.poppins,
    color: '#0c4a6e',
    lineHeight: 18,
  },
});