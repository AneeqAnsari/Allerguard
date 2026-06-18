import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { supabase } from '@/supabase';

export interface UserAllergyItem {
  user_allergy_id: number;
  allergen_id: number;
  severity: 'mild' | 'moderate' | 'severe';
  cross_contamination: boolean;
  allergens: {
    allergen_id: number;
    allergy_name: string;
  };
}

interface AllergenContextType {
  userAllergies: UserAllergyItem[];
  userAllergenIds: number[];
  loadingAllergies: boolean;
  refreshUserAllergies: () => Promise<void>;
  addUserAllergy: (item: UserAllergyItem) => void;
  removeUserAllergyById: (user_allergy_id: number) => void;
}

const AllergenContext = createContext<AllergenContextType | null>(null);

export function AllergenProvider({ children }: { children: React.ReactNode }) {
  const [userAllergies, setUserAllergies] = useState<UserAllergyItem[]>([]);
  const [loadingAllergies, setLoadingAllergies] = useState(false);

  const userAllergenIds = userAllergies.map(a => a.allergen_id);

  const refreshUserAllergies = useCallback(async () => {
    setLoadingAllergies(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('user_allergies')
        .select(`
          user_allergy_id,
          allergen_id,
          severity,
          cross_contamination,
          allergens (
            allergen_id,
            allergy_name
          )
        `)
        .eq('user_id', user.id);

      if (error) throw error;
      setUserAllergies((data as UserAllergyItem[]) || []);
    } catch (err) {
      console.error('Failed to load user allergies:', err);
    } finally {
      setLoadingAllergies(false);
    }
  }, []);

  // Optimistic add — instantly reflects in UI without waiting for re-fetch
  const addUserAllergy = useCallback((item: UserAllergyItem) => {
    setUserAllergies(prev => {
      // Replace if already exists (upsert behaviour)
      const exists = prev.find(a => a.allergen_id === item.allergen_id);
      if (exists) {
        return prev.map(a => a.allergen_id === item.allergen_id ? item : a);
      }
      return [...prev, item];
    });
  }, []);


  const removeUserAllergyById = useCallback((user_allergy_id: number) => {
    setUserAllergies(prev => prev.filter(a => a.user_allergy_id !== user_allergy_id));
  }, []);


useEffect(() => {
  // Load allergies for whoever is currently signed in
  refreshUserAllergies();

  // Listen for auth changes
  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    async (event, session) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        // New user signed in — fetch THEIR allergies
        await refreshUserAllergies();
      }
      if (event === "SIGNED_OUT") {
        // Clear previous user's data immediately
        setUserAllergies([]);
      }
    }
  );

  return () => subscription.unsubscribe();
}, []);

  return (
    <AllergenContext.Provider value={{
      userAllergies,
      userAllergenIds,
      loadingAllergies,
      refreshUserAllergies,
      addUserAllergy,
      removeUserAllergyById,
    }}>
      {children}
    </AllergenContext.Provider>
  );
}

export function useAllergens() {
  const ctx = useContext(AllergenContext);
  if (!ctx) throw new Error('useAllergens must be used inside AllergenProvider');
  return ctx;
}