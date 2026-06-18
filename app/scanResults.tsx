import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import {
  cleanText,
  normalizeText,
  extractIngredients,
  preprocessIngredientText,
} from '../lib/nlp';

import {
  buildUnigramList,
  initUnigramFuse,
  batchSequentialFuzzyMatch,
  SequentialMatchResult,
} from '../lib/fuzzyMatcher';

import {
  buildAllergenCache,
  AllergenCache,
  DetectedAllergen,
} from '../lib/allergenDetector';

import {
  loadCacheIfValid,
  saveToCache,
  setMemoryCache,
  getMemoryCache,
  onAllergenCacheInvalidated,
} from '../lib/allergenCache';

import { saveScanToBackend } from '../lib/saveScan';


const fuzzyResultsCacheStore = new Map<string, DetectedAllergen[]>();
const preprocessCacheStore   = new Map<string, string>();

const unsubscribeInvalidation = onAllergenCacheInvalidated(() => {
  const fuzzySize = fuzzyResultsCacheStore.size;
  const prepSize  = preprocessCacheStore.size;
  fuzzyResultsCacheStore.clear();
  preprocessCacheStore.clear();
  console.log(
    `🗑️ [ScanResults] Fuzzy cache cleared (${fuzzySize} entries), ` +
    `preprocess cache cleared (${prepSize} entries)`
  );
});


function splitMainAndCrossContamZones(text: string): {
  mainText: string;
  crossContamText: string;
} {
  const crossContamPattern =
    /may\s+contain[:\s]|could\s+contain[:\s]|produced\s+in[:\s]|manufactured\s+in[:\s]|made\s+in\s+a\s+facility[:\s]|traces\s+of[:\s]/i;

  const match = crossContamPattern.exec(text);
  if (!match) return { mainText: text, crossContamText: '' };

  const mainText        = text.slice(0, match.index).trim();
  const crossContamText = text.slice(match.index + match[0].length).trim();

  console.log('🔪 Split main text:', mainText);
  console.log('⚠️ Split cross-contam text:', crossContamText);
  return { mainText, crossContamText };
}

function groupByAllergyName(
  allergens: DetectedAllergen[]
): Record<string, DetectedAllergen[]> {
  return allergens.reduce<Record<string, DetectedAllergen[]>>((acc, a) => {
    const key = a.allergy_name ?? 'Unknown Allergen';
    if (!acc[key]) acc[key] = [];
    acc[key].push(a);
    return acc;
  }, {});
}

type Phase = 'idle' | 'loading' | 'analyzing' | 'done';

const ScanResults: React.FC = () => {
  const params        = useLocalSearchParams<{ extractedText?: string; userId?: string; ts?: string }>();
  const extractedText = params.extractedText ?? '';
  const userId        = (params.userId ?? '').trim();
  const ts            = params.ts ?? '';

  const [phase, setPhase]                         = useState<Phase>('idle');
  const [detectedAllergens, setDetectedAllergens] = useState<DetectedAllergen[]>([]);

  const preprocessCache   = useRef(preprocessCacheStore);
  const fuzzyResultsCache = useRef(fuzzyResultsCacheStore);

  useEffect(() => {
    if (!extractedText || !userId) return;

    setPhase('loading');
    setDetectedAllergens([]);

    setTimeout(() => {
      (async () => {
        try {
          console.log('\n🚀 PIPELINE START');
          const t0 = Date.now();

        
          const [allergenCache, translatedText] = await Promise.all([

           
            (async (): Promise<AllergenCache | null> => {
              console.log('🚀 STEP 1: Initializing...');

              const memory = getMemoryCache(userId);
              if (memory?.resolvedCache) {
                console.log('⚡ LEVEL 1 Memory hit — re-fetching user profile only');
                initUnigramFuse(memory.unigramList);
                const freshCache = await buildAllergenCache(userId, memory.resolvedCache);
                if (freshCache) setMemoryCache(memory.allergenCache, memory.unigramList, freshCache, userId);
                return freshCache;
              }

             
              const cached = await loadCacheIfValid();
              if (cached) {
                console.log('⚡ LEVEL 2 AsyncStorage hit — 1 Supabase call (user_allergies only)');
                const freshCache = await buildAllergenCache(userId, cached.allergenCache);
                initUnigramFuse(cached.unigramList);
                if (freshCache) setMemoryCache(cached.allergenCache, cached.unigramList, freshCache, userId);
                console.log('✅ Init complete (from AsyncStorage)');
                return freshCache;
              }

              console.log('🌐 LEVEL 3 Cache miss — fetching from Supabase');
              const { supabase } = await import('../supabase');
              const [{ data: triggers }, { data: variants }] = await Promise.all([
                supabase.from('allergen_triggers').select('trigger_id, allergen_id, common_names, scientific_names, allergens(allergy_name)'),
                supabase.from('allergen_variants').select('name, allergen_triggers(allergen_id, allergens(allergy_name))'),
              ]);
              const preFetched = { triggers: triggers ?? [], variants: variants ?? [] };

              const [unigramList, freshCache] = await Promise.all([
                buildUnigramList(preFetched),
                buildAllergenCache(userId, null, preFetched),
              ]);
              initUnigramFuse(unigramList);

              if (freshCache) {
                saveToCache(freshCache, unigramList).catch(e =>
                  console.warn('⚠️ Background cache save failed:', e)
                );
                setMemoryCache(freshCache, unigramList, freshCache, userId);
              }
              console.log('✅ Init complete (from Supabase)');
              return freshCache;
            })(),

            (async (): Promise<string> => {
              console.log('📝 STEP 2: Preprocessing text...');
              const cached = preprocessCache.current.get(extractedText);
              if (cached) { console.log('⚡ Preprocess cache hit — 0ms'); return cached; }
              try {
                const processed = await preprocessIngredientText(extractedText);
                console.log('📝 Preprocessed text:', processed);
                preprocessCache.current.set(extractedText, processed);
                return processed;
              } catch (err) {
                console.error('❌ Preprocessing error:', err);
                return extractedText;
              }
            })(),
          ]);

          console.log(`⏱️ T1 Step1+2 done: ${Date.now() - t0}ms`);

          if (!allergenCache) {
            console.warn('⚠️ No allergen cache — aborting pipeline');
            setPhase('done');
            return;
          }

          setPhase('analyzing');
          console.log(`⏱️ T2 analyzing start: ${Date.now() - t0}ms`);

      
          console.log('\n🟢 STEP 3: TRANSLATED TEXT');
          console.log(translatedText);

          const { mainText, crossContamText } = splitMainAndCrossContamZones(translatedText);

          const cleanedMain        = cleanText(mainText);
          const mainPhrases        = extractIngredients(cleanedMain);
        
          const cleanedCrossContam = crossContamText ? cleanText(crossContamText) : '';
          const crossContamPhrases = cleanedCrossContam ? extractIngredients(cleanedCrossContam) : [];

          console.log('\n📝 CLEANED MAIN TEXT:', cleanedMain);
          console.log('\n🍽️ MAIN INGREDIENT PHRASES');
          console.table(mainPhrases);
          console.log('\n⚠️ CLEANED CROSS-CONTAM TEXT:', cleanedCrossContam);
          console.log('\n⚠️ CROSS-CONTAM INGREDIENT PHRASES');
          console.table(crossContamPhrases);

          if (mainPhrases.length === 0 && crossContamPhrases.length === 0) {
            console.log('⚠️ No ingredient phrases found');
            setPhase('done');
            return;
          }

          console.log('\n🔄 STARTING PARALLEL FUZZY MATCHING + DETECTION');
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

          
          const fuzzyKey    = [...mainPhrases].sort().join('|') + '||' + [...crossContamPhrases].sort().join('|');
          const cachedFuzzy = fuzzyResultsCache.current.get(fuzzyKey);

          if (cachedFuzzy) {
            console.log('⚡ Fuzzy cache hit — skipping matching');
            console.log(`⏱️ T3 total done: ${Date.now() - t0}ms`);
            setDetectedAllergens(cachedFuzzy);
            setPhase('done');
            return;
          }

      
          const [mainResults, crossResults]: [SequentialMatchResult[], SequentialMatchResult[]] =
            await Promise.all([
              mainPhrases.length > 0
                ? batchSequentialFuzzyMatch(mainPhrases, allergenCache)
                : Promise.resolve([]),
              crossContamPhrases.length > 0
                ? batchSequentialFuzzyMatch(crossContamPhrases, allergenCache)
                : Promise.resolve([]),
            ]);

          console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('🟢 STEP 3 RESULTS');
          console.log(`✅ Main: ${mainResults.length}/${mainPhrases.length} with allergens`);
          console.log(`⚠️ Cross-contam: ${crossResults.length}/${crossContamPhrases.length} with allergens`);

          mainResults.forEach((result, idx) => {
            console.log(`\n  Main #${idx + 1}: "${result.originalPhrase}"`);
            console.log(`     Corrected: "${result.correctedPhrase}"`);
            console.log(`     Stopped at: "${result.stoppedAtWord}" (word #${result.wordIndex + 1})`);
            console.log(`     Allergens: ${result.detectedAllergens?.map(a => a.allergy_name).join(', ')}`);
          });

          crossResults.forEach((result, idx) => {
            console.log(`\n  Cross-contam #${idx + 1}: "${result.originalPhrase}"`);
            console.log(`     Corrected: "${result.correctedPhrase}"`);
            console.log(`     Allergens: ${result.detectedAllergens?.map(a => a.allergy_name).join(', ')}`);
          });

 
          const allAllergens: DetectedAllergen[] = [];

        
          mainResults.forEach(result => {
            result.detectedAllergens?.forEach(allergen => {
              allAllergens.push({
                ...allergen,
                matched_word:        result.correctedPhrase,
                cross_contamination: false,   
              });
            });
          });

      
          crossResults.forEach(result => {
            result.detectedAllergens?.forEach(allergen => {
          
              if (!allergen.cross_contamination) {
                console.log(
                  `  ⏭️ Skipping cross-contam warning for "${allergen.allergy_name}" ` +
                  `— user has cross_contamination: false in profile`
                );
                return;
              }
              allAllergens.push({
                ...allergen,
                matched_word:        result.correctedPhrase,
                cross_contamination: true,    // explicitly mark as cross-contam
              });
            });
          });

          const mainAllergens            = allAllergens.filter(a => !a.cross_contamination);
          const crossContamOnlyAllergens = allAllergens.filter(a => a.cross_contamination);

          console.log('\n✅ FINAL MAIN ALLERGENS');
          console.table(mainAllergens);
          console.log('\n⚠️ FINAL CROSS-CONTAMINATION ALLERGENS');
          console.table(crossContamOnlyAllergens);

          fuzzyResultsCache.current.set(fuzzyKey, allAllergens);
          console.log('💾 Fuzzy cache saved. Key:', fuzzyKey);
          console.log('🗂️ Cache size after save:', fuzzyResultsCache.current.size);
          console.log(`⏱️ T3 total done: ${Date.now() - t0}ms`);

          setDetectedAllergens(allAllergens);
          setPhase('done');

          /* ── Log Step 4 UI output ──────────────────────────────────────── */
          if (allAllergens.length === 0) {
            console.log('🟣 STEP 4: UI RESULT → No allergens shown to user');
          } else {
            console.log('\n🟣 STEP 4: FINAL UI ALLERGEN RESULTS');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            allAllergens.forEach((a, index) => {
              console.log(`
#${index + 1}
 Allergen Name       : ${a.allergy_name}
  Corrected Phrase   : ${a.matched_word}
  Cross Contamination: ${a.cross_contamination ? 'YES ⚠️' : 'NO'}
 Severity            : ${a.severity ?? 'N/A'}
 Match Level         : ${a.match_level}
 Allergen Tier       : ${a.allergen_tier === 1 ? 'Main Allergy' : 'E-Number Sensitivity'}`);
            });
          }

          /* ── Save to backend (non-blocking) ─────────────────────────────── */
          saveScanToBackend({
            userId,
            rawText:               extractedText,
            cleanedText:           cleanText(translatedText),
            ingredients:           extractIngredients(cleanText(translatedText)),
            detectedAllergens:     allAllergens,
            hasCrossContamination: crossContamOnlyAllergens.length > 0,
          })
            .then(() => console.log('✅ Scan data saved successfully'))
            .catch(err => console.error('❌ Error saving scan data:', err));

        } catch (error) {
          console.error('❌ Pipeline error:', error);
          setPhase('done');
        }
      })();
    }, 50);
  }, [userId, extractedText, ts]);

  /* ── Render ──────────────────────────────────────────────────────────────── */

  if (!extractedText) {
    return <Text style={styles.noText}>No extracted text to analyze</Text>;
  }

  if (phase === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#E63946" />
        <Text style={styles.loadingText}>Processing text...</Text>
      </View>
    );
  }

  if (phase === 'analyzing') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#E63946" />
        <Text style={styles.loadingText}>Analyzing ingredients</Text>
      </View>
    );
  }

  const mainAllergens            = detectedAllergens.filter(a => !a.cross_contamination);
  const crossContamOnlyAllergens = detectedAllergens.filter(a => a.cross_contamination);

  /* Group both lists by allergy_name before rendering */
  const groupedMain       = groupByAllergyName(mainAllergens);
  const groupedCrossContam = groupByAllergyName(crossContamOnlyAllergens);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.allergenBox}>
        <Text style={styles.mainHeading}>Detected Allergens</Text>

        {/* ── Main Allergens (grouped) ────────────────────────────────── */}
        {Object.keys(groupedMain).length > 0 ? (
          Object.entries(groupedMain).map(([allergyName, items]) => {
            const first = items[0];
            /* Deduplicate matched_word values across all items in this group */
            const foundInList = [
              ...new Set(items.map(a => a.matched_word).filter(Boolean)),
            ];

            return (
              <View key={`main-${allergyName}`} style={styles.allergenItem}>
                <View style={styles.allergenHeader}>
                  <Text style={styles.allergenName}>{allergyName}</Text>
                  {first.severity && (
                    <View style={[
                      styles.severityBadge,
                      first.severity === 'severe'   && styles.severeBadge,
                      first.severity === 'moderate' && styles.moderateBadge,
                      first.severity === 'mild'     && styles.mildBadge,
                    ]}>
                      <Text style={styles.severityText}>
                        {first.severity === 'severe'   && '🔴'}
                        {first.severity === 'moderate' && '🟠'}
                        {first.severity === 'mild'     && '🟢'}
                        {' '}{first.severity.toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>

                {/* All ingredient sources that triggered this allergy */}
                <Text style={styles.matchedWord}>
                  📍 Found in: {foundInList.join(', ')}
                </Text>

                {first.symptoms && (
                  <View style={styles.symptomsContainer}>
                    <Text style={styles.symptomsTitle}>Symptoms:</Text>
                    {first.severity === 'mild'     && first.symptoms.mild     && (
                      <Text style={styles.symptomText}>🟢 Mild: {first.symptoms.mild}</Text>
                    )}
                    {first.severity === 'moderate' && first.symptoms.moderate && (
                      <Text style={styles.symptomText}>🟠 Moderate: {first.symptoms.moderate}</Text>
                    )}
                    {first.severity === 'severe'   && first.symptoms.severe   && (
                      <Text style={styles.symptomText}>🔴 Severe: {first.symptoms.severe}</Text>
                    )}
                  </View>
                )}
              </View>
            );
          })
        ) : (
          <View style={styles.noAllergenContainer}>
            <Text style={styles.noData}>✅ No allergens detected in main ingredients</Text>
          </View>
        )}

        {/* ── Cross-contamination Allergens (grouped) ────────────────── */}
        {Object.keys(groupedCrossContam).length > 0 && (
          <>
            <View style={styles.divider} />
            <Text style={styles.crossContamHeading}>⚠️ Possible Cross-Contamination</Text>
            <Text style={styles.crossContamSubtext}>
              These allergens may be present due to manufacturing processes
            </Text>
            {Object.entries(groupedCrossContam).map(([allergyName, items]) => {
              const foundInList = [
                ...new Set(items.map(a => a.matched_word).filter(Boolean)),
              ];
              return (
                <View key={`cross-${allergyName}`} style={styles.crossContamItem}>
                  <Text style={styles.crossContamName}>{allergyName}</Text>
                  <Text style={styles.crossContamWord}>
                    ⚠️ From: {foundInList.join(', ')}
                  </Text>
                </View>
              );
            })}
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container:           { padding: 16, backgroundColor: '#fff', flex: 1, marginTop: 40, marginBottom: 60 },
  centered:            { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 40 },
  allergenBox:         { backgroundColor: '#f9ece1', borderRadius: 12, padding: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  mainHeading:         { fontWeight: 'bold', fontSize: 24, color: '#E63946', marginBottom: 16 },
  allergenItem:        { marginBottom: 16, backgroundColor: '#FFF', borderRadius: 8, padding: 12, borderLeftWidth: 4, borderLeftColor: '#E63946' },
  allergenHeader:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  allergenName:        { fontWeight: '600', fontSize: 15, color: '#E63946', flex: 1 },
  severityBadge:       { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, marginLeft: 8 },
  severeBadge:         { backgroundColor: '#FFEBEE' },
  moderateBadge:       { backgroundColor: '#FFF3E0' },
  mildBadge:           { backgroundColor: '#E8F5E9' },
  severityText:        { fontSize: 11, fontWeight: '700', color: '#333' },
  matchedWord:         { fontSize: 14, color: '#D62828', marginBottom: 8 },
  symptomsContainer:   { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#FFD5D5' },
  symptomsTitle:       { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 4 },
  symptomText:         { fontSize: 13, color: '#444', marginTop: 3, paddingLeft: 4 },
  noAllergenContainer: { padding: 16, alignItems: 'center' },
  noData:              { textAlign: 'center', color: '#666', fontSize: 15 },
  divider:             { height: 0, backgroundColor: '#FFB3B3', marginVertical: 16 },
  crossContamHeading:  { fontWeight: 'bold', fontSize: 18, color: '#FF6B35', marginBottom: 4 },
  crossContamSubtext:  { fontSize: 12, color: '#666', marginBottom: 12, fontStyle: 'italic' },
  crossContamItem:     { marginBottom: 12, backgroundColor: '#FFF9F5', borderRadius: 8, padding: 12, borderLeftWidth: 3, borderLeftColor: '#FF6B35' },
  crossContamName:     { fontWeight: '600', fontSize: 16, color: '#FF6B35', marginBottom: 4 },
  crossContamWord:     { fontSize: 13, color: '#D68A3D' },
  noText:              { padding: 20, textAlign: 'center', color: '#666', fontSize: 16 },
  loadingText:         { marginTop: 12, fontSize: 16, color: '#333', fontWeight: '600' },
});

export default ScanResults;