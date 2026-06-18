import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../supabase';
import { colors, fonts } from '@/constants/colors';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '@/components/Header';
import { TAB_BAR_HEIGHT } from '@/constants/layout';


const { width } = Dimensions.get('window');

interface DoctorStats {
  total_consultations: number;
  completed_consultations: number;
  cancelled_consultations: number;
  total_patients: number;
  average_rating: number;
  total_revenue: number;
}

interface UpcomingConsultation {
  consultation_id: string;
  patient_name: string;
  scheduled_date: string;
  consultation_type: string;
  symptoms: string;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DoctorHome = () => {
  const [stats, setStats] = useState<DoctorStats | null>(null);
  const [upcomingConsultations, setUpcomingConsultations] = useState<UpcomingConsultation[]>([]);
  const [todayConsultations, setTodayConsultations] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const now = new Date();
  const todayLabel = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;

  useEffect(() => {
    fetchDoctorData();
  }, []);

  const fetchDoctorData = async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.email) return;

      const { data: doctor } = await supabase
        .from('doctors')
        .select('id')
        .eq('email', session.user.email)
        .single();

      if (!doctor) return;

      const { data: statsData } = await supabase
        .from('doctor_stats')
        .select('*')
        .eq('doctor_id', doctor.id)
        .single();

      if (statsData) setStats(statsData);

      const { data: consultations } = await supabase
        .from('consultations')
        .select(`
          consultation_id,
          scheduled_date,
          consultation_type,
          symptoms,
          users!consultations_patient_id_fkey (full_name)
        `)
        .eq('doctor_id', doctor.id)
        .eq('status', 'confirmed')
        .gte('scheduled_date', new Date().toISOString())
        .order('scheduled_date', { ascending: true })
        .limit(5);

      if (consultations) {
        const formatted = consultations.map((c: any) => ({
          consultation_id: c.consultation_id,
          patient_name: c.users?.full_name || 'Unknown Patient',
          scheduled_date: c.scheduled_date,
          consultation_type: c.consultation_type,
          symptoms: c.symptoms || 'Not specified',
        }));
        setUpcomingConsultations(formatted);
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { count } = await supabase
        .from('consultations')
        .select('*', { count: 'exact', head: true })
        .eq('doctor_id', doctor.id)
        .gte('scheduled_date', today.toISOString())
        .lt('scheduled_date', tomorrow.toISOString());

      setTodayConsultations(count || 0);
    } catch (error) {
      console.error('Error fetching doctor data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchDoctorData();
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTypeIcon = (type: string) => {
    if (type === 'video') return 'videocam-outline';
    if (type === 'chat') return 'chatbubbles-outline';
    return 'location-outline';
  };

  const getTypeBadgeStyle = (type: string) => {
    if (type === 'video') return { bg: '#EFF6FF', text: '#3B82F6' };
    if (type === 'chat') return { bg: '#F0FDF4', text: '#16A34A' };
    return { bg: '#FEF3C7', text: '#D97706' };
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <Header />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your dashboard…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { paddingBottom: TAB_BAR_HEIGHT }]} edges={['top']}>
    <StatusBar barStyle="dark-content" backgroundColor="#ffff" />
      <Header />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View style={styles.greetingRow}>
          <View>
            <Text style={styles.greetingDate}>{todayLabel}</Text>
            <Text style={styles.greetingTitle}>Good morning, Doctor 👋</Text>
          </View>
          <View style={styles.greetingBadge}>
            <Ionicons name="pulse" size={14} color={colors.primary} />
            <Text style={styles.greetingBadgeText}>Active</Text>
          </View>
        </View>

        {/* Hero — Today's Overview */}
        <LinearGradient
          colors={['#0F62FE', '#0EA5E9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroLeft}>
            <Text style={styles.heroLabel}>Today's appointments</Text>
            <Text style={styles.heroNumber}>{todayConsultations}</Text>
            <TouchableOpacity style={styles.heroBtn} activeOpacity={0.8}>
              <Text style={styles.heroBtnText}>View Schedule</Text>
              <Ionicons name="arrow-forward" size={13} color="#0F62FE" />
            </TouchableOpacity>
          </View>
          <View style={styles.heroIcon}>
            <Ionicons name="calendar" size={52} color="rgba(255,255,255,0.18)" />
          </View>
        </LinearGradient>

        {/* Stats Grid */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Overview</Text>
          <View style={styles.statsGrid}>
            {[
              {
                bg: '#EFF6FF', iconBg: '#DBEAFE', icon: 'people', color: '#3B82F6',
                value: stats?.total_patients || 0, label: 'Total Patients',
              },
              {
                bg: '#F0FDF4', iconBg: '#D1FAE5', icon: 'checkmark-circle', color: '#10B981',
                value: stats?.completed_consultations || 0, label: 'Completed',
              },
              {
                bg: '#FFFBEB', iconBg: '#FEF3C7', icon: 'star', color: '#F59E0B',
                value: stats?.average_rating?.toFixed(1) || '0.0', label: 'Avg. Rating',
              },
              {
                bg: '#EEF2FF', iconBg: '#E0E7FF', icon: 'cash', color: '#6366F1',
                value: `${stats?.total_revenue || 0}`, label: 'Revenue (PKR)',
              },
            ].map((item, index) => (
              <View key={index} style={[styles.statCard, { backgroundColor: item.bg }]}>
                <View style={[styles.statIcon, { backgroundColor: item.iconBg }]}>
                  <Ionicons name={item.icon as any} size={20} color={item.color} />
                </View>
                <Text style={styles.statValue} numberOfLines={1}>{item.value}</Text>
                <Text style={styles.statLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Upcoming Consultations */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Upcoming Consultations</Text>
            <TouchableOpacity style={styles.seeAllBtn}>
              <Text style={styles.seeAllText}>See all</Text>
              <Ionicons name="chevron-forward" size={13} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {upcomingConsultations.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="calendar-outline" size={32} color="#D1D5DB" />
              </View>
              <Text style={styles.emptyTitle}>No upcoming appointments</Text>
              <Text style={styles.emptySubtitle}>Your schedule is clear for now</Text>
            </View>
          ) : (
            upcomingConsultations.map((c) => {
              const badge = getTypeBadgeStyle(c.consultation_type);
              return (
                <TouchableOpacity
                  key={c.consultation_id}
                  style={styles.consultCard}
                  activeOpacity={0.75}
                >
                  <View style={styles.consultAvatar}>
                    <Text style={styles.consultAvatarText}>
                      {c.patient_name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.consultBody}>
                    <Text style={styles.consultName}>{c.patient_name}</Text>
                    <View style={styles.consultMeta}>
                      <Ionicons name="time-outline" size={12} color="#9CA3AF" />
                      <Text style={styles.consultMetaText}>{formatDate(c.scheduled_date)}</Text>
                    </View>
                  </View>
                  <View style={[styles.typeBadge, { backgroundColor: badge.bg }]}>
                    <Ionicons name={getTypeIcon(c.consultation_type) as any} size={12} color={badge.text} />
                    <Text style={[styles.typeBadgeText, { color: badge.text }]}>
                      {c.consultation_type}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            {[
              { bg: '#EFF6FF', icon: 'calendar-outline', color: '#3B82F6', label: 'Schedule' },
              { bg: '#F0FDF4', icon: 'document-text-outline', color: '#16A34A', label: 'Prescriptions' },
              { bg: '#FEF2F2', icon: 'stats-chart-outline', color: '#EF4444', label: 'Analytics' },
              { bg: '#EEF2FF', icon: 'settings-outline', color: '#6366F1', label: 'Settings' },
            ].map((action, index) => (
              <TouchableOpacity key={index} style={styles.actionCard} activeOpacity={0.75}>
                <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
                  <Ionicons name={action.icon as any} size={24} color={action.color} />
                </View>
                <Text style={styles.actionLabel}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const CARD_W = (width - 44) / 2;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1 , backgroundColor: '#fff'  },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#6B7280', fontFamily: fonts.poppinsMedium },

  /* Greeting */
  greetingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  greetingDate: { fontSize: 12, color: '#9CA3AF', fontFamily: fonts.poppinsMedium, marginBottom: 2 },
  greetingTitle: { fontSize: 20, fontFamily: fonts.poppinsBold, color: '#111827' },
  greetingBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#F0FDF4', paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 20, borderWidth: 1, borderColor: '#BBF7D0',
  },
  greetingBadgeText: { fontSize: 12, color: '#16A34A', fontFamily: fonts.poppinsSemiBold },

  /* Hero */
  heroCard: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 22, borderRadius: 20, marginBottom: 5, overflow: 'hidden',
  },
  heroLeft: { flex: 1 },
  heroLabel: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontFamily: fonts.poppinsMedium, marginBottom: 4 },
  heroNumber: { fontSize: 48, fontFamily: fonts.poppinsBold, color: '#fff', lineHeight: 56, marginBottom: 14 },
  heroBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, alignSelf: 'flex-start',
  },
  heroBtnText: { fontSize: 12, fontFamily: fonts.poppinsSemiBold, color: '#0F62FE' },
  heroIcon: { opacity: 0.9 },

  /* Section */
  sectionBlock: { marginBottom: 94 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontFamily: fonts.poppinsBold, color: '#111827' },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  seeAllText: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: colors.primary },

  /* Stats */
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: {
    width: CARD_W, borderRadius: 16, padding: 16, alignItems: 'center',
  },
  statIcon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statValue: { fontSize: 20, fontFamily: fonts.poppinsBold, color: '#111827', marginBottom: 2 },
  statLabel: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: '#6B7280', textAlign: 'center' },

  /* Consult cards */
  consultCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#F3F4F6',
  },
  consultAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  consultAvatarText: { fontSize: 18, fontFamily: fonts.poppinsBold, color: '#fff' },
  consultBody: { flex: 1 },
  consultName: { fontSize: 15, fontFamily: fonts.poppinsSemiBold, color: '#111827', marginBottom: 4 },
  consultMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  consultMetaText: { fontSize: 12, fontFamily: fonts.poppinsMedium, color: '#9CA3AF' },
  typeBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  typeBadgeText: { fontSize: 11, fontFamily: fonts.poppinsSemiBold, textTransform: 'capitalize' },

  /* Empty */
  emptyState: {
    alignItems: 'center', paddingVertical: 6,
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#F3F4F6',
  },
  emptyIconWrap: {
    width: 64, height: 54, borderRadius: 32, backgroundColor: '#F9FAFB',
    justifyContent: 'center', alignItems: 'center', marginBottom: 0,
  },
  emptyTitle: { fontSize: 15, fontFamily: fonts.poppinsSemiBold, color: '#374151', marginBottom: 4 },
  emptySubtitle: { fontSize: 13, fontFamily: fonts.poppinsMedium, color: '#9CA3AF' },

  /* Quick Actions */
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionCard: {
    width: CARD_W, backgroundColor: '#fff', borderRadius: 16,
    padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#F3F4F6',
  },
  actionIcon: { width: 52, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  actionLabel: { fontSize: 13, fontFamily: fonts.poppinsSemiBold, color: '#374151', textAlign: 'center' },
});

export default DoctorHome;