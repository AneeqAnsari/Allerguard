//fuzzyData
import { supabase } from '../supabase';

export interface AllergenTrigger {
  trigger_id: number;
  allergen_id?: number | null;
  common_names?: string | null;
  scientific_names?: string | null;
}

export interface AllergenVariant {
  variant_id: number;
  trigger_id?: number | null;
  variant_type?: string | null;
  name?: string | null;
}

export async function fetchAllergenTriggers(): Promise<AllergenTrigger[]> {
  const { data, error } = await supabase
    .from<AllergenTrigger>('allergen_triggers')
    .select('trigger_id, allergen_id, common_names, scientific_names');

  if (error) throw error;

  return data ?? [];
}

export async function fetchAllergenVariants(): Promise<AllergenVariant[]> {
  const { data, error } = await supabase
    .from<AllergenVariant>('allergen_variants')
    .select('variant_id, trigger_id, variant_type, name');

  if (error) throw error;

  return data ?? [];
}
