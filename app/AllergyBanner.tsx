import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  ImageBackground,
  StyleSheet,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

interface AllergyBannerProps {
  imageSource?: any;
  opacity?: number;
}

const AllergyBanner: React.FC<AllergyBannerProps> = ({
  imageSource,
  opacity = 0.4,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.06,
          duration: 5000,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 5000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={styles.wrapper}>
      <Animated.View
        style={{
          transform: [{ scale: scaleAnim }],
        }}
      >
        <ImageBackground
          source={
            imageSource ||
            require("../app/images/allergenHeaderImage.jpeg")
          }
          style={styles.image}
          imageStyle={styles.imageStyle}
        >
          {/* Gradient overlay (premium look) */}
          <LinearGradient
            colors={[
              `rgba(0,0,0,${opacity + 0.2})`,
              `rgba(0,0,0,${opacity - 0.1})`,
            ]}
            style={styles.overlay}
          >
           
          </LinearGradient>
        </ImageBackground>
      </Animated.View>
    </View>
  );
};

export default AllergyBanner;

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 0,
    marginTop: 10,
    marginBottom: 20,
    borderRadius: 22,
    overflow: "hidden",

    // Shadow (premium card feel)
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },

  image: {
    width: "100%",
    height: 190,
    justifyContent: "flex-end",
  },

  imageStyle: {
    borderRadius: 22,
  },

  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 18,
    borderRadius: 22,
  },

  textContainer: {
    gap: 4,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },

  subtitle: {
    fontSize: 13,
    color: "#E5E7EB",
    opacity: 0.9,
  },
});