

import { Tabs } from "expo-router";
import { View, Text, StyleSheet } from "react-native";
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/constants/colors";
import { TAB_H, BOTTOM_GAP, H_MARGIN, ICON_SIZE, LABEL_SIZE } from "@/constants/layout";

const TabIcon = ({
  focused, icon, activeIcon, label,
}: {
  focused: boolean; icon: string; activeIcon: string; label: string;
}) => (
  <View style={styles.tabItem}>
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Ionicons
        name={(focused ? activeIcon : icon) as any}
        size={ICON_SIZE}
        color={focused ? "#fff" : colors.text}
      />
    </View>
    <Text
      style={[styles.label, { color: focused ? colors.primary : "#9CA3AF" }, focused && styles.labelActive]}
      numberOfLines={1}
    >
      {label}
    </Text>
  </View>
);

export default function DoctorTabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="home-outline" activeIcon="home" label="Home" />
          ),
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="calendar-clear-outline" activeIcon="calendar-clear" label="Schedule" />
          ),
        }}
      />
      <Tabs.Screen
        name="DrProfile"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="person-circle-outline" activeIcon="person-circle" label="Profile" />
          ),
        }}
      />
      <Tabs.Screen name="EditPersonalInfo" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position:        "absolute",
    bottom:          BOTTOM_GAP,
    left:            H_MARGIN,
    right:           H_MARGIN,
    height:          TAB_H,
    backgroundColor: "#FFFFFF",
    borderRadius:    24,
    borderTopWidth:  0,
    shadowColor:     "#efecec",
    shadowOffset:    { width: 0, height: 6 },
    shadowOpacity:   0.10,
    shadowRadius:    16,
    elevation:       12,
    paddingBottom:   0,
    paddingTop:      10,
  },
  tabItem: {
    alignItems:     "center",
    justifyContent: "center",
    gap:            3,
    paddingTop:     10,
    paddingBottom:  10,
  },
  iconWrap: {
    width:          36,
    height:         30,
    borderRadius:   12,
    alignItems:     "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: colors.primary,
    shadowColor:     colors.primary,
    shadowOffset:    { width: 0, height: 3 },
    shadowOpacity:   0.35,
    shadowRadius:    6,
    elevation:       4,
  },
  label:       { fontSize: LABEL_SIZE, fontWeight: "500" },
  labelActive: { fontWeight: "700" },
});