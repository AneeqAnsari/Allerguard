

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  LayoutAnimation,
  Platform,
  UIManager,
  Animated,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import CustomButton from '@/components/CustomButton';
import Header from '../../components/Header';
import { colors, fonts } from '@/constants/colors';
import { supabase } from '../../supabase';
import { TAB_BAR_HEIGHT } from '@/constants/layout';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface ScanAllergen {
  matched_ingredient: string;
  cross_contamination: boolean;
  detected_at: string;
}

interface ScanGroup {
  scan_id: string;
  scanned_at: string | null;
  cleaned_text: string | null;
  allergens: ScanAllergen[];
}

// ── PulseDot ──────────────────────────────────────────────────────────────────
const PulseDot = ({ active }: { active: boolean }) => {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.4, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1,   duration: 700, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [active]);
  if (!active) return null;
  return (
    <View style={styles.pulseDotWrap}>
      <Animated.View style={[styles.pulseDotRing, { transform: [{ scale: pulse }] }]} />
      <View style={styles.pulseDot} />
    </View>
  );
};

// ── Main component ────────────────────────────────────────────────────────────
const Scan = () => {
  const [scanGroups, setScanGroups]   = useState<ScanGroup[]>([]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [userId, setUserId]           = useState<string | null>(null);
  const [loading, setLoading]         = useState(true);
  const [isLive, setIsLive]           = useState(false);
  const [newBadge, setNewBadge]       = useState(0);
  const fadeAnim                      = useRef(new Animated.Value(0)).current;
  const userIdRef                     = useRef<string | null>(null);

  // ─── Auth ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const id = data.user?.id ?? null;
      setUserId(id);
      userIdRef.current = id;
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const id = session?.user?.id ?? null;
      setUserId(id);
      userIdRef.current = id;
    });
    return () => sub?.subscription.unsubscribe();
  }, []);

  // ─── Fetch & group by scan ────────────────────────────────────────────────
  const fetchScans = useCallback(async (uid: string) => {
    try {
      setLoading(true);

      const { data: userScans, error: scansError } = await supabase
        .from('scans')
        .select('scan_id, cleaned_text, scanned_at')
        .eq('user_id', uid)
        .order('scanned_at', { ascending: false })
        .limit(10);

      if (scansError) { console.error('scans error:', scansError); return; }
      if (!userScans || userScans.length === 0) { setScanGroups([]); return; }

      const scanIds = userScans.map((s: any) => s.scan_id);

      const { data: allergens, error: allergenError } = await supabase
        .from('scan_allergens')
        .select('scan_id, matched_ingredient, cross_contamination, detected_at')
        .in('scan_id', scanIds)
        .order('detected_at', { ascending: false });

      if (allergenError) { console.error('allergens error:', allergenError); return; }

      const allergenMap: Record<string, ScanAllergen[]> = {};
      for (const a of (allergens || [])) {
        if (!allergenMap[a.scan_id]) allergenMap[a.scan_id] = [];
        allergenMap[a.scan_id].push({
          matched_ingredient:  a.matched_ingredient,
          cross_contamination: a.cross_contamination ?? false,
          detected_at:         a.detected_at,
        });
      }

      const groups: ScanGroup[] = userScans.map((s: any) => ({
        scan_id:      s.scan_id,
        scanned_at:   s.scanned_at,
        cleaned_text: s.cleaned_text,
        allergens:    allergenMap[s.scan_id] ?? [],
      }));

      setScanGroups(groups);
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    } catch (err) {
      console.error('fetchScans error:', err);
    } finally {
      setLoading(false);
    }
  }, [fadeAnim]);

  useFocusEffect(
    useCallback(() => {
      const uid = userIdRef.current;
      if (uid) fetchScans(uid);
    }, [fetchScans])
  );

  // ─── Realtime ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`scan_realtime_${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scans', filter: `user_id=eq.${userId}` },
        () => { fetchScans(userId); setNewBadge(p => p + 1); setTimeout(() => setNewBadge(0), 4000); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'scan_allergens' },
        () => fetchScans(userId))
      .subscribe(status => setIsLive(status === 'SUBSCRIBED'));
    return () => { supabase.removeChannel(channel); setIsLive(false); };
  }, [userId, fetchScans]);

  // ─── Helpers ──────────────────────────────────────────────────────────────
  const toggleExpand = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return 'Unknown date';
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const totalScans     = scanGroups.length;
  const totalAllergens = scanGroups.reduce((sum, g) => sum + g.allergens.length, 0);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[styles.container, { paddingBottom: TAB_BAR_HEIGHT }]} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <Header />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Hero card ── */}
        <LinearGradient
          colors={['#ECFDF5', '#D1FAE5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.scanCard}
        >
          <View style={styles.liveRow}>
            <PulseDot active={isLive} />
            <Text style={[styles.liveText, { color: isLive ? '#16A34A' : '#9CA3AF' }]}>
              {isLive ? 'Live' : 'Offline'}
            </Text>
            {newBadge > 0 && (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>+{newBadge} new</Text>
              </View>
            )}
          </View>

          <View style={styles.scanIconContainer}>
            <Ionicons name="scan-outline" size={42} color="#16A34A" />
          </View>
          <Text style={styles.scanTitle}>Scan for Allergens</Text>
          <Text style={styles.scanDescription}>
            Point your camera at any ingredient label. AllerGuard detects risks in seconds.
          </Text>
          <CustomButton
            title="Start Scanning"
            onPress={() => router.push('/scanCamera')}
            variant="green"
            style={{ width: 200, marginTop: 10 }}
          />
        </LinearGradient>

        {/* ── Stats row ── */}
        {totalScans > 0 && (
          <View style={styles.statsRow}>
            <View style={[styles.statChip, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="scan-outline" size={14} color="#3B82F6" />
              <Text style={[styles.statChipText, { color: '#3B82F6' }]}>{totalScans} Scans</Text>
            </View>
            <View style={[styles.statChip, { backgroundColor: '#FEF2F2' }]}>
              <Ionicons name="alert-circle-outline" size={14} color="#DC2626" />
              <Text style={[styles.statChipText, { color: '#DC2626' }]}>{totalAllergens} Allergens</Text>
            </View>
          </View>
        )}

        {/* ── Recent Scans ── */}
        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentTitle}>Recent Scans</Text>
            {loading && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          {!loading && scanGroups.length === 0 && (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="scan-outline" size={40} color="#D1D5DB" />
              </View>
              <Text style={styles.emptyTitle}>No scans yet</Text>
              <Text style={styles.emptyText}>Tap "Start Scanning" to check your first product.</Text>
            </View>
          )}

          <Animated.View style={{ opacity: fadeAnim }}>
            {scanGroups.map((group) => {
              const isExpanded = expandedIds.includes(group.scan_id);
              const hasCross   = group.allergens.some(a => a.cross_contamination);

              return (
                <View key={group.scan_id} style={styles.scanCard2}>

                  {/* ── Card header ── */}
                  <TouchableOpacity
                    style={styles.cardHeader}
                    activeOpacity={0.75}
                    onPress={() => toggleExpand(group.scan_id)}
                  >
                    <View style={styles.cardHeaderLeft}>
                      <Text style={styles.cardDate}>{formatDate(group.scanned_at)}</Text>
                    </View>

                    <View style={styles.cardHeaderRight}>
                      {/* Red tint chip when allergens exist */}
                      <View style={[
                        styles.countChip,
                        group.allergens.length > 0 && { backgroundColor: '#FEF2F2' },
                      ]}>
                        <Text style={[
                          styles.countChipText,
                          group.allergens.length > 0 && { color: '#DC2626' },
                        ]}>
                          {group.allergens.length} allergen{group.allergens.length !== 1 ? 's' : ''}
                        </Text>
                      </View>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color="#9CA3AF"
                      />
                    </View>
                  </TouchableOpacity>

                  {/* ── Collapsed preview: pill row of allergen names ── */}
                  {!isExpanded && group.allergens.length > 0 && (
                    <View style={styles.previewRow}>
                      {group.allergens.slice(0, 4).map((a, i) => (
                        <View key={i} style={styles.previewPill}>
                          <Text style={styles.previewPillText} numberOfLines={1}>
                            {a.matched_ingredient}
                          </Text>
                        </View>
                      ))}
                      {group.allergens.length > 4 && (
                        <View style={styles.morePill}>
                          <Text style={styles.morePillText}>+{group.allergens.length - 4} more</Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* ── Expanded detail ── */}
                  {isExpanded && (
                    <View style={styles.expandedBody}>
                      <View style={styles.divider} />

                      {/* Allergen list */}
                      <Text style={styles.allergenSectionLabel}>Detected Allergens</Text>
                      {group.allergens.map((a, i) => (
                        <View key={i} style={styles.allergenRow}>
                          <View style={styles.allergenDot} />
                          <View style={styles.allergenRowCenter}>
                            <Text style={styles.allergenName}>{a.matched_ingredient}</Text>
                            {a.cross_contamination && (
                              <Text style={styles.allergenCross}>⚠ Cross-contam.</Text>
                            )}
                          </View>
                        </View>
                      ))}

                      {/* Ingredient pills */}
                      {group.cleaned_text ? (
                        <View style={{ marginTop: 14 }}>
                          <Text style={styles.ingredientSectionLabel}>Full Ingredients</Text>
                          <View style={styles.ingredientWrap}>
                            {group.cleaned_text
                              .split(',')
                              .map(i => i.trim())
                              .filter(i => i.length > 0)
                              .map((ingredient, i) => (
                                <View key={i} style={styles.ingredientPill}>
                                  <Text style={styles.ingredientPillText}>{ingredient}</Text>
                                </View>
                              ))}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            })}
          </Animated.View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
};

export default Scan;

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#fff' },
  content:      { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 48 },

  scanCard:          { borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#BBF7D0' },
  liveRow:           { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16, alignSelf: 'flex-end' },
  liveText:          { fontSize: 12, fontFamily: fonts.poppinsMedium, fontWeight: '600' },
  pulseDotWrap:      { width: 14, height: 14, justifyContent: 'center', alignItems: 'center' },
  pulseDotRing:      { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: 'rgba(22,163,74,0.25)' },
  pulseDot:          { width: 7, height: 7, borderRadius: 4, backgroundColor: '#16A34A' },
  newBadge:          { backgroundColor: '#16A34A', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  newBadgeText:      { color: '#fff', fontSize: 11, fontWeight: '700' },
  scanIconContainer: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: '#16A34A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 4 },
  scanTitle:         { fontSize: 20, fontFamily: fonts.poppinsSemiBold, color: '#111827', marginBottom: 8, textAlign: 'center' },
  scanDescription:   { fontSize: 13, fontFamily: fonts.poppins, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 20, paddingHorizontal: 8 },

  statsRow:     { flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap' },
  statChip:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  statChipText: { fontSize: 12, fontWeight: '700', fontFamily: fonts.poppinsMedium },

  recentSection: { marginBottom: 12 },
  recentHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  recentTitle:   { fontSize: 17, fontFamily: fonts.poppinsSemiBold, color: '#111827' },

  emptyState:    { alignItems: 'center', paddingVertical: 40, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#F3F4F6' },
  emptyIconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#F9FAFB', justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle:    { fontSize: 16, fontFamily: fonts.poppinsSemiBold, color: '#374151', marginBottom: 6 },
  emptyText:     { fontSize: 13, color: '#9CA3AF', textAlign: 'center', paddingHorizontal: 24, lineHeight: 19 },


  scanCard2: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },


  cardHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  cardHeaderLeft:  { flex: 1, gap: 4 },
  cardHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardDate:        { fontSize: 13, fontFamily: fonts.poppinsMedium, color: '#6B7280', fontWeight: '500' },
  countChip:       { backgroundColor: '#F3F4F6', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  countChipText:   { fontSize: 11, color: '#6B7280', fontWeight: '700' },


  previewRow:      { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 14, paddingBottom: 14 },
  previewPill:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  previewPillText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },
  morePill:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#F3F4F6' },
  morePillText:    { fontSize: 12, color: '#6B7280', fontWeight: '600' },


  expandedBody: { paddingHorizontal: 14, paddingBottom: 16 },
  divider:      { height: 1, backgroundColor: '#F3F4F6', marginBottom: 12 },

  crossBanner:     { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#FFFBEB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12, borderWidth: 1, borderColor: '#FDE68A' },
  crossBannerText: { fontSize: 12, color: '#D97706', fontWeight: '600', flex: 1 },


  allergenSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  
  ingredientSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16A34A',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },


  allergenRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#FEF2F2' },
  allergenDot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: '#DC2626' },
  allergenRowCenter: { flex: 1 },
  allergenName:      { fontSize: 14, fontFamily: fonts.poppinsMedium, color: '#DC2626', fontWeight: '600' },
  allergenCross:     { fontSize: 11, color: '#D97706', fontWeight: '600', marginTop: 2 },

 
  ingredientWrap:     { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  ingredientPill:     { backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  ingredientPillText: { fontSize: 12, color: '#16A34A', fontFamily: fonts.poppinsMedium, fontWeight: '600' },
});