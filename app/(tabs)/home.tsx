import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '@/components/Header';
import { TAB_BAR_HEIGHT } from "@/constants/layout";

import {
  Shield,
  Leaf,
  User,
  Scan,
  Clock,
  ChevronRight,
  AlertCircle,
  History,
  TrendingUp,
} from 'lucide-react-native';

interface Feature {
  icon: any;
  title: string;
  subtitle: string;
  bg: string;
  iconColor: string;
}

interface Alert {
  text: string;
  time: string;
  severity: 'high' | 'medium' | 'low';
}

const SEVERITY_COLORS = {
  high:   { bg: '#FEF2F2', text: '#DC2626', dot: '#EF4444' },
  medium: { bg: '#FFFBEB', text: '#D97706', dot: '#F59E0B' },
  low:    { bg: '#F0FDF4', text: '#16A34A', dot: '#22C55E' },
};

const Home: React.FC = () => {
  const features: Feature[] = [
    { icon: Shield,  title: 'OCR',     subtitle: 'Scanning',         bg: '#F0FDF4', iconColor: '#16a34a' },
    { icon: Leaf,    title: 'Safe Detection',subtitle: 'Curated lists',    bg: '#EFF6FF', iconColor: '#3B82F6' },
    { icon: User,    title: 'Personalized',    subtitle: 'Allergy profiles', bg: '#FEF3C7', iconColor: '#D97706' },
    { icon: History, title: 'Scan History',    subtitle: 'Track everything', bg: '#FEF2F2', iconColor: '#EF4444' },
  ];

  const alerts: Alert[] = [
    {
      text: 'New gluten warning on local bakery products — check the updated list.',
      time: '2 min ago',
      severity: 'high',
    },
    {
      text: 'Dairy alert: Cross-contamination reported at Café X. Exercise caution.',
      time: '1 hour ago',
      severity: 'medium',
    },
    {
      text: 'Peanut advisory for Brand Y snack. Verify batch number before consuming.',
      time: '3 hours ago',
      severity: 'low',
    },
  ];

  return (
      <SafeAreaView style={[styles.container, { paddingBottom: TAB_BAR_HEIGHT }]} edges={['top']}>
    <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <Header />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Welcome Banner */}
        <View style={styles.welcomeBanner}>
          <View style={styles.welcomeLeft}>
        
            <Text style={styles.welcomeTitle}>Welcome back to AllerGuard</Text>
            <View style={styles.welcomeStatRow}>
             
            </View>
          </View>
          <View style={styles.welcomeShield}>
            <Shield size={38} color="#16a34a" strokeWidth={1.5} />
          </View>
        </View>

        {/* Scan CTA */}
        <View style={styles.ctaRow}>
          <TouchableOpacity style={styles.scanBtn} activeOpacity={0.85}>
            <View style={styles.scanBtnIcon}>
              <Scan color="#fff" size={18} strokeWidth={2.2} />
            </View>
            <Text style={styles.scanBtnText}>Scan a Product</Text>
            <ChevronRight color="rgba(255,255,255,0.7)" size={18} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.historyBtn} activeOpacity={0.8}>
            <Clock color="#16a34a" size={18} strokeWidth={2} />
            <Text style={styles.historyBtnText}>History</Text>
          </TouchableOpacity>
        </View>

        {/* Why AllerGuard */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Why AllerGuard?</Text>
          </View>
          <View style={styles.featureGrid}>
            {features.map((f, i) => (
              <TouchableOpacity key={i} style={styles.featureCard} activeOpacity={0.75}>
                <View style={[styles.featureIcon, { backgroundColor: f.bg }]}>
                  <f.icon color={f.iconColor} size={22} strokeWidth={2} />
                </View>
                <Text style={styles.featureTitle}>{f.title}</Text>
                <Text style={styles.featureSubtitle}>{f.subtitle}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Food Safety Spotlight */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Safety Spotlight</Text>
            <TouchableOpacity style={styles.seeAllBtn} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>View all</Text>
              <ChevronRight color="#16a34a" size={14} />
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 16 }}>
            {[
              {
                uri: 'https://food.unl.edu/sites/unl.edu.ianr.extension.food/files/styles/no_crop_960/public/media/image/person-reading-food-label.png?itok=dFlRw5zm',
                  title: 'Read Labels Carefully',
               text: 'Always check for hidden ingredients and "may contain" warnings on every package.',
              },
              {
                uri: 'https://media.istockphoto.com/id/1870151171/photo/woman-checking-a-food-label-at-the-grocery-store.jpg?s=612x612&w=0&k=20&c=X1cOICBIxfxZr2O4ONpEV4PG1QWPy4tmqXvjo-TYJTU=',
                title: 'Smart Grocery Shopping',
    text: 'Shop the perimeter for fresh foods and use apps to scan for potential allergens.',

              },
              {
                uri: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSbQ4gC4G9Y8Qo_2PF8w8d1Ug80rUoQWi0glg&s',
                  title: 'Detecting Symptoms',
    text: 'Watch for hives, swelling, or difficulty breathing immediately after eating.',

              },
              {
                uri: 'data:image/jpeg;base64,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',
           title: 'Major Allergens',
    text: 'Be extra cautious with milk, eggs, nuts, fish, shellfish, soy, wheat, and sesame.',
              },
            ].map((item, i) => (
              <TouchableOpacity key={i} style={styles.spotCard} activeOpacity={0.88}>
                <Image source={{ uri: item.uri }} style={styles.spotImage} />
                <View style={styles.spotOverlay}>
                  <Text style={styles.spotTitle}>{item.title}</Text>
                  <Text style={styles.spotText}>{item.text}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Important Alerts */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.alertsLeft}>
              <AlertCircle color="#EF4444" size={16} strokeWidth={2} />
              <Text style={styles.sectionTitle}>Important Alerts</Text>
              <View style={styles.alertBadge}>
                <Text style={styles.alertBadgeText}>{alerts.length}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.seeAllBtn} activeOpacity={0.7}>
              <Text style={styles.seeAllText}>View all</Text>
              <ChevronRight color="#16a34a" size={14} />
            </TouchableOpacity>
          </View>

          <View style={styles.alertsList}>
            {alerts.map((alert, i) => {
              const c = SEVERITY_COLORS[alert.severity];
              return (
                <TouchableOpacity
                  key={i}
                  style={[
                    styles.alertItem,
                    i === alerts.length - 1 && { borderBottomWidth: 0 },
                  ]}
                  activeOpacity={0.75}
                >
                  <View style={[styles.alertDot, { backgroundColor: c.dot }]} />
                  <View style={styles.alertBody}>
                    <Text style={styles.alertText}>{alert.text}</Text>
                    <View style={styles.alertFooter}>
                      <Clock size={11} color="#9CA3AF" />
                      <Text style={styles.alertTime}>{alert.time}</Text>
                      <View style={[styles.severityPill, { backgroundColor: c.bg }]}>
                        <Text style={[styles.severityText, { color: c.text }]}>{alert.severity}</Text>
                      </View>
                    </View>
                  </View>
                  <ChevronRight size={16} color="#D1D5DB" />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Bottom CTA */}
        <View style={styles.bottomCard}>
          <View style={styles.bottomIconWrap}>
            <Shield color="#16a34a" size={26} strokeWidth={1.8} />
          </View>
          <Text style={styles.bottomTitle}>Stay vigilant, eat safely</Text>
          <Text style={styles.bottomText}>
            Every scan brings peace of mind. Your health is our priority.
          </Text>
          <TouchableOpacity style={styles.bottomBtn} activeOpacity={0.8}>
            <Text style={styles.bottomBtnText}>Scan Now</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  /* Welcome Banner */
  welcomeBanner: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginHorizontal: 19, marginTop: 6, marginBottom: 10,
    backgroundColor: '#F0FDF4', borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  welcomeLeft: { flex: 1 },
  welcomeGreeting: { fontSize: 10, color: '#16a34a', fontWeight: '600', marginBottom: 2 },
  welcomeTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 4 },
  welcomeStatRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  welcomeStat: { fontSize: 12, color: '#16a34a', fontWeight: '600' },
  welcomeShield: {
    width: 68, height: 68, borderRadius: 34, backgroundColor: '#DCFCE7',
    justifyContent: 'center', alignItems: 'center', marginLeft: 12,
  },

  /* Scan CTA */
  ctaRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 4 },
  scanBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#16a34a', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12,
  },
  scanBtnIcon: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  scanBtnText: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '700', marginLeft: 10 },
  historyBtn: {
    flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F0FDF4', paddingHorizontal: 16, borderRadius: 12,
    borderWidth: 1, borderColor: '#BBF7D0', gap: 4,
  },
  historyBtnText: { color: '#16a34a', fontSize: 11, fontWeight: '600' },

  /* Section */
  section: { paddingHorizontal: 16, paddingTop: 24 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 14,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontSize: 13, color: '#16a34a', fontWeight: '600' },

  /* Features */
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  featureCard: {
    width: '47%', backgroundColor: '#fff', borderRadius: 14, padding: 18,
    alignItems: 'center', borderWidth: 1, borderColor: '#F3F4F6',
  },
  featureIcon: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  featureTitle: { fontSize: 13, fontWeight: '700', color: '#111827', textAlign: 'center' },
  featureSubtitle: { fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 2 },

  /* Spotlight */
  spotCard: { width: 230, height: 160, borderRadius: 14, overflow: 'hidden', marginRight: 12 },
  spotImage: { width: '100%', height: '100%' },
  spotOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 12, backgroundColor: 'rgba(0,0,0,0.5)',
  },
  spotTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginBottom: 2 },
  spotText: { fontSize: 11, color: 'rgba(255,255,255,0.85)', lineHeight: 15 },

  /* Alerts */
  alertsLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  alertBadge: {
    backgroundColor: '#FEF2F2', paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: 10, borderWidth: 1, borderColor: '#FECACA',
  },
  alertBadgeText: { fontSize: 11, fontWeight: '700', color: '#EF4444' },
  alertsList: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#F3F4F6', overflow: 'hidden' },
  alertItem: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderBottomWidth: 1, borderBottomColor: '#F9FAFB', gap: 12,
  },
  alertDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  alertBody: { flex: 1 },
  alertText: { fontSize: 13, color: '#374151', lineHeight: 18, marginBottom: 5 },
  alertFooter: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  alertTime: { fontSize: 11, color: '#9CA3AF', fontWeight: '500', flex: 1 },
  severityPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  severityText: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },

  /* Bottom CTA */
  bottomCard: {
    marginBottom: 86, marginTop: 24, padding: 24,
    backgroundColor: '#F0FDF4', borderRadius: 18,
    alignItems: 'center', borderWidth: 1, borderColor: '#BBF7D0',
  },
  bottomIconWrap: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: '#DCFCE7',
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  bottomTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 6 },
  bottomText: { fontSize: 13, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  bottomBtn: {
    backgroundColor: '#16a34a', paddingHorizontal: 28, paddingVertical: 12,
    borderRadius: 24,
  },
  bottomBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});

export default Home;