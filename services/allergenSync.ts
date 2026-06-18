import { supabase } from "../supabase";
import { getDb, initDatabase, execAsync, getAllAsync, getFirstAsync } from "../lib/database";

export interface LocalUserAllergen {
  id?: number;
  user_id: string;
  allergen_id?: number;
  allergen_name: string;
  notes?: string;
  created_at?: string;
  supabase_id?: number;
  pending_sync?: number;
}

// Initialize SQLite tables
export async function initAllergenSyncTables() {
  await initDatabase();
}

// Get or create allergen in Supabase
async function getOrCreateAllergen(allergenName: string): Promise<number | null> {
  const { data: existing } = await supabase
    .from("allergens")
    .select("allergen_id")
    .eq("allergen_name", allergenName)
    .maybeSingle();

  if (existing) return existing.allergen_id;

  const { data: newAllergen, error } = await supabase
    .from("allergens")
    .insert({ allergen_name: allergenName })
    .select("allergen_id")
    .single();

  if (error) {
    console.error("Failed to create allergen:", error);
    return null;
  }
  return newAllergen.allergen_id;
}

// Save allergen to SQLite
export async function saveUserAllergenToSQLite(
  userId: string,
  allergenId: number | null,
  allergenName: string,
  notes?: string,
  supabaseId?: number
): Promise<boolean> {
  try {
    const existing = await getFirstAsync<{ id: number }>(
      "SELECT id FROM user_allergens WHERE user_id = ? AND allergen_name = ?",
      [userId, allergenName]
    );

    const syncTime = supabaseId ? new Date().toISOString() : null;
    const pendingSync = supabaseId ? 0 : 1;

    if (existing) {
      await execAsync(
        `UPDATE user_allergens
         SET notes = ?, allergen_id = ?, supabase_id = ?, pending_sync = ?, created_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [notes || null, allergenId || null, supabaseId || null, pendingSync, existing.id]
      );
    } else {
      await execAsync(
        `INSERT INTO user_allergens (user_id, allergen_id, allergen_name, notes, supabase_id, pending_sync)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, allergenId || null, allergenName, notes || null, supabaseId || null, pendingSync]
      );
    }

    return true;
  } catch (error) {
    console.error("SQLite save error:", error);
    return false;
  }
}

// Load user allergens (SQLite + Supabase sync)
export async function loadUserAllergensSynced(userId: string): Promise<LocalUserAllergen[]> {
  await initAllergenSyncTables();
  const localAllergens = await getAllAsync<LocalUserAllergen>(
    "SELECT * FROM user_allergens WHERE user_id = ?",
    [userId]
  );

  try {
    const { data: supabaseAllergens } = await supabase
      .from("user_allergens")
      .select("allergen_id, notes")
      .eq("user_id", userId);

    for (const record of supabaseAllergens || []) {
      const { data: allergenData } = await supabase
        .from("allergens")
        .select("allergen_name")
        .eq("allergen_id", record.allergen_id)
        .single();

      if (allergenData)
        await saveUserAllergenToSQLite(
          userId,
          record.allergen_id,
          allergenData.allergen_name,
          record.notes,
          undefined
        );
    }
  } catch (err) {
    console.warn("Supabase sync failed, using local data:", err);
  }

  return await getAllAsync<LocalUserAllergen>("SELECT * FROM user_allergens WHERE user_id = ?", [userId]);
}

// Save user allergens (Supabase + SQLite)
export async function saveUserAllergensSynced(
  userId: string,
  allergens: { allergen_name: string; notes?: string }[]
): Promise<{ success: boolean; error?: string }> {
  try {
    await initAllergenSyncTables();

    for (const allergen of allergens) {
      const allergenId = await getOrCreateAllergen(allergen.allergen_name);
      if (!allergenId) continue;

      const { data: supabaseData, error: supabaseError } = await supabase
        .from("user_allergens")
        .upsert(
          {
            user_id: userId,
            allergen_id: allergenId,
            notes: allergen.notes || null,
            allergen_name: allergen.allergen_name,
          },
          { onConflict: ["user_id", "allergen_id"] }
        )
        .select()
        .single();

      if (supabaseError) console.error("Supabase save error:", supabaseError);

      await saveUserAllergenToSQLite(userId, allergenId, allergen.allergen_name, allergen.notes, supabaseData?.id);
    }

    return { success: true };
  } catch (error: any) {
    console.error("Critical save error:", error);
    return { success: false, error: error.message };
  }
}

// Sync pending allergens
export async function syncPendingAllergens(userId: string): Promise<number> {
  const pending = await getAllAsync<LocalUserAllergen>(
    "SELECT * FROM user_allergens WHERE user_id = ? AND (pending_sync = 1 OR supabase_id IS NULL)",
    [userId]
  );

  let syncedCount = 0;
  for (const record of pending) {
    try {
      if (!record.allergen_name) continue;

      const allergenId = await getOrCreateAllergen(record.allergen_name);
      const { data: supabaseData, error } = await supabase
        .from("user_allergens")
        .upsert(
          {
            user_id: userId,
            allergen_id: allergenId,
            notes: record.notes || null,
          },
          { onConflict: ["user_id", "allergen_id"] }
        )
        .select()
        .single();

      if (!error && supabaseData)
        await execAsync(
          "UPDATE user_allergens SET supabase_id = ?, pending_sync = 0 WHERE id = ?",
          [supabaseData.id, record.id]
        );

      syncedCount++;
    } catch (err) {
      console.error("Failed to sync record:", record.id, err);
    }
  }

  return syncedCount;
}
