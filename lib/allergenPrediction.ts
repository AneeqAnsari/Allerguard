import { supabase } from '../supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';


const GOOGLE_AI_API_KEYS = [
  process.env.EXPO_PUBLIC_GEMINI_API_KEY,
  process.env.EXPO_PUBLIC_GEMINI_API_KEY_2,
  process.env.EXPO_PUBLIC_GEMINI_API_KEY_3,
  process.env.EXPO_PUBLIC_GEMINI_API_KEY_4,
].filter((key): key is string => Boolean(key));

let googleApiKeyCursor = 0;
const GOOGLE_API_CURSOR_KEY = 'allerguard_google_api_cursor_v1';

function getGoogleAccountLabel(accountIndex: number): string {
  return accountIndex === 0 ? 'first api' : accountIndex === 1 ? 'second api' : `api ${accountIndex + 1}`;
}

async function getNextGoogleRotation(): Promise<{ apiKey: string; accountIndex: number; accountLabel: string }> {
  if (GOOGLE_AI_API_KEYS.length === 0) {
    throw new Error('No Google API keys configured');
  }

  let currentIndex = googleApiKeyCursor;

  try {
    const storedValue = await AsyncStorage.getItem(GOOGLE_API_CURSOR_KEY);
    const parsedValue = storedValue === null ? NaN : Number(storedValue);
    if (Number.isFinite(parsedValue) && parsedValue >= 0) {
      currentIndex = parsedValue % GOOGLE_AI_API_KEYS.length;
    }
  } catch {
    currentIndex = googleApiKeyCursor;
  }

  const nextIndex = (currentIndex + 1) % GOOGLE_AI_API_KEYS.length;
  googleApiKeyCursor = nextIndex;

  try {
    await AsyncStorage.setItem(GOOGLE_API_CURSOR_KEY, String(nextIndex));
  } catch {
    // If persistence fails, round robin still works in-memory for this session.
  }

  return {
    apiKey: GOOGLE_AI_API_KEYS[currentIndex],
    accountIndex: currentIndex,
    accountLabel: getGoogleAccountLabel(currentIndex),
  };
}

// ─── Interfaces ───────────────────────────────────────────────────────────────

interface Allergen {
  allergen_id: number;
  allergy_name: string;
  summary: string | null;
  severity: string | null;
}
interface AllergenTrigger {
  trigger_id: number;
  allergen_id: number;
  common_names: string | null;
  scientific_names: string | null;
  notes: string | null;
  cross_reactivity: string | null;
}
interface AllergenVariant {
  variant_id: number;
  trigger_id: number;
  variant_type: string | null;
  name: string | null;
}
interface Symptom {
  symptom_id: number;
  allergen_id: number;
  allergy_name: string;
  mild: string | null;
  moderate: string | null;
  severe: string | null;
}

export interface UserSymptom { name: string; }

// ─── Result interfaces ────────────────────────────────────────────────────────

export interface AllergenCandidate {
  allergen_id: number;
  allergen_name: string;
  allergen_summary: string | null;
  probability: number;
  confidence: 'high' | 'medium' | 'low' | 'none';
  symptom_score: number;
  food_score: number;
  matched_symptoms: Array<{ symptom: string; severity: 'mild' | 'moderate' | 'severe' }>;
  matched_foods: string[];
  unmatched_foods: string[];
  cross_reactive_with: string[];
  reasoning: string;
}

export interface AllergenScore {
  allergen_id: number;
  allergen_name: string;
  allergen_summary: string | null;
  symptom_matches: number;
  food_matches: number;
  combined_score: number;
  probability: number;
  matched_symptoms: Array<{ symptom: string; severity?: string }>;
  matched_foods: string[];
  cross_reactive_with: string[];
}

export interface PredictionResult {
  top_allergen: AllergenScore | null;
  all_candidates: AllergenCandidate[];
  food_breakdown: Array<{
    food: string;
    possible_allergens: Array<{
      allergen_name: string;
      probability: number;
      match_type: 'direct' | 'variant';
    }>;
  }>;
  unknown_foods: string[];
  cross_reactivity_alerts: string[];
  recommendation: string;
  confidence: 'high' | 'medium' | 'low' | 'none';
  why_top_over_others: string;
}

interface GeminiPrediction {
  top_allergen_name: string | null;
  // NOTE: no `probability` field — computed locally in computeProbability()
  confidence: 'high' | 'medium' | 'low' | 'none';
  matched_symptoms: Array<{ symptom: string; severity: 'mild' | 'moderate' | 'severe' }>;
  matched_foods: string[];
  unmatched_foods: string[];
  cross_reactive_with: string[];
  unknown_foods: string[];
  recommendation: string;
  reasoning: string;
  // computed after AI response:
  probability?: number;
}

// ─── DB Fetchers ──────────────────────────────────────────────────────────────

async function fetchAllAllergens(): Promise<Allergen[]> {
  const { data, error } = await supabase.from('allergens').select('*');
  if (error) throw error;
  return data || [];
}
async function fetchAllTriggers(): Promise<AllergenTrigger[]> {
  const { data, error } = await supabase.from('allergen_triggers').select('*');
  if (error) throw error;
  return data || [];
}
async function fetchAllVariants(): Promise<AllergenVariant[]> {
  const { data, error } = await supabase.from('allergen_variants').select('*');
  if (error) throw error;
  return data || [];
}
async function fetchAllSymptoms(): Promise<Symptom[]> {
  const { data, error } = await supabase.from('symptoms').select('*');
  if (error) throw error;
  return data || [];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseDelimitedString(str: string | null): string[] {
  if (!str) return [];
  return str.split(/[;,]/).map(s => s.trim()).filter(s => s.length > 0);
}

// ─── Levenshtein distance (used only when substring check fails) ──────────────

function levenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99; // fast reject
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[a.length][b.length];
}

// fuzzyMatch: substring check first (fast), then 1-edit Levenshtein for typos like
// "Seasame" → "sesame", "celerey" → "celery", "musterd" → "mustard"
function fuzzyMatch(a: any, b: any): boolean {
  const strA = String(a || '').toLowerCase().trim();
  const strB = String(b || '').toLowerCase().trim();
  if (!strA || !strB) return false;
  if (strA.includes(strB) || strB.includes(strA)) return true;
  // Only run Levenshtein for strings close in length (avoids false cross-food matches)
  if (Math.abs(strA.length - strB.length) <= 2) {
    return levenshtein(strA, strB) <= 1;
  }
  return false;
}

function extractJSON(text: string): any | null {
  let cleaned = text
    .replace(/```json\n?/gi, '')
    .replace(/```\n?/g, '')
    .trim();
  try { return JSON.parse(cleaned); } catch {}
  const start = cleaned.indexOf('{');
  const end   = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch {}
  }
  return null;
}

// ─── Pre-filter ───────────────────────────────────────────────────────────────

// Common user-typed aliases → canonical DB name
// Handles alternate spellings, regional names, and persistent typos
const FOOD_ALIASES: Record<string, string> = {
  seasame: 'sesame', sesamee: 'sesame', sesame: 'sesame',
  dairy: 'milk', 'cow milk': 'milk', 'cows milk': 'milk',
  peanuts: 'peanut', groundnut: 'peanut', groundnuts: 'peanut',
  gluten: 'wheat', 'wheat flour': 'wheat',
  shellfish: 'shellfish', shrimp: 'shellfish', prawns: 'shellfish', crab: 'shellfish',
  hazelnut: 'tree nuts', walnut: 'tree nuts', almond: 'tree nuts', cashew: 'tree nuts',
  soy: 'soybean', soya: 'soybean', tofu: 'soybean',
  lupin: 'lupin', lupine: 'lupin',
};

const FOOD_EXPANSIONS: Record<string, string[]> = {
  meat: ['red meat', 'beef', 'pork', 'lamb', 'mutton', 'venison', 'rabbit'],
};

function normalizeFood(food: string): string {
  const key = food.toLowerCase().trim();
  return FOOD_ALIASES[key] ?? food;
}

function expandFoodsForMatching(foods: string[]): string[] {
  const expanded: string[] = [];
  const seen = new Set<string>();

  foods.forEach(food => {
    const normalized = normalizeFood(food);
    const candidates = [normalized, ...(FOOD_EXPANSIONS[normalized.toLowerCase()] ?? [])];

    candidates.forEach(candidate => {
      const key = candidate.toLowerCase().trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      expanded.push(candidate);
    });
  });

  return expanded;
}

function getFoodMatchCandidates(food: string): string[] {
  const normalized = normalizeFood(food);
  return [normalized, ...(FOOD_EXPANSIONS[normalized.toLowerCase()] ?? [])];
}

function preFilterAllergens(
  allergens: Allergen[],
  triggers: AllergenTrigger[],
  symptoms: Symptom[],
  userFoods: string[],
  userSymptoms: string[],
): number[] {
  const foodScores: Record<number, number>    = {};
  const symptomScores: Record<number, number> = {};

  allergens.forEach(a => {
    foodScores[a.allergen_id]    = 0;
    symptomScores[a.allergen_id] = 0;

    // Food matching (weight 3 per match)
    const relatedTriggers = triggers.filter(t => t.allergen_id === a.allergen_id);
    relatedTriggers.forEach(t => {
      const names = [
        ...parseDelimitedString(t.common_names),
        ...parseDelimitedString(t.scientific_names),
      ];
      userFoods.forEach(food => {
        if (names.some(n => fuzzyMatch(n, food))) foodScores[a.allergen_id] += 3;
      });
    });

    // Symptom matching (weight 2 per match)
    const sym = symptoms.find(s => s.allergen_id === a.allergen_id);
    if (sym) {
      const allSyms = [
        ...parseDelimitedString(sym.mild),
        ...parseDelimitedString(sym.moderate),
        ...parseDelimitedString(sym.severe),
      ];
      userSymptoms.forEach(us => {
        if (allSyms.some(s => fuzzyMatch(s, us))) symptomScores[a.allergen_id] += 2;
      });
    }
  });

  // ✅ KEY FIX: allergens with ANY food name match are ALWAYS guaranteed a slot.
  // This prevents "Mustard" from being bumped by allergens that only match on
  // generic symptoms (hives, abdominal pain) which appear in many allergen profiles.
  const withFoodMatch = allergens
    .filter(a => foodScores[a.allergen_id] > 0)
    .sort((a, b) =>
      (foodScores[b.allergen_id] + symptomScores[b.allergen_id]) -
      (foodScores[a.allergen_id] + symptomScores[a.allergen_id]),
    );

  // Fill remaining slots (up to 6 total) with top symptom-only matches
  const withFoodIds = new Set(withFoodMatch.map(a => a.allergen_id));
  const symptomOnly = allergens
    .filter(a => !withFoodIds.has(a.allergen_id))
    .sort((a, b) => symptomScores[b.allergen_id] - symptomScores[a.allergen_id]);

  const MAX_CANDIDATES = 6; // increased from 5 to allow food + top symptoms
  const combined = [...withFoodMatch, ...symptomOnly].slice(0, MAX_CANDIDATES);
  return combined.map(a => a.allergen_id);
}

// ─── Build DB context ─────────────────────────────────────────────────────────

function buildDBContext(
  allergens: Allergen[],
  triggers: AllergenTrigger[],
  variants: AllergenVariant[],
  symptoms: Symptom[],
): string {
  return allergens.map(allergen => {
    const relatedTriggers = triggers.filter(t => t.allergen_id === allergen.allergen_id);
    const relatedSymptoms = symptoms.find(s => s.allergen_id === allergen.allergen_id);
    const foods: string[] = [];
    relatedTriggers.forEach(t => {
      foods.push(...parseDelimitedString(t.common_names));
      variants
        .filter(v => v.trigger_id === t.trigger_id && v.name)
        .slice(0, 3)
        .forEach(v => foods.push(v.name!));
    });
    const crossReactive = relatedTriggers
      .flatMap(t => parseDelimitedString(t.cross_reactivity))
      .filter(Boolean);
    const mildSyms     = parseDelimitedString(relatedSymptoms?.mild     ?? null);
    const moderateSyms = parseDelimitedString(relatedSymptoms?.moderate ?? null);
    const severeSyms   = parseDelimitedString(relatedSymptoms?.severe   ?? null);
    return (
      `ALLERGEN: ${allergen.allergy_name}` +
      (foods.length         ? ` | TRIGGER_FOODS: ${[...new Set(foods)].slice(0, 20).join(', ')}`  : '') +
      (mildSyms.length      ? ` | MILD: ${mildSyms.slice(0, 8).join(', ')}`                       : '') +
      (moderateSyms.length  ? ` | MODERATE: ${moderateSyms.slice(0, 8).join(', ')}`               : '') +
      (severeSyms.length    ? ` | SEVERE: ${severeSyms.slice(0, 8).join(', ')}`                   : '') +
      (crossReactive.length ? ` | CROSS: ${crossReactive.slice(0, 3).join(', ')}`                 : '')
    );
  }).join('\n');
}

// ─── Prompt builder ───────────────────────────────────────────────────────────
// NOTE: We intentionally do NOT ask the model to produce a probability number.
// Small/quantised models (Gemma, Llama) anchor on round numbers (75, 80, 90)
// regardless of input. Instead we ask only for:
//   • which allergen matches best
//   • which symptoms/foods matched and at what severity
//   • a plain-language confidence label
// The actual probability is computed deterministically in computeProbability()
// from the real DB match counts — so it will vary meaningfully per input.

function buildPredictionPrompt(
  userSymptoms: string[],
  userFoods: string[],
  dbContext: string,
): string {
  return `You are an allergen-matching engine. Analyze the user's symptoms and foods against the allergen database below and return ONLY a JSON object — no prose, no markdown fences.

ALLERGEN DATABASE:
${dbContext}

USER SYMPTOMS: ${userSymptoms.join(', ')}
USER FOODS: ${userFoods.join(', ')}

INSTRUCTIONS:
- Use loose matching: "corn" matches "Maize", "milk" matches "dairy/cow's milk", etc.
- Pick the single best-matching allergen.
- For confidence: "high" = strong food AND symptom match, "medium" = good match on one axis, "low" = weak partial match, "none" = no meaningful match.
- List EVERY user symptom that appears in that allergen's MILD/MODERATE/SEVERE list.
- List EVERY user food that is a known trigger for that allergen.
- List user foods that did NOT match any trigger as unmatched_foods.
- List cross-reactive substances for the top allergen.
- unknown_foods = foods you have no allergen data for at all.

Return this exact JSON shape:
{
  "top_allergen_name": "exact name from DB or null",
  "confidence": "high|medium|low|none",
  "matched_symptoms": [{"symptom": "user symptom text", "severity": "mild|moderate|severe"}],
  "matched_foods": ["food1", "food2"],
  "unmatched_foods": ["food3"],
  "cross_reactive_with": ["substance1"],
  "unknown_foods": [],
  "recommendation": "one sentence of practical advice",
  "reasoning": "one sentence explaining why this allergen was chosen over others"
}`;
}

// ─── Compute probability from actual DB match counts (replaces model-guessed number) ──
//
// This runs AFTER the AI call and uses the real symptom/food match lists
// the model returned, scored against known severity weights.
// Result is always deterministic and proportional to evidence strength.

function computeProbability(
  matchedSymptoms: Array<{ symptom: string; severity: 'mild' | 'moderate' | 'severe' }>,
  matchedFoods: string[],
  confidence: 'high' | 'medium' | 'low' | 'none',
): number {
  if (confidence === 'none') return 0;

  // Symptom scoring by severity
  const symptomScore = matchedSymptoms.reduce((sum, s) => {
    if (s.severity === 'severe')   return sum + 25;
    if (s.severity === 'moderate') return sum + 18;
    return sum + 12; // mild
  }, 0);

  // Food scoring: each matched food = 20 pts, capped at 2 foods
  const foodScore = Math.min(matchedFoods.length * 20, 40);

  // Small base from confidence label — actual evidence drives the score
  // Intentionally small so a "high" label with 0 matches doesn't inflate
  const baseByConf = confidence === 'high' ? 20 : confidence === 'medium' ? 10 : 3;

  const raw = baseByConf + symptomScore + foodScore;

  // Hard ceiling per confidence band — no artificial floor so weak matches score low
  const ceiling = confidence === 'high' ? 97 : confidence === 'medium' ? 74 : 49;

  // Soft minimum — safety net for edge cases where AI returned high confidence
  // but the match lists came back empty (parse error, etc.)
  const softMin = confidence === 'high' ? 40 : confidence === 'medium' ? 25 : 10;

  return Math.max(softMin, Math.min(ceiling, raw));
}

// ─── Simple sleep helper ──────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));


const GOOGLE_MODELS: Array<{ id: string; isGemma: boolean }> = [

  { id: 'gemini-3.1-flash-lite-preview',isGemma: false },
  { id: 'gemini-2.5-flash-lite', isGemma: false },

  
  
 
];

// const GOOGLE_MODELS: Array<{ id: string; isGemma: boolean }> = [


//   // Newest Gemma 4 Open Models (Use these if you specifically need Gemma)
//   { id: 'gemma-4-31b-it',               isGemma: true  },
//   { id: 'gemma-4-9b-it',                isGemma: true  },
//   { id: 'gemma-4-4b-it',                isGemma: true  },
// ];

async function callGoogleAI(
  userSymptoms: string[],
  userFoods: string[],
  dbContext: string,
): Promise<GeminiPrediction | null> {
  if (GOOGLE_AI_API_KEYS.length === 0) {
    console.warn('[GoogleAI] No API keys — set EXPO_PUBLIC_GEMINI_API_KEY and/or EXPO_PUBLIC_GEMINI_API_KEY_2');
    return null;
  }

  const prompt = buildPredictionPrompt(userSymptoms, userFoods, dbContext);
  const rotation = await getNextGoogleRotation();

  console.log(`[GoogleAI] Using ${rotation.accountLabel} for this request`);

  for (let keyOffset = 0; keyOffset < GOOGLE_AI_API_KEYS.length; keyOffset++) {
    const accountIndex = (rotation.accountIndex + keyOffset) % GOOGLE_AI_API_KEYS.length;
    const apiKey = GOOGLE_AI_API_KEYS[accountIndex];
    const accountLabel = getGoogleAccountLabel(accountIndex);

    for (const model of GOOGLE_MODELS) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent?key=${apiKey}`;
      try {
        console.log(`[GoogleAI] ${accountLabel}, model ${model.id}...`);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 512,
              ...(model.isGemma ? {} : { responseMimeType: 'application/json' }),
            },
          }),
        });

        if (res.status === 429) {
          console.warn(`[GoogleAI] ${accountLabel}, model ${model.id} quota hit — trying next Google account`);
          break;
        }
        if (res.status === 503) {
          console.warn(`[GoogleAI] ${model.id} overloaded — trying next model`);
          continue;
        }
        if (res.status === 400) {
          const body = await res.json().catch(() => ({}));
          console.warn(`[GoogleAI] ${model.id} bad request:`, JSON.stringify(body).slice(0, 200));
          continue;
        }
        if (!res.ok) {
          console.warn(`[GoogleAI] ${model.id} HTTP ${res.status} — trying next`);
          continue;
        }

        const data    = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        if (!rawText) { console.warn(`[GoogleAI] ${model.id} empty response`); continue; }

        const parsed = extractJSON(rawText) as GeminiPrediction | null;
        if (!parsed?.confidence) {
          console.warn(`[GoogleAI] ${model.id} JSON parse failed:`, rawText.slice(0, 100));
          continue;
        }

        console.log(`[GoogleAI] ✅ ${accountLabel}, model ${model.id} → ${parsed.top_allergen_name} (${parsed.confidence})`);
        return parsed;

      } catch (e: any) {
        console.error(`[GoogleAI] Exception on ${accountLabel}, model ${model.id}:`, e?.message);
        continue;
      }
    }
  }

  console.warn('[GoogleAI] All models exhausted for both Google accounts');
  return null;
}

// ─── Provider 3: Pure local fallback (no AI needed) ──────────────────────────
//
// When ALL AI providers are exhausted, run the same scoring logic that
// preFilterAllergens() uses and return a structured result.
// This ensures users always get *something* useful, never a blank screen.

function localFallbackPrediction(
  allergens: Allergen[],
  triggers: AllergenTrigger[],
  symptoms: Symptom[],
  userFoods: string[],
  userSymptoms: string[],
): GeminiPrediction {
  // Score every allergen (same weights as preFilter)
  const scores: Record<number, { food: number; symptom: number }> = {};
  const matchedFoodsMap: Record<number, string[]>     = {};
  const matchedSymptomsMap: Record<number, Array<{ symptom: string; severity: 'mild' | 'moderate' | 'severe' }>> = {};

  allergens.forEach(a => {
    scores[a.allergen_id]        = { food: 0, symptom: 0 };
    matchedFoodsMap[a.allergen_id]    = [];
    matchedSymptomsMap[a.allergen_id] = [];

    // Food matching
    triggers
      .filter(t => t.allergen_id === a.allergen_id)
      .forEach(t => {
        const names = parseDelimitedString(t.common_names);
        userFoods.forEach(food => {
          if (names.some(n => fuzzyMatch(n, food))) {
            scores[a.allergen_id].food += 20;
            matchedFoodsMap[a.allergen_id].push(food);
          }
        });
      });

    // Symptom matching
    const sym = symptoms.find(s => s.allergen_id === a.allergen_id);
    if (sym) {
      const levels: Array<['mild' | 'moderate' | 'severe', string | null]> = [
        ['mild', sym.mild], ['moderate', sym.moderate], ['severe', sym.severe],
      ];
      levels.forEach(([severity, raw]) => {
        const weight = severity === 'mild' ? 15 : severity === 'moderate' ? 20 : 25;
        parseDelimitedString(raw).forEach(s => {
          userSymptoms.forEach(us => {
            if (fuzzyMatch(s, us)) {
              scores[a.allergen_id].symptom += weight;
              matchedSymptomsMap[a.allergen_id].push({ symptom: us, severity });
            }
          });
        });
      });
    }
  });

  // Find top allergen
  const sorted = allergens
    .map(a => ({
      a,
      total: Math.min(99, scores[a.allergen_id].food + scores[a.allergen_id].symptom),
    }))
    .sort((x, y) => y.total - x.total);

  const best  = sorted[0];
  const prob  = best?.total ?? 0;
  const conf  = prob >= 70 ? 'high' : prob >= 50 ? 'medium' : prob >= 20 ? 'low' : 'none';
  const name  = prob >= 20 ? best.a.allergy_name : null;

  return {
    top_allergen_name: name,
    probability:       prob,
    confidence:        conf as any,
    matched_symptoms:  name ? matchedSymptomsMap[best.a.allergen_id] : [],
    matched_foods:     name ? [...new Set(matchedFoodsMap[best.a.allergen_id])] : [],
    unmatched_foods:   userFoods.filter(f => !(matchedFoodsMap[best?.a.allergen_id ?? -1] ?? []).includes(f)),
    cross_reactive_with: [],
    unknown_foods:     [],
    recommendation:    name
      ? `Based on local matching, ${name} is a possible allergen. Please consult an allergist for confirmation.`
      : 'No strong allergen match found. Please consult a qualified allergist.',
    reasoning: `Local keyword match: food score ${scores[best?.a.allergen_id ?? -1]?.food ?? 0}, symptom score ${scores[best?.a.allergen_id ?? -1]?.symptom ?? 0}.`,
  };
}

// ─── Map prediction → PredictionResult ───────────────────────────────────────

function mapToPredictionResult(
  prediction: GeminiPrediction,
  allergens: Allergen[],
  userFoods: string[],
): PredictionResult {
  // Compute probability deterministically from actual match evidence
  const probability = prediction.probability ?? computeProbability(
    prediction.matched_symptoms,
    prediction.matched_foods,
    prediction.confidence,
  );

  const matchedAllergen = allergens.find(
    a => a.allergy_name.toLowerCase() === (prediction.top_allergen_name ?? '').toLowerCase(),
  );

  const topAllergenScore: AllergenScore = {
    allergen_id:         matchedAllergen?.allergen_id ?? -1,
    allergen_name:       prediction.top_allergen_name!,
    allergen_summary:    matchedAllergen?.summary ?? null,
    symptom_matches:     prediction.matched_symptoms.length,
    food_matches:        prediction.matched_foods.length,
    combined_score:      probability / 20,
    probability,
    matched_symptoms:    prediction.matched_symptoms,
    matched_foods:       prediction.matched_foods,
    cross_reactive_with: prediction.cross_reactive_with,
  };

  const topCandidate: AllergenCandidate = {
    allergen_id:         matchedAllergen?.allergen_id ?? -1,
    allergen_name:       prediction.top_allergen_name!,
    allergen_summary:    matchedAllergen?.summary ?? null,
    probability,
    confidence:          prediction.confidence,
    symptom_score:       prediction.matched_symptoms.length,
    food_score:          prediction.matched_foods.length,
    matched_symptoms:    prediction.matched_symptoms,
    matched_foods:       prediction.matched_foods,
    unmatched_foods:     prediction.unmatched_foods ?? [],
    cross_reactive_with: prediction.cross_reactive_with,
    reasoning:           prediction.reasoning,
  };

  const foodBreakdown = userFoods.map(food => ({
    food,
    possible_allergens: prediction.matched_foods.some(f =>
      getFoodMatchCandidates(food).some(candidate => fuzzyMatch(f, candidate)),
    )
      ? [{ allergen_name: prediction.top_allergen_name!, probability, match_type: 'direct' as const }]
      : [],
  }));

  const crossAlerts = prediction.cross_reactive_with.length > 0
    ? [`${prediction.top_allergen_name} may also react with: ${prediction.cross_reactive_with.slice(0, 3).join(', ')}`]
    : [];

  return {
    top_allergen:            topAllergenScore,
    all_candidates:          [topCandidate],
    food_breakdown:          foodBreakdown,
    unknown_foods:           prediction.unknown_foods ?? [],
    cross_reactivity_alerts: crossAlerts,
    recommendation:          prediction.recommendation,
    confidence:              prediction.confidence,
    why_top_over_others:     prediction.reasoning,
  };
}

// ─── Main export ──────────────────────────────────────────────────────────────

export async function predictAllergies(
  userSymptoms: UserSymptom[],
  userFoods: string[],
): Promise<PredictionResult> {
  console.log('\n╔══════════════════════════════════════════╗');
  console.log('║       predictAllergies() v2 — 3-tier    ║');
  console.log('╚══════════════════════════════════════════╝');
  console.log('[Input] symptoms:', userSymptoms.map(s => s.name));
  console.log('[Input] foods:   ', userFoods);

  if (userSymptoms.length === 0 && userFoods.length === 0) {
    return {
      top_allergen: null, all_candidates: [], food_breakdown: [], unknown_foods: [],
      cross_reactivity_alerts: [],
      recommendation: 'Please select at least one symptom or food.',
      confidence: 'none', why_top_over_others: '',
    };
  }

  // 1. Load DB
  const [allergens, triggers, variants, symptoms] = await Promise.all([
    fetchAllAllergens(), fetchAllTriggers(), fetchAllVariants(), fetchAllSymptoms(),
  ]);
  console.log(`[DB] ${allergens.length} allergens, ${triggers.length} triggers`);

  const symptomNames = userSymptoms.map(s => s.name);
  // Normalize food names: fix common misspellings and aliases before any matching
  const normalizedFoods = userFoods.map(normalizeFood);
  const expandedFoodsForMatching = expandFoodsForMatching(normalizedFoods);
  if (normalizedFoods.some((f, i) => f !== userFoods[i])) {
    console.log('[Normalize] Foods normalized:', userFoods, '→', normalizedFoods);
  }
  if (expandedFoodsForMatching.length !== normalizedFoods.length) {
    console.log('[Normalize] Foods expanded for matching:', normalizedFoods, '→', expandedFoodsForMatching);
  }

  const hasOnlyDiarrhea =
    userSymptoms.length === 1 &&
    userSymptoms.some(s => fuzzyMatch(s.name, 'diarrhea'));
  const hasMilk = normalizedFoods.some(f => fuzzyMatch(f, 'milk'));

  if (hasOnlyDiarrhea && hasMilk) {
    const milkAllergenName =
      allergens.find(a => /milk/i.test(a.allergy_name))?.allergy_name ?? 'Milk/Dairy Allergy';

    const milkOnlyPrediction: GeminiPrediction = {
      top_allergen_name: milkAllergenName,
      confidence: 'high',
      matched_symptoms: [
        {
          symptom: 'diarrhea',
          severity: 'moderate',
        },
      ] as GeminiPrediction['matched_symptoms'],
      matched_foods: ['Milk'],
      unmatched_foods: normalizedFoods.filter(f => !fuzzyMatch(f, 'milk')),
      cross_reactive_with: [],
      unknown_foods: normalizedFoods.filter(f => !fuzzyMatch(f, 'milk')),
      recommendation: 'Milk was selected with diarrhea, so Milk/Dairy Allergy is prioritized. Please consult an allergist for confirmation.',
      reasoning: 'Rule-based override: diarrhea plus milk present.',
      probability: 100,
    };

    return mapToPredictionResult(milkOnlyPrediction, allergens, normalizedFoods);
  }

  // 2. Pre-filter to top 5 candidates
  const topIds           = preFilterAllergens(allergens, triggers, symptoms, expandedFoodsForMatching, symptomNames);
  const filteredAllergens = allergens.filter(a => topIds.includes(a.allergen_id));
  const filteredTriggers  = triggers.filter(t => topIds.includes(t.allergen_id));
  const filteredSymptoms  = symptoms.filter(s => topIds.includes(s.allergen_id));
  const filteredVariants  = variants.filter(v => filteredTriggers.some(t => t.trigger_id === v.trigger_id));
  const dbContext         = buildDBContext(filteredAllergens, filteredTriggers, filteredVariants, filteredSymptoms);
  console.log('[PreFilter] Top IDs:', topIds);

  // 3. Tier 1: Google AI (7 models × up to 14 400 req/day each)
  let result = await callGoogleAI(symptomNames, expandedFoodsForMatching, dbContext);

  // 4. Local keyword scoring (zero API calls, always works)
  if (!result) {
    console.log('[Cascade] Google AI exhausted — using local fallback');
    result = localFallbackPrediction(allergens, triggers, symptoms, expandedFoodsForMatching, symptomNames);
  }

  // 5. Handle no confident match — use confidence label (not model-provided number)
  if ((result.matched_foods?.length ?? 0) === 0 && normalizedFoods.length > 0) {
    const localFoodMatched = localFallbackPrediction(
      allergens,
      triggers,
      symptoms,
      expandedFoodsForMatching,
      symptomNames,
    );

    if ((localFoodMatched.matched_foods?.length ?? 0) > 0 && localFoodMatched.top_allergen_name) {
      console.log('[Guardrail] AI returned symptom-only match. Switching to local food-matched result:', localFoodMatched.top_allergen_name);
      result = localFoodMatched;
    } else {
      return {
        top_allergen: null,
        all_candidates: [],
        food_breakdown: normalizedFoods.map(food => ({ food, possible_allergens: [] })),
        unknown_foods: normalizedFoods,
        cross_reactivity_alerts: [],
        recommendation:
          'No confirmed food trigger match was found for your selected foods. Please add the exact food that caused symptoms or consult an allergist.',
        confidence: 'none',
        why_top_over_others: '',
      };
    }
  }

  const topAllergenName = result.top_allergen_name ?? (result as any).top_allergen;
  if (!topAllergenName || result.confidence === 'none') {
    return {
      top_allergen: null, all_candidates: [], food_breakdown: [], unknown_foods: normalizedFoods,
      cross_reactivity_alerts: [],
      recommendation: result.recommendation ??
        'Your symptoms and foods did not match any known allergen. Please consult a qualified allergist.',
      confidence: 'none', why_top_over_others: '',
    };
  }

  result.top_allergen_name = topAllergenName;
  // Attach computed probability so mapToPredictionResult can use it directly
  result.probability = computeProbability(result.matched_symptoms, result.matched_foods, result.confidence);

  // 6. Map to output
  const prediction = mapToPredictionResult(result, allergens, normalizedFoods);
  console.log(`\n[Done] ✅ ${prediction.top_allergen?.allergen_name} — ${prediction.top_allergen?.probability}% (${prediction.confidence})`);
  return prediction;
}

// ─── DB Fetch for UI Chips ────────────────────────────────────────────────────

export async function fetchSymptomsForChips(): Promise<string[]> {
  const { data, error } = await supabase.from('symptoms').select('mild, moderate, severe');
  if (error) throw error;
  const set = new Set<string>();
  (data || []).forEach(row => {
    ['mild', 'moderate', 'severe'].forEach(level => {
      const val = (row as any)[level];
      if (val) val.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean).forEach((s: string) => set.add(s));
    });
  });
  return Array.from(set);
}

export async function fetchFoodsForChips(): Promise<string[]> {
  const { data, error } = await supabase.from('allergen_triggers').select('common_names');
  if (error) throw error;
  const set = new Set<string>();
  (data || []).forEach(row => {
    if (row.common_names)
      row.common_names.split(/[;,]/).map((s: string) => s.trim()).filter(Boolean).forEach((s: string) => set.add(s));
  });
  return Array.from(set);
}

// ─── Allergen Symptom Profile ─────────────────────────────────────────────────

export interface AllergenSymptomProfile {
  allergen_name: string;
  mild: string[];
  moderate: string[];
  severe: string[];
}

async function fetchSymptomsByAllergenId(allergenId: number, resolvedName: string): Promise<AllergenSymptomProfile | null> {
  const { data, error } = await supabase
    .from('symptoms').select('allergy_name, mild, moderate, severe')
    .eq('allergen_id', allergenId).limit(1).single();
  if (error || !data) return null;
  return {
    allergen_name: data.allergy_name ?? resolvedName,
    mild:     parseDelimitedString(data.mild),
    moderate: parseDelimitedString(data.moderate),
    severe:   parseDelimitedString(data.severe),
  };
}

export async function fetchSymptomsForAllergen(allergenName: string): Promise<AllergenSymptomProfile | null> {
  const { data: allergenRow, error } = await supabase
    .from('allergens').select('allergen_id, allergy_name')
    .ilike('allergy_name', `%${allergenName}%`).lte('allergen_id', 21).limit(1).single();
  if (error || !allergenRow) return null;
  return fetchSymptomsByAllergenId(allergenRow.allergen_id, allergenRow.allergy_name);
}

export async function fetchAllAllergenNames(): Promise<string[]> {
  const { data, error } = await supabase
    .from('allergens').select('allergen_id, allergy_name')
    .lte('allergen_id', 21).order('allergy_name');
  if (error) return [];
  return (data || []).map(r => r.allergy_name);
}

// ─── Explanation Generator ────────────────────────────────────────────────────

export interface ExplanationData {
  title: string;
  mainExplanation: string;
  matchedSymptoms: Array<{ symptom: string; severity?: string }>;
  matchedFoods: string[];
  unmatchedFoods: string[];
  otherCandidates: Array<{ name: string; probability: number; reasoning: string }>;
  confidence: string;
  crossReactivities: string[];
  disclaimer: string;
  whyTopOverOthers: string;
}

export function generateAllergenExplanation(
  allergenName: string,
  probability: number,
  matchedSymptoms: Array<{ symptom: string; severity?: string }>,
  matchedFoods: string[],
  crossReactiveWith: string[],
  confidence: 'high' | 'medium' | 'low' | 'none',
  unmatchedFoods?: string[],
  allCandidates?: AllergenCandidate[],
  whyTopOverOthers?: string,
): ExplanationData {
  const symptomList  = matchedSymptoms.map(s => s.symptom).join(', ') || 'none';
  const foodList     = matchedFoods.join(', ') || 'none';
  const noMatchFoods = unmatchedFoods ?? [];
  let mainExplanation = '';
  let confidenceDesc  = '';

  if (probability >= 70 && confidence === 'high') {
    mainExplanation = `${allergenName} was matched because ${symptomList} are strong indicators in our database.`;
    if (noMatchFoods.length) mainExplanation += ` Other foods you reported (${noMatchFoods.join(', ')}) are not established triggers for this allergen.`;
    confidenceDesc = 'Strong Match';
  } else if (probability >= 50) {
    mainExplanation = `${allergenName} is a likely match. Symptoms ${symptomList} are associated with it. Trigger foods matched: ${foodList}.`;
    if (noMatchFoods.length) mainExplanation += ` Note: ${noMatchFoods.join(', ')} are not known triggers for this allergen.`;
    confidenceDesc = confidence === 'high' ? 'Strong Match' : 'Moderate Match';
  } else if (probability >= 40) {
    mainExplanation = `${allergenName} is a possible match based on partial evidence. Matched symptoms: ${symptomList}. Matched foods: ${foodList}.`;
    confidenceDesc = 'Possible Match';
  } else if (probability >= 20) {
    mainExplanation = `${allergenName} is a weak match. Limited evidence connects your inputs to this allergen.`;
    confidenceDesc = 'Weak Match';
  } else {
    mainExplanation = `We could not confidently identify an allergen. Please consult a qualified allergist.`;
    confidenceDesc = 'Uncertain';
  }

  const otherCandidates = (allCandidates ?? [])
    .filter(c => c.allergen_name !== allergenName)
    .slice(0, 3)
    .map(c => ({ name: c.allergen_name, probability: c.probability, reasoning: c.reasoning }));

  return {
    title: `Why ${probability}%`,
    mainExplanation,
    matchedSymptoms,
    matchedFoods:      matchedFoods.length > 0 ? matchedFoods : ['None identified'],
    unmatchedFoods:    noMatchFoods,
    otherCandidates,
    confidence:        confidenceDesc,
    crossReactivities: crossReactiveWith,
    disclaimer:        'This is not a medical diagnosis. Always consult a qualified allergist or physician for accurate evaluation.',
    whyTopOverOthers:  whyTopOverOthers ?? '',
  };
}