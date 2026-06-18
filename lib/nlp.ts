import { franc } from 'franc';

export function normalizeText(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}


const stopWords = [
  'contains',
  'contain',
  'with',
  'the',
  'a',
  'an',
  'added',
 
];

/* ===================== CLEAN TEXT ===================== */
export function cleanText(rawText: string): string {
  if (!rawText) return '';

  let text = rawText.toLowerCase();

  // Remove "ingredients:" prefix
  const ingredientsRegex = /^[\s\S]*?ingredients?:?\s*/i;
  text = text.replace(ingredientsRegex, '').trimStart();

  
  // becomes one unparseable blob.
  text = text.replace(/[.;!?]+/g, ',');

  // Keep letters, numbers, commas, parentheses, spaces
  text = text.replace(/[^a-z0-9(), ]+/g, ' ');

  // Remove stopwords without breaking commas
  stopWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    text = text.replace(regex, ' ');
  });

  // Normalize spaces
  text = text.replace(/\s+/g, ' ').trim();

  // Normalize comma spacing — collapse multiple commas, trim spaces around them
  text = text.replace(/\s*,+\s*/g, ',');

  // Remove leading/trailing commas
  text = text.replace(/^,+|,+$/g, '').trim();

  return text;
}


const PHRASE_NOISE_PREFIX = new Set([
  'traces', 'trace', 'may', 'contain', 'contains', 'of', 'possible',
  'potential', 'allergen', 'warning', 'allergy', 'advice',
]);

function stripNoisePrefixes(phrase: string): string {
  const words = phrase.split(/\s+/);
  let start = 0;
  while (start < words.length && PHRASE_NOISE_PREFIX.has(words[start].toLowerCase())) {
    start++;
  }
  return words.slice(start).join(' ').trim();
}

export function extractIngredients(text: string): string[] {
  const ingredients: string[] = [];

  // Split by commas NOT inside brackets
  const topLevelParts = text.split(/,(?![^()]*\))/);

  topLevelParts.forEach(part => {
    const trimmed = part.trim();
    if (!trimmed) return;

    const bracketMatch = trimmed.match(/^(.*?)\((.*?)\)(.*)$/);

    if (bracketMatch) {
      // e.g. "butter (milk)" → parent="butter", children=["milk"]
      const parent   = stripNoisePrefixes(bracketMatch[1].trim());
      const children = bracketMatch[2]
        .split(',')
        .map(i => stripNoisePrefixes(i.trim()))
        .filter(Boolean);
      const after    = stripNoisePrefixes(bracketMatch[3].trim());

      if (parent)  ingredients.push(parent);
      ingredients.push(...children);
      if (after)   ingredients.push(after);
    } else {
  const andParts = trimmed.split(/\s+(?:and|&)\s+/i);
  andParts.forEach(part => {
    const cleaned = stripNoisePrefixes(part.trim());
    if (cleaned) ingredients.push(cleaned);
  });
}
  });


  return ingredients.filter(i => i.length >= 2);
}

/* ===================== WORD GROUPS ===================== */
export function extractWordGroups(phrases: string[]): string[] {
  const groups: string[] = [];
  phrases.forEach(phrase => {
    const words = phrase.split(/\s+/).filter(Boolean);
    groups.push(...words);
    for (let i = 0; i < words.length - 1; i++) {
      groups.push(words[i] + ' ' + words[i + 1]);
    }
  });
  return groups;
}

/* ===================== CROSS CONTAMINATION DETECTION ===================== */
const crossContamKeywords = [
  'contains',
  'contain',
  'may contain',
  'may contains',
  'may traces',
  'traces of',
  'trace of',
  'manufactured in a facility',
  'processed in a facility',
  'shared equipment',
  'same facility',
];

const negationKeywords = [
  'does not contain',
  'do not contain',
  'free from',
  'allergen free',
  'contains no',
];

export function hasCrossContaminationKeywords(text: string): boolean {
  const normalized = normalizeText(text);
  if (negationKeywords.some(p => normalized.includes(p))) {
    console.log('Negation phrase detected, ignoring cross-contamination keywords.');
    return false;
  }
  return crossContamKeywords.some(p => normalized.includes(p));
}

export function extractAllergensFromCrossContamPhrase(phrase: string): string[] {
  const regex =
    /(may contain|may contains|may traces|traces of|trace of|contains traces of|may contain traces of)\s+(.+)/i;
  const match = phrase.match(regex);
  if (!match) return [];
  let allergenPart = match[2].trim();
  allergenPart = allergenPart.replace(/[.,;!?\s]+$/, '');
  return allergenPart
    .split(/\band\b|,|&/i)
    .map(p => p.trim())
    .filter(p => p.length > 1);
}

/* ===================== PREPROCESS ===================== */
export async function preprocessIngredientText(rawText: string): Promise<string> {
  if (!rawText) return '';
  console.log('Language detection skipped — returning original text.');
  return rawText;
}

/* ===================== MAIN PIPELINE ===================== */
export async function processIngredientLabel(rawText: string) {
  const preprocessed = await preprocessIngredientText(rawText);
  const cleaned      = cleanText(preprocessed);
  const ingredients  = extractIngredients(cleaned);
  const wordGroups   = extractWordGroups(ingredients);
  const hasCrossContam = hasCrossContaminationKeywords(preprocessed);

  return {
    original:             rawText,
    processed:            cleaned,
    ingredients,
    wordGroups,
    hasCrossContamination: hasCrossContam,
  };
}