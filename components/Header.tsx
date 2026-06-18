// // import React, { useCallback } from 'react';
// // import {
// //   View,
// //   Image,
// //   TouchableOpacity,
// //   StyleSheet,
// //   Text,
// //   Platform,
// //   StatusBar,
// //   ViewStyle,
// //   ImageStyle,
// //   TextStyle,
// // } from 'react-native';
// // import { Settings, User, RotateCcw } from 'lucide-react-native';
// // import { router, usePathname } from 'expo-router';

// // const Header: React.FC = () => {
// //   const pathname = usePathname();

// //   const handleRefresh = useCallback(() => {
// //     router.replace(pathname as any);
// //   }, [pathname]);

// //   return (
// //     <View style={styles.header}>
// //       {/* Left - Logo + Title */}
// //       <View style={styles.leftContainer}>
// //         <Image
// //           source={require('../assets/images/HalfLogo.png')}
// //           style={styles.logo}
// //           resizeMode="contain"
// //         />
// //         <Text style={styles.title}>AllerGuard</Text>
// //       </View>

// //       {/* Right - Refresh, Settings & Profile */}
// //       <View style={styles.rightContainer}>
// //         <TouchableOpacity
// //           style={styles.iconButton}
// //           onPress={handleRefresh}
// //           activeOpacity={0.6}
// //         >
// //           <RotateCcw color="#374151" size={20} />
// //         </TouchableOpacity>

// //         <TouchableOpacity
// //           style={styles.iconButton}
// //           onPress={() => router.push('/profilePreference')}
// //           activeOpacity={0.7}
// //         >
// //           <Settings color="#374151" size={22} />
// //         </TouchableOpacity>

// //         <TouchableOpacity
// //           style={styles.iconButton}
// //           onPress={() => router.push('/profileSetting')}
// //           activeOpacity={0.7}
// //         >
// //           <User color="#374151" size={22} />
// //         </TouchableOpacity>
// //       </View>
// //     </View>
// //   );
// // };

// // interface Styles {
// //   header: ViewStyle;
// //   leftContainer: ViewStyle;
// //   logo: ImageStyle;
// //   title: TextStyle;
// //   rightContainer: ViewStyle;
// //   iconButton: ViewStyle;
// // }

// // const styles = StyleSheet.create<Styles>({
// //   header: {
// //     flexDirection: 'row',
// //     justifyContent: 'space-between',
// //     alignItems: 'center',
// //     paddingHorizontal: 16,
// //     paddingVertical: 10,
// //     backgroundColor: '#ffffff',
// //     borderBottomWidth: 1,
// //     borderBottomColor: '#e5e7eb',
// //     // NO marginTop here — let SafeAreaView or the screen handle safe area
// //   },

// //   leftContainer: {
// //     flexDirection: 'row',
// //     alignItems: 'center',
// //   },

// //   logo: {
// //     width: 52,
// //     height: 36,
// //   },

// //   title: {
// //     fontSize: 20,
// //     fontWeight: '700',
// //     color: '#16a34a',
// //     letterSpacing: 0.3,
// //   },

// //   rightContainer: {
// //     flexDirection: 'row',
// //     alignItems: 'center',
// //     gap: 2,
// //   },

// //   iconButton: {
// //     padding: 8,
// //     borderRadius: 8,
// //   },
// // });

// // export default Header;
// import React, { useCallback, useRef } from 'react';
// import {
//   View,
//   Image,
//   TouchableOpacity,
//   StyleSheet,
//   Text,
//   Animated,
//   ViewStyle,
//   ImageStyle,
//   TextStyle,
// } from 'react-native';
// import { Settings, Bell, RefreshCw, UserCircle2 } from 'lucide-react-native';
// import { router, usePathname } from 'expo-router';

// const Header: React.FC = () => {
//   const pathname = usePathname();
//   const spinValue = useRef(new Animated.Value(0)).current;

//   const handleRefresh = useCallback(() => {
//     Animated.sequence([
//       Animated.timing(spinValue, {
//         toValue: 1,
//         duration: 500,
//         useNativeDriver: true,
//       }),
//       Animated.timing(spinValue, {
//         toValue: 0,
//         duration: 0,
//         useNativeDriver: true,
//       }),
//     ]).start();
//     // Short delay so animation starts before re-render
//     setTimeout(() => {
//       router.replace(pathname as any);
//     }, 80);
//   }, [pathname, spinValue]);

//   const spin = spinValue.interpolate({
//     inputRange: [0, 1],
//     outputRange: ['0deg', '360deg'],
//   });

//   return (
//     <View style={styles.header}>
//       {/* Left — Logo + Brand */}
//       <View style={styles.leftContainer}>
//         <View style={styles.logoWrap}>
//           <Image
//             source={require('../assets/images/HalfLogo.png')}
//             style={styles.logo}
//             resizeMode="contain"
//           />
//         </View>
//         <View>
//           <Text style={styles.title}>AllerGuard</Text>
//           <Text style={styles.tagline}>Your safety companion</Text>
//         </View>
//       </View>

//       {/* Right — Actions */}
//       <View style={styles.rightContainer}>
//         <TouchableOpacity
//           style={styles.iconButton}
//           onPress={handleRefresh}
//           activeOpacity={0.6}
//           accessibilityLabel="Refresh"
//         >
//           <Animated.View style={{ transform: [{ rotate: spin }] }}>
//             <RefreshCw color="#6B7280" size={18} strokeWidth={2} />
//           </Animated.View>
//         </TouchableOpacity>

//         <TouchableOpacity
//           style={styles.iconButton}
//           onPress={() => router.push('/notifications')}
//           activeOpacity={0.7}
//           accessibilityLabel="Notifications"
//         >
//           <Bell color="#6B7280" size={20} strokeWidth={2} />
//           {/* Notification dot */}
//           <View style={styles.notifDot} />
//         </TouchableOpacity>

//         <TouchableOpacity
//           style={styles.iconButton}
//           onPress={() => router.push('/profilePreference')}
//           activeOpacity={0.7}
//           accessibilityLabel="Settings"
//         >
//           <Settings color="#6B7280" size={20} strokeWidth={2} />
//         </TouchableOpacity>

//         <TouchableOpacity
//           style={styles.avatarButton}
//           onPress={() => router.push('/profileSetting')}
//           activeOpacity={0.7}
//           accessibilityLabel="Profile"
//         >
//           <UserCircle2 color="#16a34a" size={28} strokeWidth={1.8} />
//         </TouchableOpacity>
//       </View>
//     </View>
//   );
// };

// interface Styles {
//   header: ViewStyle;
//   leftContainer: ViewStyle;
//   logoWrap: ViewStyle;
//   logo: ImageStyle;
//   title: TextStyle;
//   tagline: TextStyle;
//   rightContainer: ViewStyle;
//   iconButton: ViewStyle;
//   notifDot: ViewStyle;
//   avatarButton: ViewStyle;
// }

// const styles = StyleSheet.create<Styles>({
//   header: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     paddingHorizontal: 16,
//     paddingVertical: 10,
//     backgroundColor: '#ffffff',
//     borderBottomWidth: 1,
//     borderBottomColor: '#F3F4F6',
//   },
//   leftContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 10,
//   },
//   logoWrap: {
//     width: 40,
//     height: 40,
//     borderRadius: 10,
//     backgroundColor: '#F0FDF4',
//     justifyContent: 'center',
//     alignItems: 'center',
//     borderWidth: 1,
//     borderColor: '#BBF7D0',
//   },
//   logo: {
//     width: 26,
//     height: 26,
//   },
//   title: {
//     fontSize: 17,
//     fontWeight: '700',
//     color: '#111827',
//     letterSpacing: 0.2,
//     lineHeight: 20,
//   },
//   tagline: {
//     fontSize: 11,
//     color: '#9CA3AF',
//     fontWeight: '500',
//     lineHeight: 14,
//   },
//   rightContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 2,
//   },
//   iconButton: {
//     padding: 8,
//     borderRadius: 8,
//     position: 'relative',
//   },
//   notifDot: {
//     position: 'absolute',
//     top: 7,
//     right: 7,
//     width: 7,
//     height: 7,
//     borderRadius: 3.5,
//     backgroundColor: '#EF4444',
//     borderWidth: 1.5,
//     borderColor: '#ffffff',
//   },
//   avatarButton: {
//     padding: 4,
//     marginLeft: 2,
//   },
// });

// export default Header;

import React from 'react';
import {
  View,
  Image,
  StyleSheet,
  Text,
} from 'react-native';

const Header: React.FC = () => {
  return (
    <View style={styles.header}>
      <View style={styles.leftContainer}>
        
        {/* Logo */}
        <View style={styles.logoWrap}>
          <Image
            source={require('../assets/images/HalfLogo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Text */}
        <View style={styles.textContainer}>
          <Text style={styles.title}>AllerGuard</Text>
          <Text style={styles.tagline}>Scan Away Risk</Text>
        </View>

      </View>
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 18,
    paddingVertical: 12,

  },

  leftContainer: {
    flexDirection: "row",
    alignItems: "center",
  },

  logoWrap: {
    width: 45,
    height: 45,
    borderRadius: 12,

    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",

    marginRight: 10,

    // ❌ removed border
    // ❌ removed heavy shadow

    // ✅ very subtle elevation only
    elevation: 2,
  },

  logo: {
    width: 26,
    height: 26,

  },

  textContainer: {
    justifyContent: "center",
  },

  title: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
    letterSpacing: 0.2,
  },

  tagline: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
    fontWeight: "500",
  },
});