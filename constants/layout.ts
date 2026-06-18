import { Dimensions, Platform } from "react-native";

const SCREEN_W = Dimensions.get("window").width;

export const TAB_H       = SCREEN_W < 380 ? 62 : 38;
export const BOTTOM_GAP  = Platform.OS === "ios" ? 24 : 38;
export const H_MARGIN    = SCREEN_W < 380 ? 12 : 20;
export const ICON_SIZE   = SCREEN_W < 380 ? 22 : 24;
export const LABEL_SIZE  = SCREEN_W < 380 ? 9  : 10;

// ✅ This is what you import in every screen
export const TAB_BAR_HEIGHT = TAB_H + BOTTOM_GAP ;