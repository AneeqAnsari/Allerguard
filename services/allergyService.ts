import { supabase } from '../supabase'

export interface Allergen {
  allergen_id: number
  allergy_name: string
  summary?: string | null
  severity?: string | null
}

export interface UserAllergy {
  user_allergy_id: number
  user_id: string
  allergen_id: number
  severity?: string | null
  cross_contamination?: boolean | null
  allergens: Allergen
}

export interface AllergenTrigger {
  trigger_id: number
  allergen_id?: number | null
  common_names?: string | null
  scientific_names?: string | null
  notes?: string | null
  cross_reactivity?: string | null
}

export interface AllergenVariant {
  variant_id: number
  trigger_id?: number | null
  variant_type?: string | null
  name?: string | null
}

export async function fetchUserAllergens(userId: string): Promise<UserAllergy[]> {
  const { data, error } = await supabase
    .from<UserAllergy>('user_allergies')
    .select('user_allergy_id, user_id, allergen_id, severity, cross_contamination, allergens(allergen_id, allergy_name)')
    .eq('user_id', userId)

  if (error) {
    throw error
  }

  return data ?? []
}

export async function fetchAllergenTriggers(): Promise<AllergenTrigger[]> {
  const { data, error } = await supabase
    .from<AllergenTrigger>('allergen_triggers')
    .select('*')

  if (error) {
    throw error
  }

  return data ?? []
}

export async function fetchAllergenVariants(): Promise<AllergenVariant[]> {
  const { data, error } = await supabase
    .from<AllergenVariant>('allergen_variants')
    .select('*')

  if (error) {
    throw error
  }

  return data ?? []
}
