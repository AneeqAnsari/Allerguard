
import { supabase } from '../supabase';

const GROQ_API_URL = process.env.EXPO_PUBLIC_GROQ_API_URL ?? 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL   = process.env.EXPO_PUBLIC_GROQ_MODEL   ?? 'llama-3.3-70b-versatile';
const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? '';


const MAIN_ALLERGY_MAX_ID = 21;

function getAllergenTier(allergen_id: number): 1 | 2 {
  return allergen_id <= MAIN_ALLERGY_MAX_ID ? 1 : 2;
}

/* -------------------- NORMALIZE -------------------- */
function normalize(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* -------------------- WORD BOUNDARY MATCH -------------------- */
function wordBoundaryMatch(haystack: string, needle: string): boolean {
  if (!haystack || !needle || needle.length < 3) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'i');
  return regex.test(haystack);
}

/* -------------------- TYPES -------------------- */
export interface DetectedAllergen {
  allergen_id: number;
  allergy_name: string;
  severity: string | null;
  cross_contamination: boolean;
  matched_word: string;
  match_level: 'exact' | 'variant' | 'family' | 'ai';
  allergen_tier: 1 | 2;
  ai_confidence?: 'high' | 'medium' | 'low';  
  ai_reasoning?:  string;                       
  symptoms?: {
    mild?: string | null;
    moderate?: string | null;
    severe?: string | null;
  } | null;
}

export interface DBMatch {
  allergen_id: number;
  allergy_name: string;
  match_level: 'exact' | 'variant' | 'family' | 'ai';
}

export interface AllergenCache {
  triggers: any[];
  variants: any[];
  symptomMap: Map<number, any>;
  crossContamMap: Map<number, boolean>;
  severityMap: Map<number, string | null>;
  exactTriggerMapTier1: Map<string, DBMatch>;
  exactVariantMapTier1: Map<string, DBMatch>;
  boundaryTriggerListTier1: Array<{ entry: string; dbMatch: DBMatch }>;
  boundaryVariantListTier1: Array<{ variantNorm: string; dbMatch: DBMatch }>;
  exactTriggerMapTier2: Map<string, DBMatch>;
  exactVariantMapTier2: Map<string, DBMatch>;
  boundaryTriggerListTier2: Array<{ entry: string; dbMatch: DBMatch }>;
  boundaryVariantListTier2: Array<{ variantNorm: string; dbMatch: DBMatch }>;
}

/* -------------------- GROQ AI DETECTION -------------------- */

interface GroqDetectionResult {
  is_allergen: boolean;
  allergy_name: string | null;
  confidence: 'high' | 'medium' | 'low' | 'none';
  reasoning: string;
  is_cross_contamination_risk: boolean;
}

async function callGroqForDetection(
  phrase: string,
  dbHint: string | null,  // pass DB match name if found, null if not
  userAllergenNames: string[],
): Promise<GroqDetectionResult | null> {
  if (!GROQ_API_KEY) {
    console.warn('[Groq Detection] API key not set — skipping AI enrichment');
    return null;
  }

  const systemPrompt = `You are a medical allergy detection assistant. Your job is to determine whether a given food ingredient or phrase is a known allergen or contains allergens.

Use your medical knowledge as the PRIMARY source. You are a trained medical AI — your knowledge of food allergens, ingredients, and cross-contamination risks is authoritative.

The user's known allergen list and any database hint are SUPPLEMENTARY. Use them as context but DO NOT follow them if they contradict established medical facts.

ALWAYS respond with ONLY a valid JSON object — no markdown, no explanation outside JSON.

Required JSON structure:
{
  "is_allergen": true | false,
  "allergy_name": "standardized allergen name or null if not an allergen",
  "confidence": "high" | "medium" | "low" | "none",
  "reasoning": "one sentence explanation",
  "is_cross_contamination_risk": true | false
}

Confidence rules:
- "high": well-known allergen with clear medical evidence
- "medium": likely allergen but context-dependent
- "low": possible allergen, uncertain
- "none": not an allergen`;

  const userMessage = `Ingredient or phrase to check: "${phrase}"

User's known allergens: ${userAllergenNames.length > 0 ? userAllergenNames.join(', ') : 'none provided'}
Database hint (may be incomplete or wrong): ${dbHint ?? 'no match found in database'}

Is this phrase an allergen or does it contain an allergen? Return JSON.`;

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        max_tokens: 256,
        temperature: 0.1,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userMessage  },
        ],
      }),
    });

    if (!response.ok) {
      console.error('[Groq Detection] API error:', response.status);
      return null;
    }

    const data = await response.json();
    const raw  = data.choices?.[0]?.message?.content ?? '';
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const parsed: GroqDetectionResult = JSON.parse(cleaned);
    console.log(`[Groq Detection] "${phrase}" →`, parsed);
    return parsed;
  } catch (e: any) {
    console.error('[Groq Detection] Exception:', e?.message);
    return null;
  }
}

/* -------------------- INDEX BUILDER -------------------- */
function buildLookupIndexes(triggers: any[], variants: any[]) {
  const exactTriggerMapTier1    = new Map<string, DBMatch>();
  const boundaryTriggerListTier1: Array<{ entry: string; dbMatch: DBMatch }> = [];
  const exactVariantMapTier1    = new Map<string, DBMatch>();
  const boundaryVariantListTier1: Array<{ variantNorm: string; dbMatch: DBMatch }> = [];

  const exactTriggerMapTier2    = new Map<string, DBMatch>();
  const boundaryTriggerListTier2: Array<{ entry: string; dbMatch: DBMatch }> = [];
  const exactVariantMapTier2    = new Map<string, DBMatch>();
  const boundaryVariantListTier2: Array<{ variantNorm: string; dbMatch: DBMatch }> = [];

  for (const t of triggers) {
    if (!t.allergens) continue;
    const tier = getAllergenTier(t.allergen_id);
    const dbMatch: DBMatch = {
      allergen_id:  t.allergen_id,
      allergy_name: t.allergens.allergy_name,
      match_level:  'exact',
    };
    const entries = (t.common_names?.toLowerCase() ?? '')
      .split(',')
      .map((w: string) => w.trim())
      .filter(Boolean);

    for (const entry of entries) {
      if (tier === 1) {
        exactTriggerMapTier1.set(entry, dbMatch);
        boundaryTriggerListTier1.push({ entry, dbMatch });
      } else {
        exactTriggerMapTier2.set(entry, dbMatch);
        boundaryTriggerListTier2.push({ entry, dbMatch });
      }
    }
  }

  for (const v of variants) {
    if (!v.name) continue;
    const allergen_id = v.allergen_triggers?.allergen_id;
    if (!allergen_id) continue;
    const tier        = getAllergenTier(allergen_id);
    const variantNorm = normalize(v.name);
    const dbMatch: DBMatch = {
      allergen_id,
      allergy_name: v.allergen_triggers?.allergens?.allergy_name ?? '',
      match_level:  'variant',
    };
    if (tier === 1) {
      exactVariantMapTier1.set(variantNorm, dbMatch);
      boundaryVariantListTier1.push({ variantNorm, dbMatch });
    } else {
      exactVariantMapTier2.set(variantNorm, dbMatch);
      boundaryVariantListTier2.push({ variantNorm, dbMatch });
    }
  }

  return {
    exactTriggerMapTier1, exactVariantMapTier1,
    boundaryTriggerListTier1, boundaryVariantListTier1,
    exactTriggerMapTier2, exactVariantMapTier2,
    boundaryTriggerListTier2, boundaryVariantListTier2,
  };
}

/* -------------------- CACHE BUILDER -------------------- */
export async function buildAllergenCache(
  userId: string,
  existingCache?: AllergenCache | null,
  preFetched?: { triggers: any[]; variants: any[] }
): Promise<AllergenCache | null> {
  const { data: userAllergies, error: uaErr } = await supabase
    .from('user_allergies')
    .select('allergen_id, cross_contamination, severity')
    .eq('user_id', userId);

  if (uaErr) {
    console.error('❌ buildAllergenCache — user_allergies fetch failed:', uaErr);
    return null;
  }

  const allergies      = userAllergies ?? [];
  const allergenIds    = allergies.map(u => u.allergen_id);
  const crossContamMap = new Map<number, boolean>();
  const severityMap    = new Map<number, string | null>();
  allergies.forEach(u => {
    crossContamMap.set(u.allergen_id, !!u.cross_contamination);
    severityMap.set(u.allergen_id, u.severity);
  });

  let triggers = preFetched?.triggers || [];
  let variants  = preFetched?.variants || [];

  if (!preFetched) {
    const [{ data: t }, { data: v }] = await Promise.all([
      supabase.from('allergen_triggers').select('allergen_id, common_names, allergens(allergy_name)'),
      supabase.from('allergen_variants').select('name, allergen_triggers(allergen_id, allergens(allergy_name))'),
    ]);
    triggers = t || [];
    variants  = v || [];
  }

  const { data: symptoms } = await supabase
    .from('symptoms')
    .select('allergen_id, mild, moderate, severe')
    .in('allergen_id', allergenIds);

  const symptomMap = new Map<number, any>();
  symptoms?.forEach(s => symptomMap.set(s.allergen_id, s));

  const indexes = buildLookupIndexes(triggers, variants);

  return { triggers, variants, symptomMap, crossContamMap, severityMap, ...indexes };
}

/* ================================================================
   MAIN DETECTION — Groq PRIMARY, DB SECONDARY
   ================================================================ */
export function detectFromDB(
  phrase: string,
  cache: AllergenCache,
  isFuzzyCorrected = false
): DBMatch | null {
  const normPhrase = normalize(phrase);
  if (normPhrase.length < 3) return null;

  // Tier 1
  const exactT1Trigger = cache.exactTriggerMapTier1.get(normPhrase);
  if (exactT1Trigger) return exactT1Trigger;

  const exactT1Variant = cache.exactVariantMapTier1.get(normPhrase);
  if (exactT1Variant) return exactT1Variant;

  if (!isFuzzyCorrected) {
    for (const { entry, dbMatch } of cache.boundaryTriggerListTier1) {
      if (wordBoundaryMatch(normPhrase, entry)) return dbMatch;
    }
    for (const { variantNorm, dbMatch } of cache.boundaryVariantListTier1) {
      if (wordBoundaryMatch(normPhrase, variantNorm)) return dbMatch;
    }
  }

  // Tier 2
  const exactT2Trigger = cache.exactTriggerMapTier2.get(normPhrase);
  if (exactT2Trigger) return exactT2Trigger;

  const exactT2Variant = cache.exactVariantMapTier2.get(normPhrase);
  if (exactT2Variant) return exactT2Variant;

  if (!isFuzzyCorrected) {
    for (const { entry, dbMatch } of cache.boundaryTriggerListTier2) {
      if (wordBoundaryMatch(normPhrase, entry)) return dbMatch;
    }
    for (const { variantNorm, dbMatch } of cache.boundaryVariantListTier2) {
      if (wordBoundaryMatch(normPhrase, variantNorm)) return dbMatch;
    }
  }

  return null;
}

/* ================================================================
   FILTER BY USER PROFILE + GROQ ENRICHMENT
   This is the main function your existing code should call.
   It runs DB detection, then confirms/overrides with Groq AI.
   ================================================================ */
export async function detectAndVerify(
  phrase: string,
  cache: AllergenCache,
  isFuzzyCorrected = false,
): Promise<DetectedAllergen | null> {
  // Step 1 — DB detection (fast)
  const dbMatch = detectFromDB(phrase, cache, isFuzzyCorrected);

  // Build user allergen names for AI context
  const userAllergenNames: string[] = [];
  cache.crossContamMap.forEach((_, id) => {
    const trigger = cache.triggers.find((t: any) => t.allergen_id === id);
    if (trigger?.allergens?.allergy_name) {
      userAllergenNames.push(trigger.allergens.allergy_name);
    }
  });

  // Step 2 — Groq AI verification (primary source)
  const groqResult = await callGroqForDetection(
    phrase,
    dbMatch?.allergy_name ?? null,
    userAllergenNames,
  );

  // Step 3 — Groq says NOT an allergen → return null regardless of DB
  if (groqResult && !groqResult.is_allergen && groqResult.confidence !== 'none') {
    console.log(`[AI Override] "${phrase}" — DB said ${dbMatch?.allergy_name ?? 'no match'}, AI says NOT an allergen (${groqResult.confidence} confidence) — returning null`);
    return null;
  }

  // Step 4 — Groq confirms or finds allergen
  if (groqResult?.is_allergen && groqResult.allergy_name) {
    // Try to find allergen_id from DB by AI-returned name
    let resolvedId   = dbMatch?.allergen_id ?? -1;
    let resolvedTier = dbMatch ? getAllergenTier(dbMatch.allergen_id) : 1 as 1 | 2;

    if (!dbMatch) {
      // AI found something DB missed — try to find the ID by name
      const aiNameNorm = normalize(groqResult.allergy_name);
      for (const [, m] of cache.exactTriggerMapTier1) {
        if (normalize(m.allergy_name) === aiNameNorm) {
          resolvedId   = m.allergen_id;
          resolvedTier = 1;
          break;
        }
      }
      console.log(`[AI Found] "${phrase}" → ${groqResult.allergy_name} (DB had no match, AI resolved id=${resolvedId})`);
    }

    // Only return if user has this allergen in their profile
    // (if resolvedId is -1, AI found something not in user profile at all)
    if (resolvedId !== -1 && !cache.crossContamMap.has(resolvedId)) {
      console.log(`[Profile Filter] "${phrase}" → ${groqResult.allergy_name} not in user's allergen profile — skipping`);
      return null;
    }

    return {
      allergen_id:         resolvedId,
      allergy_name:        groqResult.allergy_name,
      severity:            resolvedId !== -1 ? (cache.severityMap.get(resolvedId) ?? null) : null,
      cross_contamination: groqResult.is_cross_contamination_risk || (resolvedId !== -1 ? (cache.crossContamMap.get(resolvedId) ?? false) : false),
      matched_word:        phrase,
      match_level:         dbMatch ? dbMatch.match_level : 'ai',
      allergen_tier:       resolvedTier,
      ai_confidence:       groqResult.confidence as 'high' | 'medium' | 'low',
      ai_reasoning:        groqResult.reasoning,
      symptoms:            resolvedId !== -1 ? (cache.symptomMap.get(resolvedId) ?? null) : null,
    };
  }

  // Step 5 — Groq API failed or returned none → fall back to DB only
  if (!groqResult && dbMatch) {
    console.log(`[DB Fallback] Groq unavailable — using DB result for "${phrase}"`);
    return filterByUserProfile(dbMatch, phrase, cache);
  }

  return null;
}

/* -------------------- FILTER BY USER PROFILE (DB only fallback) -------------------- */
export function filterByUserProfile(
  dbMatch: DBMatch,
  phrase: string,
  cache: AllergenCache
): DetectedAllergen | null {
  if (!cache.crossContamMap.has(dbMatch.allergen_id)) return null;
  return {
    ...dbMatch,
    severity:            cache.severityMap.get(dbMatch.allergen_id) || null,
    cross_contamination: cache.crossContamMap.get(dbMatch.allergen_id) || false,
    matched_word:        phrase,
    allergen_tier:       getAllergenTier(dbMatch.allergen_id),
    symptoms:            cache.symptomMap.get(dbMatch.allergen_id) || null,
  };
}