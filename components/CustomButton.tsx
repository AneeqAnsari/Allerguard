import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Animated,
  Easing,
} from "react-native";
import { CustomButtonProps } from "../types";
import { fonts } from "@/constants/colors";

interface ExtendedButtonProps extends CustomButtonProps {
  variant?: "green" | "red" | "toggle";
  isActive?: boolean;
}

const CustomButton = ({
  onPress,
  title = "Click Me",
  textStyle,
  isLoading = false,
  style,
  variant = "green",
  isActive = false,
}: ExtendedButtonProps) => {
  // --- Animation setup for toggle switch ---
  const animation = useRef(new Animated.Value(isActive ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animation, {
      toValue: isActive ? 1 : 0,
      duration: 250,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [isActive]);

  const translateX = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 24], 
  });

  const getButtonStyle = () => {
    switch (variant) {
      case "red":
        return styles.redButton;
      case "toggle":
        return [
          styles.toggleBase,
          { backgroundColor: isActive ? "#047857" : "#C5C6CA" },
        ];
      default:
        return styles.greenButton;
    }
  };

  const getTextStyle = () => {
    if (variant === "toggle") return { color: "white" };
    return styles.text;
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.btn, style]}
      disabled={isLoading}
      activeOpacity={0.85}
    >
      {isLoading ? (
        <ActivityIndicator color="#fff" />
      ) : variant === "toggle" ? (
        <View style={getButtonStyle()}>
          <Animated.View
            style={[
              styles.toggleCircle,
              {
                transform: [{ translateX }],
              },
            ]}
          />
        </View>
      ) : (
        <View style={[styles.centerRow, getButtonStyle()]}>
          <Text
            numberOfLines={1}
            allowFontScaling={false}
            style={[getTextStyle(), textStyle]}
          >
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    minWidth: "45%",
    marginVertical: 6,
  },
  centerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  greenButton: {
    backgroundColor: "#047857",
  },
  redButton: {
    backgroundColor: "#D64541",
  },
  text: {
    color: "white",
    fontSize: 18,
    fontFamily: fonts.poppinsSemiBold,
    textAlign: "center",
    includeFontPadding: false,
  },
  toggleBase: {
    width: 54,
    height: 30,
    borderRadius: 20,
    padding: 3,
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
});

export default CustomButton;
