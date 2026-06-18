import Fuse from 'fuse.js';
import {
  fetchAllergenTriggers,
  fetchAllergenVariants,
} from './fuzzyData';
import {
  AllergenCache,
  detectFromDB,
  filterByUserProfile,
  DetectedAllergen,
} from './allergenDetector';

let unigramFuse: Fuse<string> | null = null;
let compoundPhraseMap: Record<string, string> = {};

/* -------------------- NORMALIZE -------------------- */
function normalize(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* -------------------- LEVENSHTEIN -------------------- */
function levenshtein(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b[i - 1] === a[j - 1]) matrix[i][j] = matrix[i - 1][j - 1];
      else matrix[i][j] = Math.min(
        matrix[i - 1][j - 1] + 1,
        matrix[i][j - 1] + 1,  
        matrix[i - 1][j] + 1
      );
    }
  }
  return matrix[b.length][a.length];
}

/* ----------------------------------------------------------------
   buildUnigramList
   Builds the flat word/bigram/trigram list used by Fuse for fuzzy
   correction. Also populates compoundPhraseMap.
   ---------------------------------------------------------------- */
export async function buildUnigramList(
  preFetched?: { triggers: any[]; variants: any[] }
): Promise<string[]> {
  let triggers: any[];
  let variants: any[];

  if (preFetched) {
    triggers = preFetched.triggers;
    variants  = preFetched.variants;
    console.log(`⚡ buildUnigramList: using pre-fetched ${triggers.length} triggers, ${variants.length} variants`);
  } else {
    const [t, v] = await Promise.all([fetchAllergenTriggers(), fetchAllergenVariants()]);
    triggers = t;
    variants  = v;
  }

  const texts: string[] = [];
  triggers.forEach(t => {
    if (t.common_names)    texts.push(t.common_names);
    if (t.scientific_names) texts.push(t.scientific_names);
  });
  variants.forEach(v => { if (v.name) texts.push(v.name); });

  const wordSet = new Set<string>();
  compoundPhraseMap = {};

  texts.forEach(text => {
    const normalizedText = normalize(text);
    const words = normalizedText.split(/[\s,;/\-()]+/).filter(w => w.length >= 2);
    words.forEach(w => wordSet.add(w));
    for (let i = 0; i < words.length - 1; i++) {
      const bigram = `${words[i]} ${words[i + 1]}`;
      wordSet.add(bigram);
      compoundPhraseMap[bigram] = bigram;
    }
    for (let i = 0; i < words.length - 2; i++) {
      const trigram = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
      wordSet.add(trigram);
      compoundPhraseMap[trigram] = trigram;
    }
    if (words.length >= 2) compoundPhraseMap[words.join(' ')] = words.join(' ');
  });

  console.log(`🗺️ Compound phrase map: ${Object.keys(compoundPhraseMap).length} entries`);
  return Array.from(wordSet);
}

/* -------------------- INIT FUSE -------------------- */
export function initUnigramFuse(unigramList: string[]) {
  unigramFuse = new Fuse(unigramList, {
    threshold: 0.6,
    includeScore: true,
    ignoreLocation: true,
    distance: 100,
    minMatchCharLength: 2,
  });
  console.log('🟢 Unigram Fuse initialized with', unigramList.length, 'words');
}

/* -------------------- COMPOUND PHRASE LOOKUP -------------------- */
function matchCompoundPhrase(
  words: string[],
  startIndex: number
): { canonical: string; wordsConsumed: number } | null {
  for (let len = Math.min(3, words.length - startIndex); len >= 2; len--) {
    const phrase     = words.slice(startIndex, startIndex + len).join(' ');
    const normalized = normalize(phrase);
    if (compoundPhraseMap[normalized]) {
      console.log(`  🗺️ Compound map hit: "${normalized}"`);
      return { canonical: compoundPhraseMap[normalized], wordsConsumed: len };
    }
  }
  return null;
}

/* -------------------- STRICT FUZZY MATCH -------------------- */
function strictFuzzyMatch(word: string): {
  matched: string;
  wasCorrected: boolean;
} | null {
  if (!unigramFuse) return null;
  const norm = normalize(word);
  if (norm.length < 3) return null;

  // Code protection: E-numbers and numeric tokens must match exactly
  const isCode = /\d/.test(norm);

  const results = unigramFuse.search(norm);
  if (!results.length) return null;

  const bestResult = results[0];
  const distance   = levenshtein(norm, bestResult.item);

  if (distance === 0) {
    console.log(`  ✅ Exact Match: "${word}" = "${bestResult.item}"`);
    return { matched: bestResult.item, wasCorrected: false };
  }
  if (isCode) {
    console.log(`  🛡️ Code Protection: Rejecting fuzzy match for "${norm}" (requires exact)`);
    return null;
  }
  if (distance <= 2) {
    console.log(`  🔍 Fuzzy Match: "${word}" → "${bestResult.item}" (${distance} edit(s))`);
    return { matched: bestResult.item, wasCorrected: true };
  }
  console.log(`  ❌ Rejected: "${word}" (Distance ${distance} too high)`);
  return null;
}

/* -------------------- TYPES -------------------- */
export type AllergenMatchCategory = 'confirmed' | 'possible' | 'ignored';

export function classifyAllergenMatch(
  score: number,
  matched: string,
  original: string
): AllergenMatchCategory {
  const confidence  = (1 - score) * 100;
  const inferredOnly = matched.includes('protein') && !original.includes('protein');
  if (confidence >= 70 && !inferredOnly) return 'confirmed';
  if (confidence >= 55) return 'possible';
  return 'ignored';
}

export interface SequentialMatchResult {
  originalPhrase: string;
  correctedPhrase: string;
  allergenDetected: boolean;
  detectedAllergens?: DetectedAllergen[];
  stoppedAtWord: string;
  wordIndex: number;
}


export async function sequentialFuzzyMatchWithDetection(
  phrase: string,
  cache: AllergenCache
): Promise<SequentialMatchResult> {
  const words = phrase
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 3);

  console.log(`\n🔄 Processing: "${phrase}" → [${words.join(', ')}]`);

  if (words.length === 0) {
    return { originalPhrase: phrase, correctedPhrase: phrase, allergenDetected: false, stoppedAtWord: '', wordIndex: -1 };
  }

  function buildCorrectedPhrase(
    originalWords: string[],
    matchedCanonical: string,
    startIndex: number,
    wordsConsumed = 1
  ): string {
    const before = originalWords.slice(0, startIndex);
    const after  = originalWords.slice(startIndex + wordsConsumed);
    return [...before, matchedCanonical, ...after].join(' ');
  }

  /* ──────────────────────────────────────────────────────────────────
     PHASE 1: Word-by-word DB detection
     Stop at the FIRST word (or compound) that hits the DB.
     ────────────────────────────────────────────────────────────────── */
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    console.log(`\n  📍 Word ${i + 1}/${words.length}: "${word}"`);

    // ── STEP A: COMPOUND MAP ──────────────────────────────────────────
    const compoundMatch = matchCompoundPhrase(words, i);
    if (compoundMatch) {
      console.log(`  🧪 Testing compound: "${compoundMatch.canonical}"`);
      const dbMatch = detectFromDB(compoundMatch.canonical, cache, false);
      if (dbMatch) {
        console.log(`  🛑 DB hit via compound: "${compoundMatch.canonical}" → ${dbMatch.allergy_name}. Stopping ingredient.`);
        const profileResult = filterByUserProfile(dbMatch, phrase, cache);
        return {
          originalPhrase: phrase,
          correctedPhrase: buildCorrectedPhrase(words, compoundMatch.canonical, i, compoundMatch.wordsConsumed),
          allergenDetected: profileResult !== null,
          detectedAllergens: profileResult ? [profileResult] : [],
          stoppedAtWord: compoundMatch.canonical,
          wordIndex: i,
        };
      }
      console.log(`  ⏭️ Compound "${compoundMatch.canonical}" not in DB — falling through to unigram`);
      // Fall through — do NOT skip words. Test word[i] individually.
    }

    // ── STEP B: FUZZY BIGRAM ──────────────────────────────────────────
    if (i + 1 < words.length) {
      const bigram       = `${words[i]} ${words[i + 1]}`;
      const bigramResult = strictFuzzyMatch(bigram);

      if (bigramResult) {
        const { matched: bigramMatched, wasCorrected: bigramWasCorrected } = bigramResult;
        console.log(`  🧪 Testing bigram: "${bigramMatched}"`);
        const dbMatch = detectFromDB(bigramMatched, cache, bigramWasCorrected);
        if (dbMatch) {
          console.log(`  🛑 DB hit via bigram: "${bigramMatched}" → ${dbMatch.allergy_name}. Stopping.`);
          const profileResult = filterByUserProfile(dbMatch, phrase, cache);
          return {
            originalPhrase: phrase,
            correctedPhrase: buildCorrectedPhrase(words, bigramMatched, i, 2),
            allergenDetected: profileResult !== null,
            detectedAllergens: profileResult ? [profileResult] : [],
            stoppedAtWord: bigramMatched,
            wordIndex: i,
          };
        }

        // Fallback: original bigram
        if (bigramWasCorrected) {
          console.log(`  🧪 Testing original bigram fallback: "${bigram}"`);
          const dbMatchOrig = detectFromDB(bigram, cache, false);
          if (dbMatchOrig) {
            console.log(`  🛑 DB hit via original bigram: "${bigram}" → ${dbMatchOrig.allergy_name}. Stopping.`);
            const profileResult = filterByUserProfile(dbMatchOrig, phrase, cache);
            return {
              originalPhrase: phrase,
              correctedPhrase: buildCorrectedPhrase(words, bigram, i, 2),
              allergenDetected: profileResult !== null,
              detectedAllergens: profileResult ? [profileResult] : [],
              stoppedAtWord: bigram,
              wordIndex: i,
            };
          }
        }
      }
    }

    // ── STEP C: FUZZY UNIGRAM ─────────────────────────────────────────
    const unigramResult = strictFuzzyMatch(word);

    if (unigramResult) {
      const { matched: fuzzyWord, wasCorrected: wordWasCorrected } = unigramResult;
      console.log(`  🧪 Testing unigram: "${fuzzyWord}"`);
      const dbMatch = detectFromDB(fuzzyWord, cache, wordWasCorrected);
      if (dbMatch) {
        console.log(`  🛑 DB hit via unigram: "${fuzzyWord}" → ${dbMatch.allergy_name}. Stopping.`);
        const profileResult = filterByUserProfile(dbMatch, phrase, cache);
        return {
          originalPhrase: phrase,
          correctedPhrase: buildCorrectedPhrase(words, fuzzyWord, i, 1),
          allergenDetected: profileResult !== null,
          detectedAllergens: profileResult ? [profileResult] : [],
          stoppedAtWord: fuzzyWord,
          wordIndex: i,
        };
      }

      // Fallback: original word
      if (wordWasCorrected) {
        console.log(`  🧪 Testing original word fallback: "${word}"`);
        const dbMatchOrig = detectFromDB(word, cache, false);
        if (dbMatchOrig) {
          console.log(`  🛑 DB hit via original word: "${word}" → ${dbMatchOrig.allergy_name}. Stopping.`);
          const profileResult = filterByUserProfile(dbMatchOrig, phrase, cache);
          return {
            originalPhrase: phrase,
            correctedPhrase: buildCorrectedPhrase(words, word, i, 1),
            allergenDetected: profileResult !== null,
            detectedAllergens: profileResult ? [profileResult] : [],
            stoppedAtWord: word,
            wordIndex: i,
          };
        }
      }
    } else {
      // No fuzzy match — try word directly against DB (boundary allowed)
      console.log(`  🧪 Testing unigram (no fuzzy match): "${word}"`);
      const dbMatchDirect = detectFromDB(word, cache, false);
      if (dbMatchDirect) {
        console.log(`  🛑 DB hit via direct unigram: "${word}" → ${dbMatchDirect.allergy_name}. Stopping.`);
        const profileResult = filterByUserProfile(dbMatchDirect, phrase, cache);
        return {
          originalPhrase: phrase,
          correctedPhrase: buildCorrectedPhrase(words, word, i, 1),
          allergenDetected: profileResult !== null,
          detectedAllergens: profileResult ? [profileResult] : [],
          stoppedAtWord: word,
          wordIndex: i,
        };
      }
    }

    console.log(`  ❌ No DB match for "${word}", moving to next word...`);
  }

  console.log(`  ⚠️ No allergen found in DB for: "${phrase}"`);
  return { originalPhrase: phrase, correctedPhrase: phrase, allergenDetected: false, stoppedAtWord: '', wordIndex: -1 };
}

/* ================================================================
   BATCH: Run all phrases in parallel
   Used for BOTH main ingredients and cross-contamination phrases.
   Returns only results where allergenDetected=true.
   ================================================================ */
export async function batchSequentialFuzzyMatch(
  phrases: string[],
  cache: AllergenCache
): Promise<SequentialMatchResult[]> {
  const validPhrases = phrases.filter(p => p && p.trim().length >= 3);
  console.log(`\n🚀 Processing ${validPhrases.length} ingredients in parallel\n`);

  const results = await Promise.all(
    validPhrases.map(phrase => sequentialFuzzyMatchWithDetection(phrase, cache))
  );

  const matched = results.filter(r => r.allergenDetected);
  console.log(`\n✅ Complete: ${matched.length}/${validPhrases.length} with allergens\n`);
  return matched;
}

/* -------------------- LEGACY SUPPORT -------------------- */
export type AllergenMatchCategoryLegacy = AllergenMatchCategory;

export function fuzzyMatchUnigrams(
  unigrams: string[]
): { original: string; matched: string; score: number; category: AllergenMatchCategory }[] {
  if (!unigramFuse) return [];
  return unigrams.map(u => {
    const norm = normalize(u);
    if (norm.length < 3) return { original: u, matched: '', score: 1, category: 'ignored' as AllergenMatchCategory };
    const res = unigramFuse!.search(norm);
    if (res.length) {
      const best     = res[0];
      const distance = levenshtein(norm, best.item);
      if (distance <= 2) {
        return { original: u, matched: best.item, score: best.score!, category: classifyAllergenMatch(best.score!, best.item, u) };
      }
    }
    return { original: u, matched: '', score: 1, category: 'ignored' as AllergenMatchCategory };
  });
}