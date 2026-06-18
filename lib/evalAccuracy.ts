import { cleanText, extractIngredients, preprocessIngredientText } from './nlp';
import { batchSequentialFuzzyMatch } from './fuzzyMatcher';
import { AllergenCache, DetectedAllergen } from './allergenDetector';

/* ================================================================================
   TYPES
   ================================================================================ */
export interface TestCase {
  id: string;
  description: string;
  label_text: string;
  expected: {
    main: string[];         // expected allergen_names in main ingredients
    cross_contam: string[]; // expected allergen_names in cross-contamination zone
  };
}

export interface TestResult {
  id: string;
  description: string;
  passed: boolean;
  // Main ingredient metrics
  mainTP: number;
  mainFP: number;
  mainFN: number;
  mainPrecision: number;
  mainRecall: number;
  mainF1: number;
  // Cross-contamination metrics
  crossTP: number;
  crossFP: number;
  crossFN: number;
  crossPrecision: number;
  crossRecall: number;
  crossF1: number;
  // Debug detail
  expectedMain: string[];
  detectedMain: string[];
  expectedCross: string[];
  detectedCross: string[];
  missedMain: string[];        // FN — dangerous, allergen not caught
  falseAlarmsMain: string[];   // FP — false alert
  missedCross: string[];       // FN cross-contam
  falseAlarmsCross: string[];  // FP cross-contam
  timingMs: number;
}

export interface AccuracyReport {
  totalCases: number;
  perfectCases: number;
  // Aggregate main
  overallMainPrecision: number;
  overallMainRecall: number;
  overallMainF1: number;
  // Aggregate cross
  overallCrossPrecision: number;
  overallCrossRecall: number;
  overallCrossF1: number;
  // Safety metric — how many labels had at least one missed allergen
  labelsWithMissedAllergens: number;
  // Full results per test case
  results: TestResult[];
  // Common failure patterns
  topMissedAllergens: Array<{ name: string; count: number }>;
  topFalseAlarms: Array<{ name: string; count: number }>;
  avgTimingMs: number;
}

/* ================================================================================
   SPLIT ZONES — mirrors ScanResults.tsx logic exactly
   ================================================================================ */
function splitZones(text: string): { mainText: string; crossContamText: string } {
  const pattern =
    /may\s+contains?\s*[:\s]|\bcontains?\s*:\s*|could\s+contain[:\s]|produced\s+in[:\s]|manufactured\s+in[:\s]|made\s+in\s+a\s+facility[:\s]|traces\s+of[:\s]/i;
  const match = pattern.exec(text);
  if (!match) return { mainText: text, crossContamText: '' };
  return {
    mainText: text.slice(0, match.index).trim(),
    crossContamText: text.slice(match.index + match[0].length).trim(),
  };
}

/* ================================================================================
   DEDUPLICATION — mirrors ScanResults.tsx logic exactly
   ================================================================================ */
const SEVERITY_RANK: Record<string, number> = { severe: 3, moderate: 2, mild: 1 };

function deduplicateAllergens(allergens: DetectedAllergen[]): DetectedAllergen[] {
  const map = new Map<number, DetectedAllergen>();
  for (const a of allergens) {
    const existing = map.get(a.allergen_id);
    if (!existing) {
      map.set(a.allergen_id, a);
    } else {
      const existingRank = SEVERITY_RANK[existing.severity ?? ''] ?? 0;
      const newRank = SEVERITY_RANK[a.severity ?? ''] ?? 0;
      if (newRank > existingRank) map.set(a.allergen_id, a);
    }
  }
  return Array.from(map.values());
}

/* ================================================================================
   METRICS HELPERS
   ================================================================================ */
function calcMetrics(tp: number, fp: number, fn: number) {
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall    = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1        = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

/* ================================================================================
   CORE: Run a single test case through the exact same pipeline as ScanResults.tsx
   ================================================================================ */
async function runTestCase(
  tc: TestCase,
  cache: AllergenCache
): Promise<TestResult> {
  const start = Date.now();

  // Step 1: preprocess (mirrors ScanResults step 2)
  const processed = await preprocessIngredientText(tc.label_text).catch(() => tc.label_text);

  // Step 2: split zones (mirrors ScanResults splitMainAndCrossContamZones)
  const { mainText, crossContamText } = splitZones(processed);

  // Step 3: extract phrases
  const mainPhrases  = extractIngredients(cleanText(mainText));
  const crossPhrases = crossContamText ? extractIngredients(cleanText(crossContamText)) : [];

  // Step 4: fuzzy match + detect (mirrors ScanResults step 3)
  const [mainResults, crossResults] = await Promise.all([
    mainPhrases.length  > 0 ? batchSequentialFuzzyMatch(mainPhrases,  cache) : Promise.resolve([]),
    crossPhrases.length > 0 ? batchSequentialFuzzyMatch(crossPhrases, cache) : Promise.resolve([]),
  ]);

  // Step 5: assemble (mirrors ScanResults step 4)
  const rawMain: DetectedAllergen[] = [];
  mainResults.forEach(r => {
    r.detectedAllergens?.forEach(a => rawMain.push({ ...a, matched_word: r.correctedPhrase, cross_contamination: false }));
  });

  const rawCross: DetectedAllergen[] = [];
  crossResults.forEach(r => {
    r.detectedAllergens?.forEach(a => {
      if (a.cross_contamination) {
        rawCross.push({ ...a, matched_word: r.correctedPhrase, cross_contamination: true });
      }
    });
  });

  // Deduplicate
  const dedupedMain  = deduplicateAllergens(rawMain);
  const mainIds      = new Set(dedupedMain.map(a => a.allergen_id));
  const dedupedCross = deduplicateAllergens(rawCross).filter(a => !mainIds.has(a.allergen_id));

  // Collect allergen names
  const detectedMain  = dedupedMain.map(a => a.allergy_name);
  const detectedCross = dedupedCross.map(a => a.allergy_name);

  const expectedMain  = tc.expected.main;
  const expectedCross = tc.expected.cross_contam;

  // Calculate TP / FP / FN
  const mainTP = detectedMain.filter(a => expectedMain.includes(a)).length;
  const mainFP = detectedMain.filter(a => !expectedMain.includes(a)).length;
  const mainFN = expectedMain.filter(a => !detectedMain.includes(a)).length;

  const crossTP = detectedCross.filter(a => expectedCross.includes(a)).length;
  const crossFP = detectedCross.filter(a => !expectedCross.includes(a)).length;
  const crossFN = expectedCross.filter(a => !detectedCross.includes(a)).length;

  const mainMetrics  = calcMetrics(mainTP,  mainFP,  mainFN);
  const crossMetrics = calcMetrics(crossTP, crossFP, crossFN);

  const missedMain       = expectedMain.filter(a => !detectedMain.includes(a));
  const falseAlarmsMain  = detectedMain.filter(a => !expectedMain.includes(a));
  const missedCross      = expectedCross.filter(a => !detectedCross.includes(a));
  const falseAlarmsCross = detectedCross.filter(a => !expectedCross.includes(a));

  const passed =
    missedMain.length === 0 &&
    falseAlarmsMain.length === 0 &&
    missedCross.length === 0 &&
    falseAlarmsCross.length === 0;

  return {
    id: tc.id,
    description: tc.description,
    passed,
    mainTP, mainFP, mainFN,
    mainPrecision: mainMetrics.precision,
    mainRecall:    mainMetrics.recall,
    mainF1:        mainMetrics.f1,
    crossTP, crossFP, crossFN,
    crossPrecision: crossMetrics.precision,
    crossRecall:    crossMetrics.recall,
    crossF1:        crossMetrics.f1,
    expectedMain, detectedMain, expectedCross, detectedCross,
    missedMain, falseAlarmsMain, missedCross, falseAlarmsCross,
    timingMs: Date.now() - start,
  };
}

/* ================================================================================
   MAIN EXPORT: evaluateAccuracy
   Runs all test cases and returns a full AccuracyReport
   ================================================================================ */
export async function evaluateAccuracy(
  testCases: TestCase[],
  cache: AllergenCache
): Promise<AccuracyReport> {
  console.log(`\n${'═'.repeat(60)}`);
  console.log('  ALLERGUARD ACCURACY EVALUATION');
  console.log(`  Running ${testCases.length} test cases...`);
  console.log(`${'═'.repeat(60)}\n`);

  const results: TestResult[] = [];

  // Run all test cases (sequentially to avoid log interleaving)
  for (const tc of testCases) {
    const result = await runTestCase(tc, cache);
    results.push(result);

    // Live progress
    const icon = result.passed ? '✅' : '❌';
    console.log(`${icon} [${tc.id}] ${tc.description}`);
    if (!result.passed) {
      if (result.missedMain.length)       console.log(`       🔴 MISSED main:       ${result.missedMain.join(', ')}`);
      if (result.falseAlarmsMain.length)  console.log(`       🟡 FALSE ALARM main:  ${result.falseAlarmsMain.join(', ')}`);
      if (result.missedCross.length)      console.log(`       🔴 MISSED cross:       ${result.missedCross.join(', ')}`);
      if (result.falseAlarmsCross.length) console.log(`       🟡 FALSE ALARM cross:  ${result.falseAlarmsCross.join(', ')}`);
    }
  }

  // Aggregate metrics
  let totalMainTP = 0,  totalMainFP = 0,  totalMainFN = 0;
  let totalCrossTP = 0, totalCrossFP = 0, totalCrossFN = 0;
  const missedAllergensCount = new Map<string, number>();
  const falseAlarmCount      = new Map<string, number>();
  let totalTiming = 0;

  results.forEach(r => {
    totalMainTP  += r.mainTP;  totalMainFP  += r.mainFP;  totalMainFN  += r.mainFN;
    totalCrossTP += r.crossTP; totalCrossFP += r.crossFP; totalCrossFN += r.crossFN;
    totalTiming  += r.timingMs;

    r.missedMain.forEach(a => missedAllergensCount.set(a, (missedAllergensCount.get(a) ?? 0) + 1));
    r.missedCross.forEach(a => missedAllergensCount.set(a, (missedAllergensCount.get(a) ?? 0) + 1));
    r.falseAlarmsMain.forEach(a => falseAlarmCount.set(a, (falseAlarmCount.get(a) ?? 0) + 1));
    r.falseAlarmsCross.forEach(a => falseAlarmCount.set(a, (falseAlarmCount.get(a) ?? 0) + 1));
  });

  const overallMain  = calcMetrics(totalMainTP,  totalMainFP,  totalMainFN);
  const overallCross = calcMetrics(totalCrossTP, totalCrossFP, totalCrossFN);

  const topMissedAllergens = Array.from(missedAllergensCount.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  const topFalseAlarms = Array.from(falseAlarmCount.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  const perfectCases = results.filter(r => r.passed).length;
  const labelsWithMissedAllergens = results.filter(
    r => r.missedMain.length > 0 || r.missedCross.length > 0
  ).length;

  // Print summary
  console.log(`\n${'─'.repeat(60)}`);
  console.log('  SUMMARY');
  console.log(`${'─'.repeat(60)}`);
  console.log(`  Total test cases : ${testCases.length}`);
  console.log(`  Perfect (all correct) : ${perfectCases} / ${testCases.length} (${((perfectCases / testCases.length) * 100).toFixed(1)}%)`);
  console.log(`  Labels with MISSED allergens : ${labelsWithMissedAllergens} ⚠️`);

  console.log(`\n  MAIN INGREDIENTS`);
  console.log(`    Precision : ${(overallMain.precision * 100).toFixed(1)}%`);
  console.log(`    Recall    : ${(overallMain.recall    * 100).toFixed(1)}%  ← most critical for safety`);
  console.log(`    F1 Score  : ${(overallMain.f1        * 100).toFixed(1)}%`);

  console.log(`\n  CROSS-CONTAMINATION`);
  console.log(`    Precision : ${(overallCross.precision * 100).toFixed(1)}%`);
  console.log(`    Recall    : ${(overallCross.recall    * 100).toFixed(1)}%`);
  console.log(`    F1 Score  : ${(overallCross.f1        * 100).toFixed(1)}%`);

  console.log(`\n  PERFORMANCE`);
  console.log(`    Avg time per label : ${(totalTiming / testCases.length).toFixed(0)}ms`);

  if (topMissedAllergens.length > 0) {
    console.log(`\n  TOP MISSED ALLERGENS (add these to DB)`);
    topMissedAllergens.slice(0, 5).forEach(({ name, count }) => {
      console.log(`    🔴 ${name}: missed ${count}x`);
    });
  }

  if (topFalseAlarms.length > 0) {
    console.log(`\n  TOP FALSE ALARMS (check DB triggers or tighten fuzzy)`);
    topFalseAlarms.slice(0, 5).forEach(({ name, count }) => {
      console.log(`    🟡 ${name}: false alarm ${count}x`);
    });
  }

  console.log(`${'═'.repeat(60)}\n`);

  return {
    totalCases: testCases.length,
    perfectCases,
    overallMainPrecision: overallMain.precision,
    overallMainRecall:    overallMain.recall,
    overallMainF1:        overallMain.f1,
    overallCrossPrecision: overallCross.precision,
    overallCrossRecall:    overallCross.recall,
    overallCrossF1:        overallCross.f1,
    labelsWithMissedAllergens,
    results,
    topMissedAllergens,
    topFalseAlarms,
    avgTimingMs: totalTiming / testCases.length,
  };
}