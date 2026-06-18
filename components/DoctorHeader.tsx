import React, { useCallback, useRef } from 'react';
import {
  View,
  Image,
  TouchableOpacity,
  StyleSheet,
  Text,
  Animated,
  ViewStyle,
  ImageStyle,
  TextStyle,
} from 'react-native';
import { RefreshCw } from 'lucide-react-native';
import { router, usePathname } from 'expo-router';

const DoctorHeader: React.FC = () => {
  const pathname = usePathname();
  const spinValue = useRef(new Animated.Value(0)).current;

  const handleRefresh = useCallback(() => {
    Animated.sequence([
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(spinValue, {
        toValue: 0,
        duration: 0,
        useNativeDriver: true,
      }),
    ]).start();
    setTimeout(() => {
      router.replace(pathname as any);
    }, 80);
  }, [pathname, spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.header}>
      {/* Logo + Brand */}
      <View style={styles.leftContainer}>
        <Image
          source={require('../assets/images/HalfLogo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.title}>AllerGuard</Text>
      </View>

      {/* Refresh */}
      <TouchableOpacity
        style={styles.refreshBtn}
        onPress={handleRefresh}
        activeOpacity={0.6}
        accessibilityLabel="Refresh"
      >
        <Animated.View style={{ transform: [{ rotate: spin }] }}>
          <RefreshCw color="#6B7280" size={18} strokeWidth={2} />
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 28,
    height: 28,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 0.2,
  },
  refreshBtn: {
    padding: 8,
    borderRadius: 8,
  },
});

export default DoctorHeader;