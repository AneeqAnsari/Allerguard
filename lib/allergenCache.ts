// // // // import AsyncStorage from '@react-native-async-storage/async-storage';

// // // // const CACHE_KEY_ALLERGEN = 'allergen_cache_v1';
// // // // const CACHE_KEY_UNIGRAM = 'unigram_list_v1';
// // // // const CACHE_KEY_DATE = 'allergen_cache_date_v1';
// // // // const CACHE_TTL_DAYS = 7;

// // // // /* -------------------- SERIALIZATION -------------------- */

// // // // function serializeCache(cache: any): string {
// // // //   return JSON.stringify({
// // // //     triggers: cache.triggers,
// // // //     variants: cache.variants,
// // // //     symptomMap: Array.from(cache.symptomMap.entries()),
// // // //     crossContamMap: Array.from(cache.crossContamMap.entries()),
// // // //     severityMap: Array.from(cache.severityMap.entries()),
// // // //   });
// // // // }

// // // // function deserializeCache(raw: string): any {
// // // //   const parsed = JSON.parse(raw);
// // // //   return {
// // // //     triggers: parsed.triggers,
// // // //     variants: parsed.variants,
// // // //     symptomMap: new Map(parsed.symptomMap),
// // // //     crossContamMap: new Map(parsed.crossContamMap),
// // // //     severityMap: new Map(parsed.severityMap),
// // // //   };
// // // // }

// // // // /* -------------------- CHECK IF CACHE IS VALID -------------------- */
// // // // export async function isCacheValid(): Promise<boolean> {
// // // //   try {
// // // //     const dateStr = await AsyncStorage.getItem(CACHE_KEY_DATE);
// // // //     if (!dateStr) return false;
// // // //     const cachedDate = parseInt(dateStr, 10);
// // // //     const now = Date.now();
// // // //     const diffDays = (now - cachedDate) / (1000 * 60 * 60 * 24);
// // // //     const valid = diffDays < CACHE_TTL_DAYS;
// // // //     console.log(`📦 Cache age: ${diffDays.toFixed(1)} days — ${valid ? 'VALID' : 'EXPIRED'}`);
// // // //     return valid;
// // // //   } catch {
// // // //     return false;
// // // //   }
// // // // }

// // // // /* -------------------- SAVE TO ASYNC STORAGE -------------------- */
// // // // export async function saveToCache(allergenCache: any, unigramList: string[]): Promise<void> {
// // // //   try {
// // // //     await Promise.all([
// // // //       AsyncStorage.setItem(CACHE_KEY_ALLERGEN, serializeCache(allergenCache)),
// // // //       AsyncStorage.setItem(CACHE_KEY_UNIGRAM, JSON.stringify(unigramList)),
// // // //       AsyncStorage.setItem(CACHE_KEY_DATE, Date.now().toString()),
// // // //     ]);
// // // //     console.log('💾 Allergen data saved to AsyncStorage');
// // // //   } catch (error) {
// // // //     // Non-fatal — app still works, just slower next time
// // // //     console.warn('⚠️ Failed to save cache to AsyncStorage:', error);
// // // //   }
// // // // }

// // // // /* -------------------- LOAD FROM ASYNC STORAGE -------------------- */
// // // // export async function loadFromCache(): Promise<{
// // // //   allergenCache: any;
// // // //   unigramList: string[];
// // // // } | null> {
// // // //   try {
// // // //     const [rawCache, rawUnigrams] = await Promise.all([
// // // //       AsyncStorage.getItem(CACHE_KEY_ALLERGEN),
// // // //       AsyncStorage.getItem(CACHE_KEY_UNIGRAM),
// // // //     ]);

// // // //     if (!rawCache || !rawUnigrams) {
// // // //       console.log('📦 No cache found in AsyncStorage');
// // // //       return null;
// // // //     }

// // // //     const allergenCache = deserializeCache(rawCache);
// // // //     const unigramList = JSON.parse(rawUnigrams);

// // // //     console.log(`📦 Loaded from AsyncStorage: ${unigramList.length} unigrams, ${allergenCache.triggers.length} triggers`);
// // // //     return { allergenCache, unigramList };
// // // //   } catch (error) {
// // // //     console.warn('⚠️ Failed to load from AsyncStorage cache:', error);
// // // //     return null;
// // // //   }
// // // // }

// // // // /* -------------------- CLEAR CACHE (force refresh) -------------------- */
// // // // export async function clearAllergenCache(): Promise<void> {
// // // //   try {
// // // //     await Promise.all([
// // // //       AsyncStorage.removeItem(CACHE_KEY_ALLERGEN),
// // // //       AsyncStorage.removeItem(CACHE_KEY_UNIGRAM),
// // // //       AsyncStorage.removeItem(CACHE_KEY_DATE),
// // // //     ]);
// // // //     console.log('🗑️ Allergen cache cleared');
// // // //   } catch (error) {
// // // //     console.warn('⚠️ Failed to clear cache:', error);
// // // //   }
// // // // }

// // // import AsyncStorage from '@react-native-async-storage/async-storage';

// // // const CACHE_KEY_ALLERGEN = 'allergen_cache_v2';   // bumped version — old cache incompatible
// // // const CACHE_KEY_UNIGRAM  = 'unigram_list_v2';
// // // const CACHE_KEY_DATE     = 'allergen_cache_date_v2';
// // // const CACHE_TTL_DAYS     = 0.2;

// // // /* -------------------- SERIALIZATION -------------------- */

// // // function serializeCache(cache: any): string {
// // //   return JSON.stringify({
// // //     triggers:           cache.triggers,
// // //     variants:           cache.variants,
// // //     symptomMap:         Array.from(cache.symptomMap.entries()),
// // //     crossContamMap:     Array.from(cache.crossContamMap.entries()),
// // //     severityMap:        Array.from(cache.severityMap.entries()),
// // //     // Serialize pre-built lookup indexes so we don't rebuild on every cold load
// // //     exactTriggerMap:    Array.from(cache.exactTriggerMap.entries()),
// // //     exactVariantMap:    Array.from(cache.exactVariantMap.entries()),
// // //     boundaryTriggerList: cache.boundaryTriggerList,
// // //     boundaryVariantList: cache.boundaryVariantList,
// // //   });
// // // }

// // // function deserializeCache(raw: string): any {
// // //   const parsed = JSON.parse(raw);
// // //   return {
// // //     triggers:            parsed.triggers,
// // //     variants:            parsed.variants,
// // //     symptomMap:          new Map(parsed.symptomMap),
// // //     crossContamMap:      new Map(parsed.crossContamMap),
// // //     severityMap:         new Map(parsed.severityMap),
// // //     // Restore Maps from serialized entries
// // //     exactTriggerMap:     new Map(parsed.exactTriggerMap   ?? []),
// // //     exactVariantMap:     new Map(parsed.exactVariantMap   ?? []),
// // //     boundaryTriggerList: parsed.boundaryTriggerList ?? [],
// // //     boundaryVariantList: parsed.boundaryVariantList ?? [],
// // //   };
// // // }

// // // /* -------------------- CHECK IF CACHE IS VALID -------------------- */
// // // export async function isCacheValid(): Promise<boolean> {
// // //   try {
// // //     const dateStr = await AsyncStorage.getItem(CACHE_KEY_DATE);
// // //     if (!dateStr) return false;
// // //     const cachedDate = parseInt(dateStr, 10);
// // //     const now = Date.now();
// // //     const diffDays = (now - cachedDate) / (1000 * 60 * 60 * 24);
// // //     const valid = diffDays < CACHE_TTL_DAYS;
// // //     console.log(`📦 Cache age: ${diffDays.toFixed(1)} days — ${valid ? 'VALID' : 'EXPIRED'}`);
// // //     return valid;
// // //   } catch {
// // //     return false;
// // //   }
// // // }

// // // /* -------------------- SAVE TO ASYNC STORAGE -------------------- */
// // // export async function saveToCache(allergenCache: any, unigramList: string[]): Promise<void> {
// // //   try {
// // //     await Promise.all([
// // //       AsyncStorage.setItem(CACHE_KEY_ALLERGEN, serializeCache(allergenCache)),
// // //       AsyncStorage.setItem(CACHE_KEY_UNIGRAM,  JSON.stringify(unigramList)),
// // //       AsyncStorage.setItem(CACHE_KEY_DATE,     Date.now().toString()),
// // //     ]);
// // //     console.log('💾 Allergen data saved to AsyncStorage');
// // //   } catch (error) {
// // //     console.warn('⚠️ Failed to save cache to AsyncStorage:', error);
// // //   }
// // // }

// // // /* -------------------- LOAD FROM ASYNC STORAGE -------------------- */
// // // export async function loadFromCache(): Promise<{
// // //   allergenCache: any;
// // //   unigramList: string[];
// // // } | null> {
// // //   try {
// // //     const [rawCache, rawUnigrams] = await Promise.all([
// // //       AsyncStorage.getItem(CACHE_KEY_ALLERGEN),
// // //       AsyncStorage.getItem(CACHE_KEY_UNIGRAM),
// // //     ]);

// // //     if (!rawCache || !rawUnigrams) {
// // //       console.log('📦 No cache found in AsyncStorage');
// // //       return null;
// // //     }

// // //     const allergenCache = deserializeCache(rawCache);
// // //     const unigramList   = JSON.parse(rawUnigrams);

// // //     console.log(
// // //       `📦 Loaded from AsyncStorage: ${unigramList.length} unigrams, ` +
// // //       `${allergenCache.triggers.length} triggers, ` +
// // //       `${allergenCache.exactTriggerMap.size} trigger keys`
// // //     );
// // //     return { allergenCache, unigramList };
// // //   } catch (error) {
// // //     console.warn('⚠️ Failed to load from AsyncStorage cache:', error);
// // //     return null;
// // //   }
// // // }

// // // /* -------------------- CLEAR CACHE -------------------- */
// // // export async function clearAllergenCache(): Promise<void> {
// // //   try {
// // //     await Promise.all([
// // //       AsyncStorage.removeItem(CACHE_KEY_ALLERGEN),
// // //       AsyncStorage.removeItem(CACHE_KEY_UNIGRAM),
// // //       AsyncStorage.removeItem(CACHE_KEY_DATE),
// // //     ]);
// // //     console.log('🗑️ Allergen cache cleared');
// // //   } catch (error) {
// // //     console.warn('⚠️ Failed to clear cache:', error);
// // //   }
// // // }


// // import AsyncStorage from '@react-native-async-storage/async-storage';

// // const CACHE_KEY_ALLERGEN = 'allergen_cache_v2';
// // const CACHE_KEY_UNIGRAM  = 'unigram_list_v2';
// // const CACHE_KEY_DATE     = 'allergen_cache_date_v2';


// // const CACHE_TTL_DAYS = 7;

// // let memoryCache: {
// //   allergenCache: any;
// //   unigramList: string[];
// //   resolvedCache: any;   
// //   userId: string;       
// // } | null = null;

// // export function setMemoryCache(
// //   allergenCache: any,
// //   unigramList: string[],
// //   resolvedCache: any,
// //   userId: string
// // ): void {
// //   memoryCache = { allergenCache, unigramList, resolvedCache, userId };
// // }


// // export function invalidateResolvedCache(): void {
// //   if (memoryCache) {
// //     memoryCache.resolvedCache = null;
// //     console.log('🗑️ Resolved cache invalidated — user profile changed');
// //   }
// // }


// // export function getMemoryCache(userId: string): {
// //   allergenCache: any;
// //   unigramList: string[];
// //   resolvedCache: any | null;
// // } | null {
// //   if (!memoryCache || memoryCache.userId !== userId) return null;
// //   return memoryCache;
// // }

// // /* -------------------- SERIALIZATION -------------------- */

// // function serializeCache(cache: any): string {
// //   return JSON.stringify({
// //     triggers:            cache.triggers,
// //     variants:            cache.variants,
// //     symptomMap:          Array.from(cache.symptomMap.entries()),
// //     crossContamMap:      Array.from(cache.crossContamMap.entries()),
// //     severityMap:         Array.from(cache.severityMap.entries()),
// //     exactTriggerMap:     Array.from(cache.exactTriggerMap.entries()),
// //     exactVariantMap:     Array.from(cache.exactVariantMap.entries()),
// //     boundaryTriggerList: cache.boundaryTriggerList,
// //     boundaryVariantList: cache.boundaryVariantList,
// //   });
// // }

// // function deserializeCache(raw: string): any {
// //   const parsed = JSON.parse(raw);
// //   return {
// //     triggers:            parsed.triggers,
// //     variants:            parsed.variants,
// //     symptomMap:          new Map(parsed.symptomMap),
// //     crossContamMap:      new Map(parsed.crossContamMap),
// //     severityMap:         new Map(parsed.severityMap),
// //     exactTriggerMap:     new Map(parsed.exactTriggerMap   ?? []),
// //     exactVariantMap:     new Map(parsed.exactVariantMap   ?? []),
// //     boundaryTriggerList: parsed.boundaryTriggerList ?? [],
// //     boundaryVariantList: parsed.boundaryVariantList ?? [],
// //   };
// // }

// // /* ================================================================================
// //    OPTIMIZED: loadCacheIfValid
   
// //    OLD: isCacheValid() → AsyncStorage.getItem(DATE)          [round trip 1]
// //         loadFromCache() → AsyncStorage.multiGet([A, U])      [round trip 2]
// //    Total: 2 sequential AsyncStorage round trips (~200–400ms)
   
// //    NEW: AsyncStorage.multiGet([DATE, ALLERGEN, UNIGRAM])     [1 round trip]
// //    Total: 1 AsyncStorage round trip (~80–150ms)
// //    Saves: ~120–250ms on every hot-cache load
// //    ================================================================================ */
// // export async function loadCacheIfValid(): Promise<{
// //   allergenCache: any;
// //   unigramList: string[];
// // } | null> {
// //   // ── FASTEST PATH: in-memory cache (same session, 0ms) ──────────────────────
// //   if (memoryCache) {
// //     console.log('⚡ Memory cache hit — 0ms load');
// //     return { allergenCache: memoryCache.allergenCache, unigramList: memoryCache.unigramList };
// //   }

// //   try {
// //     // Single multiGet replaces 2 sequential getItem calls
// //     const results = await AsyncStorage.multiGet([
// //       CACHE_KEY_DATE,
// //       CACHE_KEY_ALLERGEN,
// //       CACHE_KEY_UNIGRAM,
// //     ]);

// //     const dateStr    = results[0][1];
// //     const rawCache   = results[1][1];
// //     const rawUnigrams = results[2][1];

// //     // Validity check
// //     if (!dateStr || !rawCache || !rawUnigrams) {
// //       console.log('📦 No cache found in AsyncStorage');
// //       return null;
// //     }

// //     const cachedDate = parseInt(dateStr, 10);
// //     const diffDays = (Date.now() - cachedDate) / (1000 * 60 * 60 * 24);
// //     const valid = diffDays < CACHE_TTL_DAYS;
// //     console.log(`📦 Cache age: ${diffDays.toFixed(1)} days — ${valid ? 'VALID' : 'EXPIRED'}`);

// //     if (!valid) return null;

// //     const allergenCache = deserializeCache(rawCache);
// //     const unigramList   = JSON.parse(rawUnigrams);

// //     console.log(
// //       `📦 Loaded from AsyncStorage: ${unigramList.length} unigrams, ` +
// //       `${allergenCache.triggers.length} triggers, ` +
// //       `${allergenCache.exactTriggerMap.size} trigger keys`
// //     );

// //     // Warm the memory cache so next scan in this session is instant
// //    setMemoryCache(allergenCache, unigramList, null, '');

// //     return { allergenCache, unigramList };
// //   } catch (error) {
// //     console.warn('⚠️ Failed to load from AsyncStorage cache:', error);
// //     return null;
// //   }
// // }

// // /* -------------------- SAVE TO ASYNC STORAGE -------------------- */
// // export async function saveToCache(allergenCache: any, unigramList: string[]): Promise<void> {
// //   try {
// //     // Use multiSet — single batch write instead of 3 separate setItem calls
// //     await AsyncStorage.multiSet([
// //       [CACHE_KEY_ALLERGEN, serializeCache(allergenCache)],
// //       [CACHE_KEY_UNIGRAM,  JSON.stringify(unigramList)],
// //       [CACHE_KEY_DATE,     Date.now().toString()],
// //     ]);

// //     // Also warm memory cache on save
// //     setMemoryCache(allergenCache, unigramList, null, '');
// //     console.log('💾 Allergen data saved to AsyncStorage + memory cache');
// //   } catch (error) {
// //     console.warn('⚠️ Failed to save cache to AsyncStorage:', error);
// //   }
// // }

// // /* -------------------- CLEAR CACHE -------------------- */
// // export async function clearAllergenCache(): Promise<void> {
// //   memoryCache = null;
// //   try {
// //     await AsyncStorage.multiRemove([CACHE_KEY_ALLERGEN, CACHE_KEY_UNIGRAM, CACHE_KEY_DATE]);
// //     console.log('🗑️ Allergen cache cleared');
// //   } catch (error) {
// //     console.warn('⚠️ Failed to clear cache:', error);
// //   }
// // }

// // /* -------------------- LEGACY EXPORTS (keep backward compat) -------------------- */
// // // These are kept so any other file importing them doesn't break

// // export async function isCacheValid(): Promise<boolean> {
// //   try {
// //     const dateStr = await AsyncStorage.getItem(CACHE_KEY_DATE);
// //     if (!dateStr) return false;
// //     const diffDays = (Date.now() - parseInt(dateStr, 10)) / (1000 * 60 * 60 * 24);
// //     return diffDays < CACHE_TTL_DAYS;
// //   } catch {
// //     return false;
// //   }
// // }

// // export async function loadFromCache(): Promise<{
// //   allergenCache: any;
// //   unigramList: string[];
// // } | null> {
// //   return loadCacheIfValid();
// // }


// import AsyncStorage from '@react-native-async-storage/async-storage';

// const CACHE_KEY_ALLERGEN = 'allergen_cache_v2';
// const CACHE_KEY_UNIGRAM  = 'unigram_list_v2';
// const CACHE_KEY_DATE     = 'allergen_cache_date_v2';

// const CACHE_TTL_DAYS = 7;

// let memoryCache: {
//   allergenCache: any;
//   unigramList: string[];
//   resolvedCache: any;
//   userId: string;
// } | null = null;

// // ─── Invalidation listener registry ──────────────────────────────────────────
// // Other modules (e.g. ScanResults) register here so their local caches
// // (fuzzyResultsCache, preprocessCache) are also cleared when the user's
// // allergy profile changes. This avoids a circular import.
// type InvalidationListener = () => void;
// const invalidationListeners: InvalidationListener[] = [];

// /**
//  * Register a callback that fires whenever invalidateResolvedCache() is called.
//  * Returns an unsubscribe function — call it when the component unmounts.
//  *
//  * Usage (module level in ScanResults.tsx):
//  *   const unsub = onAllergenCacheInvalidated(() => {
//  *     fuzzyResultsCacheStore.clear();
//  *     preprocessCacheStore.clear();
//  *   });
//  */
// export function onAllergenCacheInvalidated(listener: InvalidationListener): () => void {
//   invalidationListeners.push(listener);
//   return () => {
//     const idx = invalidationListeners.indexOf(listener);
//     if (idx !== -1) invalidationListeners.splice(idx, 1);
//   };
// }

// // ─────────────────────────────────────────────────────────────────────────────

// export function setMemoryCache(
//   allergenCache: any,
//   unigramList: string[],
//   resolvedCache: any,
//   userId: string
// ): void {
//   memoryCache = { allergenCache, unigramList, resolvedCache, userId };
// }

// /**
//  * Full 3-layer cache invalidation called whenever the user adds or removes
//  * an allergy. Clears:
//  *   1. memoryCache.resolvedCache  — forces buildAllergenCache() to re-resolve
//  *      user_allergies next scan (the allergenCache / unigramList are kept so
//  *      we don't have to re-fetch triggers/variants from Supabase)
//  *   2. AsyncStorage               — so a cold-start after the app restarts also
//  *      gets fresh data
//  *   3. All registered listeners   — e.g. fuzzyResultsCache in ScanResults.tsx
//  */
// export function invalidateResolvedCache(): void {
//   // Layer 1 — memory: null out only the resolved (per-user) slice.
//   // Keep allergenCache + unigramList so the next scan skips the Supabase
//   // triggers/variants fetch and only re-fetches user_allergies.
//   if (memoryCache) {
//     memoryCache.resolvedCache = null;
//     console.log('🗑️ [Cache] Layer 1 cleared — resolvedCache nulled in memory');
//   }

//   // Layer 2 — AsyncStorage: remove the persisted cache entirely (non-blocking).
//   // On next cold start the pipeline will hit Level 3 (Supabase) and rebuild.
//   AsyncStorage.multiRemove([CACHE_KEY_ALLERGEN, CACHE_KEY_UNIGRAM, CACHE_KEY_DATE])
//     .then(() => console.log('🗑️ [Cache] Layer 2 cleared — AsyncStorage removed'))
//     .catch(e => console.warn('⚠️ [Cache] AsyncStorage clear failed:', e));

//   // Layer 3 — notify all registered subscribers (e.g. fuzzy results map).
//   if (invalidationListeners.length > 0) {
//     invalidationListeners.forEach(fn => fn());
//     console.log(`🗑️ [Cache] Layer 3 cleared — notified ${invalidationListeners.length} listener(s)`);
//   }
// }

// export function getMemoryCache(userId: string): {
//   allergenCache: any;
//   unigramList: string[];
//   resolvedCache: any | null;
// } | null {
//   if (!memoryCache || memoryCache.userId !== userId) return null;
//   return memoryCache;
// }

// /* -------------------- SERIALIZATION -------------------- */

// function serializeCache(cache: any): string {
//   return JSON.stringify({
//     triggers:            cache.triggers,
//     variants:            cache.variants,
//     symptomMap:          Array.from(cache.symptomMap.entries()),
//     crossContamMap:      Array.from(cache.crossContamMap.entries()),
//     severityMap:         Array.from(cache.severityMap.entries()),
//     exactTriggerMap:     Array.from(cache.exactTriggerMap.entries()),
//     exactVariantMap:     Array.from(cache.exactVariantMap.entries()),
//     boundaryTriggerList: cache.boundaryTriggerList,
//     boundaryVariantList: cache.boundaryVariantList,
//   });
// }

// function deserializeCache(raw: string): any {
//   const parsed = JSON.parse(raw);
//   return {
//     triggers:            parsed.triggers,
//     variants:            parsed.variants,
//     symptomMap:          new Map(parsed.symptomMap),
//     crossContamMap:      new Map(parsed.crossContamMap),
//     severityMap:         new Map(parsed.severityMap),
//     exactTriggerMap:     new Map(parsed.exactTriggerMap   ?? []),
//     exactVariantMap:     new Map(parsed.exactVariantMap   ?? []),
//     boundaryTriggerList: parsed.boundaryTriggerList ?? [],
//     boundaryVariantList: parsed.boundaryVariantList ?? [],
//   };
// }

// /* ================================================================================
//    OPTIMIZED: loadCacheIfValid
//    Single AsyncStorage.multiGet replaces 2 sequential getItem calls (~120–250ms saved)
//    ================================================================================ */
// export async function loadCacheIfValid(): Promise<{
//   allergenCache: any;
//   unigramList: string[];
// } | null> {
//   // Fastest path: in-memory (same session, 0 ms)
//   if (memoryCache) {
//     console.log('⚡ [Cache] Memory hit — 0ms load');
//     return { allergenCache: memoryCache.allergenCache, unigramList: memoryCache.unigramList };
//   }

//   try {
//     const results = await AsyncStorage.multiGet([
//       CACHE_KEY_DATE,
//       CACHE_KEY_ALLERGEN,
//       CACHE_KEY_UNIGRAM,
//     ]);

//     const dateStr     = results[0][1];
//     const rawCache    = results[1][1];
//     const rawUnigrams = results[2][1];

//     if (!dateStr || !rawCache || !rawUnigrams) {
//       console.log('📦 [Cache] No AsyncStorage cache found');
//       return null;
//     }

//     const diffDays = (Date.now() - parseInt(dateStr, 10)) / (1000 * 60 * 60 * 24);
//     const valid    = diffDays < CACHE_TTL_DAYS;
//     console.log(`📦 [Cache] Age: ${diffDays.toFixed(1)} days — ${valid ? 'VALID' : 'EXPIRED'}`);

//     if (!valid) return null;

//     const allergenCache = deserializeCache(rawCache);
//     const unigramList   = JSON.parse(rawUnigrams);

//     console.log(
//       `📦 [Cache] Loaded from AsyncStorage: ${unigramList.length} unigrams, ` +
//       `${allergenCache.triggers.length} triggers, ` +
//       `${allergenCache.exactTriggerMap.size} trigger keys`
//     );

//     // Warm memory so next scan in this session is instant
//     setMemoryCache(allergenCache, unigramList, null, '');

//     return { allergenCache, unigramList };
//   } catch (error) {
//     console.warn('⚠️ [Cache] Failed to load from AsyncStorage:', error);
//     return null;
//   }
// }

// /* -------------------- SAVE TO ASYNC STORAGE -------------------- */
// export async function saveToCache(allergenCache: any, unigramList: string[]): Promise<void> {
//   try {
//     await AsyncStorage.multiSet([
//       [CACHE_KEY_ALLERGEN, serializeCache(allergenCache)],
//       [CACHE_KEY_UNIGRAM,  JSON.stringify(unigramList)],
//       [CACHE_KEY_DATE,     Date.now().toString()],
//     ]);

//     // Also warm memory cache on save
//     setMemoryCache(allergenCache, unigramList, null, '');
//     console.log('💾 [Cache] Saved to AsyncStorage + memory');
//   } catch (error) {
//     console.warn('⚠️ [Cache] Failed to save to AsyncStorage:', error);
//   }
// }

// /* -------------------- CLEAR CACHE (full wipe) -------------------- */
// export async function clearAllergenCache(): Promise<void> {
//   memoryCache = null;
//   try {
//     await AsyncStorage.multiRemove([CACHE_KEY_ALLERGEN, CACHE_KEY_UNIGRAM, CACHE_KEY_DATE]);
//     // Also notify listeners so fuzzy/preprocess caches are cleared too
//     invalidationListeners.forEach(fn => fn());
//     console.log('🗑️ [Cache] Full cache cleared (all layers)');
//   } catch (error) {
//     console.warn('⚠️ [Cache] Failed to clear cache:', error);
//   }
// }

// /* -------------------- LEGACY EXPORTS -------------------- */
// export async function isCacheValid(): Promise<boolean> {
//   try {
//     const dateStr = await AsyncStorage.getItem(CACHE_KEY_DATE);
//     if (!dateStr) return false;
//     const diffDays = (Date.now() - parseInt(dateStr, 10)) / (1000 * 60 * 60 * 24);
//     return diffDays < CACHE_TTL_DAYS;
//   } catch {
//     return false;
//   }
// }

// export async function loadFromCache(): Promise<{
//   allergenCache: any;
//   unigramList: string[];
// } | null> {
//   return loadCacheIfValid();
// }

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_KEY_ALLERGEN = 'allergen_cache_v2';
const CACHE_KEY_UNIGRAM  = 'unigram_list_v2';
const CACHE_KEY_DATE     = 'allergen_cache_date_v2';

const CACHE_TTL_DAYS = 7;

let memoryCache: {
  allergenCache: any;
  unigramList: string[];
  resolvedCache: any;
  userId: string;
} | null = null;

/* ================================================================
   INVALIDATION LISTENER REGISTRY
   Listeners are called whenever:
     - User adds or removes an allergy
     - User changes severity level of an allergy
     - User toggles cross-contamination warning for an allergy
   All three cases call invalidateResolvedCache() which wipes:
     1. memoryCache.resolvedCache  (in-memory per-user slice)
     2. AsyncStorage               (persisted cache)
     3. All registered listeners   (e.g. fuzzyResultsCache in ScanResults)
   ================================================================ */
type InvalidationListener = () => void;
const invalidationListeners: InvalidationListener[] = [];

/**
 * Register a callback fired on any profile change (add/remove allergy,
 * severity change, cross-contamination toggle).
 * Returns an unsubscribe function.
 */
export function onAllergenCacheInvalidated(listener: InvalidationListener): () => void {
  invalidationListeners.push(listener);
  return () => {
    const idx = invalidationListeners.indexOf(listener);
    if (idx !== -1) invalidationListeners.splice(idx, 1);
  };
}

/* -------------------- MEMORY CACHE -------------------- */
export function setMemoryCache(
  allergenCache: any,
  unigramList: string[],
  resolvedCache: any,
  userId: string
): void {
  memoryCache = { allergenCache, unigramList, resolvedCache, userId };
}

/**
 * Full invalidation — call this on ANY of:
 *   • Allergy added
 *   • Allergy removed
 *   • Severity level changed
 *   • Cross-contamination toggle changed
 *
 * Clears resolvedCache in memory, wipes AsyncStorage, and notifies
 * all listeners (e.g. fuzzyResultsCache, preprocessCache in ScanResults).
 */
export function invalidateResolvedCache(): void {
  // Layer 1 — memory: clear only the per-user resolved slice.
  // triggers/variants are kept so next scan skips the heavy Supabase fetch.
  if (memoryCache) {
    memoryCache.resolvedCache = null;
    console.log('🗑️ [Cache] Layer 1 cleared — resolvedCache nulled in memory');
  }

  // Layer 2 — AsyncStorage: wipe persisted cache (non-blocking).
  AsyncStorage.multiRemove([CACHE_KEY_ALLERGEN, CACHE_KEY_UNIGRAM, CACHE_KEY_DATE])
    .then(() => console.log('🗑️ [Cache] Layer 2 cleared — AsyncStorage removed'))
    .catch(e => console.warn('⚠️ [Cache] AsyncStorage clear failed:', e));

  // Layer 3 — Notify all registered subscribers.
  if (invalidationListeners.length > 0) {
    invalidationListeners.forEach(fn => fn());
    console.log(`🗑️ [Cache] Layer 3 cleared — notified ${invalidationListeners.length} listener(s)`);
  }
}

export function getMemoryCache(userId: string): {
  allergenCache: any;
  unigramList: string[];
  resolvedCache: any | null;
} | null {
  if (!memoryCache || memoryCache.userId !== userId) return null;
  return memoryCache;
}

/* -------------------- SERIALIZATION -------------------- */
function serializeCache(cache: any): string {
  return JSON.stringify({
    triggers:               cache.triggers,
    variants:               cache.variants,
    symptomMap:             Array.from(cache.symptomMap.entries()),
    crossContamMap:         Array.from(cache.crossContamMap.entries()),
    severityMap:            Array.from(cache.severityMap.entries()),
    // Tier 1
    exactTriggerMapTier1:   Array.from(cache.exactTriggerMapTier1.entries()),
    exactVariantMapTier1:   Array.from(cache.exactVariantMapTier1.entries()),
    boundaryTriggerListTier1: cache.boundaryTriggerListTier1,
    boundaryVariantListTier1: cache.boundaryVariantListTier1,
    // Tier 2
    exactTriggerMapTier2:   Array.from(cache.exactTriggerMapTier2.entries()),
    exactVariantMapTier2:   Array.from(cache.exactVariantMapTier2.entries()),
    boundaryTriggerListTier2: cache.boundaryTriggerListTier2,
    boundaryVariantListTier2: cache.boundaryVariantListTier2,
  });
}

function deserializeCache(raw: string): any {
  const p = JSON.parse(raw);
  return {
    triggers:  p.triggers,
    variants:  p.variants,
    symptomMap:    new Map(p.symptomMap),
    crossContamMap: new Map(p.crossContamMap),
    severityMap:   new Map(p.severityMap),
    // Tier 1
    exactTriggerMapTier1:   new Map(p.exactTriggerMapTier1   ?? []),
    exactVariantMapTier1:   new Map(p.exactVariantMapTier1   ?? []),
    boundaryTriggerListTier1: p.boundaryTriggerListTier1 ?? [],
    boundaryVariantListTier1: p.boundaryVariantListTier1 ?? [],
    // Tier 2
    exactTriggerMapTier2:   new Map(p.exactTriggerMapTier2   ?? []),
    exactVariantMapTier2:   new Map(p.exactVariantMapTier2   ?? []),
    boundaryTriggerListTier2: p.boundaryTriggerListTier2 ?? [],
    boundaryVariantListTier2: p.boundaryVariantListTier2 ?? [],
  };
}

/* -------------------- LOAD FROM CACHE -------------------- */
export async function loadCacheIfValid(): Promise<{
  allergenCache: any;
  unigramList: string[];
} | null> {
  // Fastest path: in-memory hit (0ms)
  if (memoryCache) {
    console.log('⚡ [Cache] Memory hit — 0ms load');
    return { allergenCache: memoryCache.allergenCache, unigramList: memoryCache.unigramList };
  }

  try {
    const results = await AsyncStorage.multiGet([
      CACHE_KEY_DATE,
      CACHE_KEY_ALLERGEN,
      CACHE_KEY_UNIGRAM,
    ]);

    const dateStr     = results[0][1];
    const rawCache    = results[1][1];
    const rawUnigrams = results[2][1];

    if (!dateStr || !rawCache || !rawUnigrams) {
      console.log('📦 [Cache] No AsyncStorage cache found');
      return null;
    }

    const diffDays = (Date.now() - parseInt(dateStr, 10)) / (1000 * 60 * 60 * 24);
    const valid    = diffDays < CACHE_TTL_DAYS;
    console.log(`📦 [Cache] Age: ${diffDays.toFixed(1)} days — ${valid ? 'VALID' : 'EXPIRED'}`);
    if (!valid) return null;

    const allergenCache = deserializeCache(rawCache);
    const unigramList   = JSON.parse(rawUnigrams);

    console.log(
      `📦 [Cache] Loaded from AsyncStorage: ${unigramList.length} unigrams, ` +
      `${allergenCache.triggers.length} triggers`
    );

    setMemoryCache(allergenCache, unigramList, null, '');
    return { allergenCache, unigramList };
  } catch (error) {
    console.warn('⚠️ [Cache] Failed to load from AsyncStorage:', error);
    return null;
  }
}

/* -------------------- SAVE TO ASYNC STORAGE -------------------- */
export async function saveToCache(allergenCache: any, unigramList: string[]): Promise<void> {
  try {
    await AsyncStorage.multiSet([
      [CACHE_KEY_ALLERGEN, serializeCache(allergenCache)],
      [CACHE_KEY_UNIGRAM,  JSON.stringify(unigramList)],
      [CACHE_KEY_DATE,     Date.now().toString()],
    ]);
    setMemoryCache(allergenCache, unigramList, null, '');
    console.log('💾 [Cache] Saved to AsyncStorage + memory');
  } catch (error) {
    console.warn('⚠️ [Cache] Failed to save to AsyncStorage:', error);
  }
}

/* -------------------- CLEAR CACHE (full wipe) -------------------- */
export async function clearAllergenCache(): Promise<void> {
  memoryCache = null;
  try {
    await AsyncStorage.multiRemove([CACHE_KEY_ALLERGEN, CACHE_KEY_UNIGRAM, CACHE_KEY_DATE]);
    invalidationListeners.forEach(fn => fn());
    console.log('🗑️ [Cache] Full cache cleared (all layers)');
  } catch (error) {
    console.warn('⚠️ [Cache] Failed to clear cache:', error);
  }
}

/* -------------------- LEGACY EXPORTS -------------------- */
export async function isCacheValid(): Promise<boolean> {
  try {
    const dateStr = await AsyncStorage.getItem(CACHE_KEY_DATE);
    if (!dateStr) return false;
    const diffDays = (Date.now() - parseInt(dateStr, 10)) / (1000 * 60 * 60 * 24);
    return diffDays < CACHE_TTL_DAYS;
  } catch {
    return false;
  }
}

export async function loadFromCache(): Promise<{
  allergenCache: any;
  unigramList: string[];
} | null> {
  return loadCacheIfValid();
}