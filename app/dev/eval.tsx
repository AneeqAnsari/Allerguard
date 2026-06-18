import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  ActivityIndicator, StyleSheet, Alert
} from 'react-native';

import { buildUnigramList, initUnigramFuse } from '../../lib/fuzzyMatcher';
import { buildAllergenCache } from '../../lib/allergenDetector';
import { evaluateAccuracy, AccuracyReport, TestResult, TestCase } from '../../lib/evalAccuracy';
import { supabase } from '../../supabase';

const TEST_CASES: TestCase[] = [
  {
    id: 'TC_001',
    description: 'Simple biscuit — wheat + egg direct',
    label_text: 'Ingredients: Wheat Flour, Sugar, Eggs, Palm Oil, Salt, Yeast, Barley Malt, Semolina.\nMay contain: Wheat, Eggs',
    expected: { main: ['Wheat allergy', 'Egg allergy'], cross_contam: [] },
  },
  {
    id: 'TC_002',
    description: 'Butter cookie — wheat + milk direct, egg cross-contam',
    label_text: 'INGREDIENTS: Wheat Flour, Butter (Milk), Sugar,\nmay traces of Eggs, Baking Powder, Salt.',
    expected: { main: ['Wheat allergy', 'Milk allergy'], cross_contam: ['Egg allergy'] },
  },
  {
    id: 'TC_003',
    description: 'Gluten-free rice product — no allergens',
    label_text: 'Ingredients: Rice Flour, Corn Starch, Vegetable Oil, Salt, Sugar, Water',
    expected: { main: [], cross_contam: [] },
  },
  {
    id: 'TC_004',
    description: 'Milk chocolate — milk + soy direct',
    label_text: 'Ingredients: Sugar, Cocoa Butter, Whole Milk Powder, Cocoa Mass, Soy Lecithin, Vanilla',
    expected: { main: ['Milk allergy', 'Soy allergy'], cross_contam: [] },
  },
  {
    id: 'TC_005',
    description: 'Peanut butter — peanut direct',
    label_text: 'Ingredients: Roasted Peanuts, Sugar, Palm Oil, Salt.\nMay contain traces of Tree Nuts',
    expected: { main: ['Peanut allergy'], cross_contam: ['Tree Nut allergy'] },
  },
  {
    id: 'TC_006',
    description: 'Pasta — semolina wheat derivative',
    label_text: 'INGREDIENTS: Durum Wheat Semolina, Water.\nContains: Wheat',
    expected: { main: ['Wheat allergy'], cross_contam: [] },
  },
  {
    id: 'TC_007',
    description: 'Yoghurt — milk direct, no others',
    label_text: 'Ingredients: Whole Milk, Live Cultures (S. thermophilus, L. bulgaricus), Sugar',
    expected: { main: ['Milk allergy'], cross_contam: [] },
  },
  {
    id: 'TC_008',
    description: 'Bread — wheat + sesame direct',
    label_text: 'Ingredients: Wheat Flour, Water, Yeast, Salt, Sesame Seeds, Sunflower Oil',
    expected: { main: ['Wheat allergy', 'Sesame allergy'], cross_contam: [] },
  },
  {
    id: 'TC_009',
    description: 'Almond bar — tree nut + milk/peanut cross-contam',
    label_text: 'Ingredients: Almonds, Sugar, Glucose Syrup, Dark Chocolate.\nManufactured in a facility that also processes Milk and Peanuts',
    expected: { main: ['Tree Nut allergy'], cross_contam: ['Milk allergy', 'Peanut allergy'] },
  },
  {
    id: 'TC_010',
    description: 'OCR typo — milck instead of milk',
    label_text: 'Ingredients: Wheaat Flour, Milck, Suggar, Buttr, Eggs',
    expected: { main: ['Wheat allergy', 'Milk allergy', 'Egg allergy'], cross_contam: [] },
  },
  {
    id: 'TC_011',
    description: 'Soy sauce — wheat + soy direct',
    label_text: 'Ingredients: Water, Soybean, Wheat, Salt, Sodium Benzoate',
    expected: { main: ['Wheat allergy', 'Soy allergy'], cross_contam: [] },
  },
  {
    id: 'TC_012',
    description: 'Egg noodles — wheat + egg direct',
    label_text: 'INGREDIENTS: Wheat Flour, Eggs, Water, Salt.\nContains: Wheat, Egg',
    expected: { main: ['Wheat allergy', 'Egg allergy'], cross_contam: [] },
  },
  {
    id: 'TC_013',
    description: 'Whey protein — milk derivative',
    label_text: 'Ingredients: Whey Protein Concentrate (Milk), Cocoa, Sugar, Soy Lecithin',
    expected: { main: ['Milk allergy', 'Soy allergy'], cross_contam: [] },
  },
  {
    id: 'TC_014',
    description: 'Casein — hidden milk derivative',
    label_text: 'Ingredients: Water, Sodium Caseinate, Vegetable Oil, Sugar, Salt',
    expected: { main: ['Milk allergy'], cross_contam: [] },
  },
  {
    id: 'TC_015',
    description: 'Fish sauce — fish direct',
    label_text: 'Ingredients: Fish (Anchovy), Salt, Sugar, Water.\nContains: Fish',
    expected: { main: ['Fish allergy'], cross_contam: [] },
  },
  {
    id: 'TC_016',
    description: 'Shrimp crackers — shellfish direct',
    label_text: 'Ingredients: Tapioca Starch, Shrimp, Salt, Sugar, Vegetable Oil.\nContains: Crustacean Shellfish',
    expected: { main: ['Shellfish allergy'], cross_contam: [] },
  },
  {
    id: 'TC_017',
    description: 'Mustard dressing — mustard direct',
    label_text: 'Ingredients: Water, Mustard Seed, Vinegar, Salt, Turmeric, Sugar',
    expected: { main: ['Mustard allergy'], cross_contam: [] },
  },
  {
    id: 'TC_018',
    description: 'Celery soup — celery + milk direct',
    label_text: 'Ingredients: Water, Celery, Onion, Carrots, Salt, Pepper, Cream (Milk)',
    expected: { main: ['Celery allergy', 'Milk allergy'], cross_contam: [] },
  },
  {
    id: 'TC_019',
    description: 'Lupin pasta — lupin + egg direct',
    label_text: 'Ingredients: Lupin Flour, Rice Flour, Egg White, Water, Salt',
    expected: { main: ['Lupin allergy', 'Egg allergy'], cross_contam: [] },
  },
  {
    id: 'TC_020',
    description: 'Tahini — sesame direct',
    label_text: 'Ingredients: Sesame Seeds (100%).\nContains: Sesame',
    expected: { main: ['Sesame allergy'], cross_contam: [] },
  },
  {
    id: 'TC_021',
    description: 'Complex label — multiple allergens + cross-contam',
    label_text: 'Ingredients: Wheat Flour, Sugar, Butter (Milk), Eggs, Almonds, Soy Lecithin, Salt, Baking Powder.\nMay contain: Peanuts, Sesame',
    expected: {
      main: ['Wheat allergy', 'Milk allergy', 'Egg allergy', 'Tree Nut allergy', 'Soy allergy'],
      cross_contam: ['Peanut allergy', 'Sesame allergy'],
    },
  },
  {
    id: 'TC_022',
    description: 'Parenthetical milk in butter',
    label_text: 'INGREDIENTS: Enriched Flour (Wheat), Butter (Cream, Salt), Sugar, Vanilla Extract',
    expected: { main: ['Wheat allergy', 'Milk allergy'], cross_contam: [] },
  },
  {
    id: 'TC_023',
    description: 'Barley malt — gluten cereal derivative',
    label_text: 'Ingredients: Barley Malt, Wheat Flour, Hops, Water, Yeast',
    expected: { main: ['Wheat allergy', 'Gluten allergy'], cross_contam: [] },
  },
  {
    id: 'TC_024',
    description: 'OCR noise — 0 instead of O in Oil',
    label_text: 'Ingredients: Wheat Fl0ur, Palm 0il, Sugar, Salt, Eg9s',
    expected: { main: ['Wheat allergy', 'Egg allergy'], cross_contam: [] },
  },
  {
    id: 'TC_025',
    description: 'Negation — free from should not trigger',
    label_text: 'Ingredients: Rice, Corn Oil, Salt, Sugar.\nFree from Gluten, Milk, Eggs, Nuts',
    expected: { main: [], cross_contam: [] },
  },
  {
    id: 'TC_026',
    description: 'Seitan — pure wheat gluten',
    label_text: 'Ingredients: Vital Wheat Gluten, Soy Sauce, Garlic, Ginger, Sesame Oil',
    expected: { main: ['Wheat allergy', 'Soy allergy', 'Sesame allergy'], cross_contam: [] },
  },
  {
    id: 'TC_027',
    description: 'Couscous — wheat derivative',
    label_text: 'Ingredients: Couscous (Durum Wheat Semolina), Salt',
    expected: { main: ['Wheat allergy'], cross_contam: [] },
  },
  {
    id: 'TC_028',
    description: 'May contains with space before colon — OCR format',
    label_text: 'Ingredients: Rice Flour, Potato Starch, Salt, Sugar.\nMay contains : Wheat, Milk',
    expected: { main: [], cross_contam: ['Wheat allergy', 'Milk allergy'] },
  },
  {
    id: 'TC_029',
    description: 'Produced in facility format',
    label_text: 'Ingredients: Oats, Honey, Raisins, Sunflower Seeds.\nProduced in a facility that handles Nuts, Milk and Wheat',
    expected: { main: [], cross_contam: ['Tree Nut allergy', 'Milk allergy', 'Wheat allergy'] },
  },
  {
    id: 'TC_030',
    description: 'Traces of format',
    label_text: 'Ingredients: Dark Chocolate, Sugar, Cocoa Butter, Vanilla.\nMay contain traces of Milk, Nuts',
    expected: { main: [], cross_contam: ['Milk allergy', 'Tree Nut allergy'] },
  },
  {
    id: 'TC_031',
    description: 'Spelt — ancient wheat variety',
    label_text: 'Ingredients: Spelt Flour, Water, Salt, Yeast.\nContains Gluten',
    expected: { main: ['Wheat allergy'], cross_contam: [] },
  },
  {
    id: 'TC_032',
    description: 'Lactalbumin — hidden milk protein',
    label_text: 'Ingredients: Water, Lactalbumin, Sugar, Vegetable Oil, Salt',
    expected: { main: ['Milk allergy'], cross_contam: [] },
  },
  {
    id: 'TC_033',
    description: 'Walnut — tree nut direct + peanut cross-contam',
    label_text: 'Ingredients: Walnuts, Honey, Oats, Cinnamon.\nMay contain: Peanuts',
    expected: { main: ['Tree Nut allergy'], cross_contam: ['Peanut allergy'] },
  },
  {
    id: 'TC_034',
    description: 'Hazelnut spread — tree nut + milk + soy direct',
    label_text: 'Ingredients: Sugar, Palm Oil, Hazelnuts, Cocoa, Skim Milk Powder, Whey (Milk), Lecithin (Soy)',
    expected: { main: ['Tree Nut allergy', 'Milk allergy', 'Soy allergy'], cross_contam: [] },
  },
  {
    id: 'TC_035',
    description: 'Cracker — wheat+sesame direct, milk+egg+soy+nuts cross-contam',
    label_text: 'Ingredients: Wheat Flour, Sesame Seeds, Sunflower Oil, Salt, Yeast.\nMay contain: Milk, Eggs, Soy, Tree Nuts',
    expected: {
      main: ['Wheat allergy', 'Sesame allergy'],
      cross_contam: ['Milk allergy', 'Egg allergy', 'Soy allergy', 'Tree Nut allergy'],
    },
  },
  {
    id: 'TC_036',
    description: 'No allergen label — purely safe product',
    label_text: 'Ingredients: Water, Salt, Citric Acid, Ascorbic Acid',
    expected: { main: [], cross_contam: [] },
  },
  {
    id: 'TC_037',
    description: 'Buckwheat — NOT wheat, gluten free',
    label_text: 'Ingredients: Buckwheat Flour, Water, Salt.\nGluten Free',
    expected: { main: [], cross_contam: [] },
  },
  {
    id: 'TC_038',
    description: 'OCR typos — eggz, wheet, soya, buttr, milck',
    label_text: 'INGREDIANTS: Wheet Flour, Soya Lecithin, Eggz, Buttr (Milck), Salt',
    expected: { main: ['Wheat allergy', 'Soy allergy', 'Egg allergy', 'Milk allergy'], cross_contam: [] },
  },
  {
    id: 'TC_039',
    description: 'Mid-sentence contains — must NOT split as cross-contam',
    label_text: 'Ingredients: Tomato, Garlic, Onion, Olive Oil, Salt, Pepper. This sauce contains no allergens.',
    expected: { main: [], cross_contam: [] },
  },
  {
    id: 'TC_040',
    description: 'Full multi-allergen baked good',
    label_text: 'Ingredients: Wheat Flour, Whole Milk, Eggs, Butter (Milk), Sugar, Almonds, Cashews, Soy Flour, Salt.\nMay contain: Peanuts, Sesame Seeds',
    expected: {
      main: ['Wheat allergy', 'Milk allergy', 'Egg allergy', 'Tree Nut allergy', 'Soy allergy'],
      cross_contam: ['Peanut allergy', 'Sesame allergy'],
    },
  },
];

/* ================================================================================
   GAUGE HELPERS
   ================================================================================ */
const GAUGE_COLORS = {
  good:    '#2ECC71',
  warning: '#F39C12',
  danger:  '#E74C3C',
};

function gaugeColor(value: number): string {
  if (value >= 0.9) return GAUGE_COLORS.good;
  if (value >= 0.7) return GAUGE_COLORS.warning;
  return GAUGE_COLORS.danger;
}

function pct(value: number): string {
  return (value * 100).toFixed(1) + '%';
}

/* ---- Metric card ---- */
interface MetricCardProps {
  label: string;
  value: number;
  subtitle?: string;
}

const MetricCard = ({ label, value, subtitle }: MetricCardProps) => (
  <View style={[styles.metricCard, { borderLeftColor: gaugeColor(value) }]}>
    <Text style={styles.metricLabel}>{label}</Text>
    <Text style={[styles.metricValue, { color: gaugeColor(value) }]}>{pct(value)}</Text>
    {subtitle ? <Text style={styles.metricSubtitle}>{subtitle}</Text> : null}
  </View>
);

/* ---- Test case row ---- */
interface TestCaseRowProps {
  result: TestResult;
}

const TestCaseRow = ({ result }: TestCaseRowProps) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <TouchableOpacity
      style={[styles.testRow, result.passed ? styles.testRowPass : styles.testRowFail]}
      onPress={() => setExpanded(!expanded)}
    >
      <View style={styles.testRowHeader}>
        <Text style={styles.testIcon}>{result.passed ? '✅' : '❌'}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.testId}>{result.id}</Text>
          <Text style={styles.testDesc} numberOfLines={expanded ? undefined : 1}>
            {result.description}
          </Text>
        </View>
        <Text style={styles.testTiming}>{result.timingMs}ms</Text>
      </View>

      {expanded ? (
        <View style={styles.testDetail}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Expected main:</Text>
            <Text style={styles.detailValue}>
              {result.expectedMain.length > 0 ? result.expectedMain.join(', ') : 'none'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Detected main:</Text>
            <Text style={styles.detailValue}>
              {result.detectedMain.length > 0 ? result.detectedMain.join(', ') : 'none'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Expected cross:</Text>
            <Text style={styles.detailValue}>
              {result.expectedCross.length > 0 ? result.expectedCross.join(', ') : 'none'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Detected cross:</Text>
            <Text style={styles.detailValue}>
              {result.detectedCross.length > 0 ? result.detectedCross.join(', ') : 'none'}
            </Text>
          </View>
          {result.missedMain.length > 0 ? (
            <Text style={styles.missed}>🔴 MISSED: {result.missedMain.join(', ')}</Text>
          ) : null}
          {result.falseAlarmsMain.length > 0 ? (
            <Text style={styles.falseAlarm}>🟡 FALSE ALARM: {result.falseAlarmsMain.join(', ')}</Text>
          ) : null}
          {result.missedCross.length > 0 ? (
            <Text style={styles.missed}>🔴 MISSED CROSS: {result.missedCross.join(', ')}</Text>
          ) : null}
          {result.falseAlarmsCross.length > 0 ? (
            <Text style={styles.falseAlarm}>🟡 FALSE ALARM CROSS: {result.falseAlarmsCross.join(', ')}</Text>
          ) : null}
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

/* ================================================================================
   MAIN SCREEN
   ================================================================================ */
export default function EvalScreen() {
  const [running, setRunning]       = useState(false);
  const [report, setReport]         = useState<AccuracyReport | null>(null);
  const [filterFail, setFilterFail] = useState(false);

  // ── SET THIS to a Supabase user that has ALL allergens enabled ──────────────
const TEST_USER_ID = 'b63a953a-982c-4175-a60a-e38eab908e73';
console.log('🧪 Supabase client:', !!supabase); 
  const runEval = async () => {
    console.log('🧪 runEval fired');
    console.log('🧪 TEST_USER_ID:', TEST_USER_ID);
    console.log('🧪 test cases count:', TEST_CASES.length);

// if (!TEST_USER_ID || TEST_USER_ID === 'b63a953a-982c-4175-a60a-e38eab908e73') {
//   Alert.alert('Setup needed', 'Set TEST_USER_ID to a real Supabase user UUID');
//   return;
// }

    setRunning(true);
    setReport(null);

    try {
      // Step 1: build unigrams
      console.log('🧪 Step 1: buildUnigramList...');
      let unigramList: string[] = [];
      try {
        unigramList = await buildUnigramList();
        console.log('🧪 Step 1 DONE — unigrams:', unigramList.length);
      } catch (err: any) {
        console.error('🧪 Step 1 FAILED:', err?.message ?? err);
        throw new Error('buildUnigramList failed: ' + (err?.message ?? String(err)));
      }

      // Step 2: build allergen cache
      console.log('🧪 Step 2: buildAllergenCache for user:', TEST_USER_ID);
      let cache;
      try {
        cache = await buildAllergenCache(TEST_USER_ID);
        console.log('🧪 Step 2 DONE — cache:', cache ? 'OK' : 'NULL (no allergens for this user)');
      } catch (err: any) {
        console.error('🧪 Step 2 FAILED:', err?.message ?? err);
        throw new Error('buildAllergenCache failed: ' + (err?.message ?? String(err)));
      }

      if (!cache) {
        throw new Error('No allergen cache for user ' + TEST_USER_ID + '. Check user_allergies table has rows for this user.');
      }

      // Step 3: init fuse
      console.log('🧪 Step 3: initUnigramFuse...');
      initUnigramFuse(unigramList);
      console.log('🧪 Step 3 DONE — Fuse ready');

      // Step 4: run evaluation
      console.log('🧪 Step 4: running evaluateAccuracy on', TEST_CASES.length, 'cases...');
      const result = await evaluateAccuracy(TEST_CASES, cache);
      setReport(result);
      console.log('🧪 DONE — perfect:', result.perfectCases, '/', result.totalCases);
    } catch (e: any) {
      console.error('🧪 Eval error:', e);
      Alert.alert('Eval Error', e?.message ?? String(e));
    } finally {
      setRunning(false);
    }
  };

  const displayResults = report
    ? filterFail ? report.results.filter(r => !r.passed) : report.results
    : [];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>🧪 AllerGuard Accuracy Eval</Text>
      <Text style={styles.subtitle}>{TEST_CASES.length} test cases · Dev only</Text>

      <TouchableOpacity
        style={[styles.runButton, running ? styles.runButtonDisabled : null]}
        onPress={runEval}
        disabled={running}
      >
        {running
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.runButtonText}>▶ Run Evaluation</Text>
        }
      </TouchableOpacity>

      {running ? (
        <Text style={styles.runningText}>Running {TEST_CASES.length} test cases... check Metro logs</Text>
      ) : null}

      {report ? (
        <>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreTitle}>
              {report.perfectCases}/{report.totalCases} perfect
              {' '}({((report.perfectCases / report.totalCases) * 100).toFixed(0)}%)
            </Text>
            {report.labelsWithMissedAllergens > 0 ? (
              <Text style={styles.dangerText}>
                ⚠️ {report.labelsWithMissedAllergens} labels had MISSED allergens
              </Text>
            ) : null}
          </View>

          <Text style={styles.sectionTitle}>Main Ingredients</Text>
          <View style={styles.metricsRow}>
            <MetricCard label="Precision" value={report.overallMainPrecision} />
            <MetricCard label="Recall" value={report.overallMainRecall} subtitle="safety critical" />
            <MetricCard label="F1" value={report.overallMainF1} />
          </View>

          <Text style={styles.sectionTitle}>Cross-Contamination</Text>
          <View style={styles.metricsRow}>
            <MetricCard label="Precision" value={report.overallCrossPrecision} />
            <MetricCard label="Recall"    value={report.overallCrossRecall} />
            <MetricCard label="F1"        value={report.overallCrossF1} />
          </View>

          {report.topMissedAllergens.length > 0 ? (
            <View style={styles.issueBox}>
              <Text style={styles.issueTitle}>🔴 Most Missed (add to DB)</Text>
              {report.topMissedAllergens.map(({ name, count }) => (
                <Text key={name} style={styles.issueItem}>{name}: missed {count}×</Text>
              ))}
            </View>
          ) : null}

          {report.topFalseAlarms.length > 0 ? (
            <View style={[styles.issueBox, styles.issueBoxWarning]}>
              <Text style={styles.issueTitle}>🟡 Most Common False Alarms</Text>
              {report.topFalseAlarms.map(({ name, count }) => (
                <Text key={name} style={styles.issueItem}>{name}: {count}×</Text>
              ))}
            </View>
          ) : null}

          <Text style={styles.perfText}>⏱ Avg {report.avgTimingMs.toFixed(0)}ms per label</Text>

          <View style={styles.filterRow}>
            <Text style={styles.sectionTitle}>Test Cases</Text>
            <TouchableOpacity
              style={[styles.filterBtn, filterFail ? styles.filterBtnActive : null]}
              onPress={() => setFilterFail(!filterFail)}
            >
              <Text style={styles.filterBtnText}>
                {filterFail ? 'Show all' : 'Failures only'}
              </Text>
            </TouchableOpacity>
          </View>

          {displayResults.map(r => (
            <TestCaseRow key={r.id} result={r} />
          ))}

          {filterFail && displayResults.length === 0 ? (
            <Text style={styles.allPassText}>🎉 All test cases passed!</Text>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#F8F9FA', padding: 16 },
  title:              { fontSize: 22, fontWeight: '800', color: '#1A1A2E', marginTop: 40, marginBottom: 4 },
  subtitle:           { fontSize: 13, color: '#666', marginBottom: 20 },
  runButton:          { backgroundColor: '#E63946', borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16 },
  runButtonDisabled:  { backgroundColor: '#999' },
  runButtonText:      { color: '#fff', fontWeight: '700', fontSize: 16 },
  runningText:        { textAlign: 'center', color: '#666', marginBottom: 16 },
  scoreBox:           { backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 16, alignItems: 'center', elevation: 2 },
  scoreTitle:         { fontSize: 20, fontWeight: '800', color: '#1A1A2E' },
  dangerText:         { color: '#E63946', fontWeight: '600', marginTop: 8, textAlign: 'center' },
  sectionTitle:       { fontSize: 15, fontWeight: '700', color: '#333', marginBottom: 8, marginTop: 12 },
  metricsRow:         { flexDirection: 'row', gap: 8, marginBottom: 4 },
  metricCard:         { flex: 1, backgroundColor: '#fff', borderRadius: 8, padding: 10, borderLeftWidth: 4, elevation: 1 },
  metricLabel:        { fontSize: 11, color: '#666', fontWeight: '600' },
  metricValue:        { fontSize: 20, fontWeight: '800', marginVertical: 2 },
  metricSubtitle:     { fontSize: 9, color: '#999', fontStyle: 'italic' },
  issueBox:           { backgroundColor: '#FFF5F5', borderRadius: 8, padding: 12, marginTop: 12, borderLeftWidth: 4, borderLeftColor: '#E63946' },
  issueBoxWarning:    { backgroundColor: '#FFFBF0', borderLeftColor: '#F39C12' },
  issueTitle:         { fontWeight: '700', fontSize: 13, marginBottom: 6, color: '#333' },
  issueItem:          { fontSize: 13, color: '#555', marginBottom: 2 },
  perfText:           { textAlign: 'center', color: '#999', fontSize: 12, marginTop: 8, marginBottom: 12 },
  filterRow:          { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  filterBtn:          { backgroundColor: '#EEE', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 6 },
  filterBtnActive:    { backgroundColor: '#E63946' },
  filterBtnText:      { fontSize: 12, fontWeight: '600', color: '#333' },
  testRow:            { borderRadius: 8, padding: 12, marginBottom: 6, elevation: 1 },
  testRowPass:        { backgroundColor: '#F0FFF4', borderLeftWidth: 3, borderLeftColor: '#2ECC71' },
  testRowFail:        { backgroundColor: '#FFF5F5', borderLeftWidth: 3, borderLeftColor: '#E63946' },
  testRowHeader:      { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  testIcon:           { fontSize: 16 },
  testId:             { fontWeight: '700', fontSize: 12, color: '#333' },
  testDesc:           { fontSize: 12, color: '#555', marginTop: 2 },
  testTiming:         { fontSize: 11, color: '#999', minWidth: 40, textAlign: 'right' },
  testDetail:         { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEE' },
  detailRow:          { flexDirection: 'row', marginBottom: 4, flexWrap: 'wrap' },
  detailLabel:        { fontSize: 11, fontWeight: '600', color: '#666', width: 110 },
  detailValue:        { fontSize: 11, color: '#333', flex: 1 },
  missed:             { color: '#E63946', fontWeight: '700', fontSize: 12, marginTop: 4 },
  falseAlarm:         { color: '#F39C12', fontWeight: '700', fontSize: 12, marginTop: 4 },
  allPassText:        { textAlign: 'center', color: '#2ECC71', fontWeight: '700', fontSize: 16, marginTop: 20 },
});