import { Tabs } from "expo-router";
import { View, StyleSheet } from "react-native";
import React from "react";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/constants/colors";
import { TAB_H, BOTTOM_GAP, H_MARGIN, ICON_SIZE } from "@/constants/layout";

type TabItem = {
  name: string;
  icon: string;
  activeIcon: string;
};

const USER_TABS: TabItem[] = [
  { name: "home",              icon: "home-outline",                activeIcon: "home"                },
  { name: "allergens",         icon: "alert-circle-outline",        activeIcon: "alert-circle"        },
  { name: "consultations",     icon: "chatbubble-ellipses-outline", activeIcon: "chatbubble-ellipses" },
  { name: "scan",              icon: "scan-outline",                activeIcon: "qr-code"             },
  { name: "SymptomPrediction", icon: "medkit-outline",              activeIcon: "medkit"              },
  { name: "profileSetting",    icon: "person-circle-outline",       activeIcon: "person-circle"       },
];

const TabIcon = ({
  focused, icon, activeIcon,
}: {
  focused: boolean; icon: string; activeIcon: string;
}) => (
  <View style={styles.tabItem}>
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Ionicons
        name={(focused ? activeIcon : icon) as any}
        size={ICON_SIZE}
        color={focused ? "#fff" : colors.text}
      />
    </View>
  </View>
);

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
      }}
    >
      {USER_TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon focused={focused} icon={tab.icon} activeIcon={tab.activeIcon} />
            ),
          }}
        />
      ))}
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
    // ✅ removed marginBottom — bottom already handles placement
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
    alignItems:    "center",
    justifyContent: "center",
    paddingTop:    25,
    paddingBottom: 20,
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
});