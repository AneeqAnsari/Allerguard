import { supabase } from '../supabase';

export async function getRecentScans(userId: string) {
  if (!userId) return [];

  const { data, error } = await supabase
    .from('scans')
    .select(`
      scan_id,
      raw_text,
      cleaned_text,
      has_cross_contamination,
      scanned_at,
      scan_allergens (
        matched_ingredient,
        match_level,
        cross_contamination,
        detected_at
      )
    `)
    .eq('user_id', userId)
    .order('scanned_at', { ascending: false })
    .limit(10);

  if (error) {
    console.error('Error fetching recent scans with allergens:', error);
    return [];
  }

  // Map to UI friendly format
  return data.map(scan => ({
    id: scan.scan_id,
    rawText: scan.raw_text,
    cleanedText: scan.cleaned_text,
    hasCrossContamination: scan.has_cross_contamination,
    scannedAt: scan.scanned_at,
    allergens: scan.scan_allergens?.map(allergen => ({
      matchedIngredient: allergen.matched_ingredient,
      matchLevel: allergen.match_level,
      crossContamination: allergen.cross_contamination,
      detectedAt: allergen.detected_at,
    })) ?? [],
  }));
}
