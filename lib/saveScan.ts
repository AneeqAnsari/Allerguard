import { supabase } from '../supabase';
import { DetectedAllergen } from './allergenDetector';

export async function saveScanToBackend({
  userId,
  rawText,
  cleanedText,
  ingredients,
  detectedAllergens,
  hasCrossContamination,
}: {
  userId: string;
  rawText: string;
  cleanedText: string;
  ingredients: string[];
  detectedAllergens: DetectedAllergen[];
  hasCrossContamination: boolean;
}) {
  // 1️⃣ Insert scan
  const { data: scan, error: scanError } = await supabase
    .from('scans')
    .insert({
      user_id: userId,
      raw_text: rawText,
      cleaned_text: cleanedText,
      has_cross_contamination: hasCrossContamination,
    })
    .select()
    .single();

  if (scanError) throw scanError;

  // 2️⃣ Insert ingredients
  if (ingredients.length > 0) {
    await supabase.from('scan_ingredients').insert(
      ingredients.map(name => ({
        scan_id: scan.scan_id,
        ingredient_name: name,
      }))
    );
  }

  // 3️⃣ Insert allergens
  const validAllergens = detectedAllergens.filter(a => a.allergen_id > 0);

  if (validAllergens.length > 0) {
    await supabase.from('scan_allergens').insert(
      validAllergens.map(a => ({
        scan_id: scan.scan_id,
        allergen_id: a.allergen_id,
        matched_ingredient: a.matched_word,
        match_level: a.match_level,
        cross_contamination: a.cross_contamination,
      }))
    );
  }

  return scan.scan_id;
}
