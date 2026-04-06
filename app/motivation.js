import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import {
  Quicksand_600SemiBold,
  Quicksand_700Bold,
  useFonts,
} from "@expo-google-fonts/quicksand";
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
} from "@expo-google-fonts/nunito";

import { useLanguage } from "../context/LanguageContext";

export default function Motivation() {
  const { t, language } = useLanguage();
  const isRu = language === "ru";
  const qBold = isRu ? "Nunito_700Bold" : "Quicksand_700Bold";
  const qSemi = isRu ? "Nunito_600SemiBold" : "Quicksand_600SemiBold";
  const scale = useSharedValue(1);

  const [fontsLoaded] = useFonts({
    Quicksand_600SemiBold,
    Quicksand_700Bold,
    Nunito_600SemiBold,
    Nunito_700Bold,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      scale.value = withRepeat(withTiming(1.05, { duration: 900 }), -1, true);
    }, 2400);

    return () => clearTimeout(timer);
  }, [scale]);

  const animatedButton = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  if (!fontsLoaded) return null;

  const textStyle = [styles.text, { fontFamily: qSemi, fontSize: isRu ? 17 : 20 }];

  return (
    <LinearGradient
      colors={["#f5d6ff", "#ffdede", "#f6e7c7"]}
      style={styles.container}
    >
      {/* Skip button */}
      <TouchableOpacity
        style={styles.skipBtn}
        onPress={() => router.replace("/auth")}
        activeOpacity={0.7}
      >
        <Text style={[styles.skipTxt, { fontFamily: qSemi }]}>{t("motivation_skip")}</Text>
      </TouchableOpacity>

      <Text style={[styles.title, { fontFamily: qBold, fontSize: isRu ? 30 : 36 }]}>
        {t("motivation_title")}
      </Text>

      {/* Bubble 1 */}
      <Animated.View entering={FadeInUp.delay(300).duration(600)}>
        <View style={styles.bubblePurple}>
          <Text style={textStyle}>{t("motivation_bubble1")}</Text>
          <View style={styles.tailPurple} />
        </View>
      </Animated.View>

      {/* Bubble 2 */}
      <Animated.View entering={FadeInUp.delay(900).duration(600)}>
        <View style={styles.bubbleOrange}>
          <Text style={textStyle}>{t("motivation_bubble2")}</Text>
          <View style={styles.tailOrange} />
        </View>
      </Animated.View>

      {/* Bubble 3 */}
      <Animated.View entering={FadeInUp.delay(1500).duration(600)}>
        <View style={styles.bubbleBlue}>
          <Text style={textStyle}>{t("motivation_bubble3")}</Text>
          <View style={styles.tailBlue} />
        </View>
      </Animated.View>

      <Animated.Text
        entering={FadeInUp.delay(2000).duration(600)}
        style={[styles.tap, { fontFamily: qSemi }]}
      >
        {t("motivation_tap")}
      </Animated.Text>

      {/* BUTTON */}
      <Animated.View entering={FadeInUp.delay(2400).duration(600)}>
        <Animated.View style={animatedButton}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.replace("/auth")}
          >
            <LinearGradient
              colors={["#ff9aa2", "#ff6f91"]}
              style={styles.button}
            >
              <Text style={[styles.buttonText, { fontFamily: qBold }]}>{t("motivation_btn")}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 30,
  },

  skipBtn: {
    position: "absolute",
    top: 52,
    right: 24,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  skipTxt: {
    fontSize: 13,
    color: "#9333EA",
    fontWeight: "600",
  },
  title: {
    fontSize: 36,
    marginBottom: 40,
  },

  bubblePurple: {
    backgroundColor: "#cbb6ff",
    paddingVertical: 20,
    paddingHorizontal: 26,
    borderRadius: 30,
    width: "100%",
    marginBottom: 18,
  },

  bubbleOrange: {
    backgroundColor: "#f7c98f",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 30,
    width: "70%",
    marginBottom: 18,
  },

  bubbleBlue: {
    backgroundColor: "#aab8ea",
    paddingVertical: 20,
    paddingHorizontal: 26,
    borderRadius: 30,
    width: "100%",
    marginBottom: 18,
  },

  text: {
    fontSize: 20,
    textAlign: "center",
    lineHeight: 28,
  },

  tap: {
    marginTop: 10,
    fontSize: 16,
    color: "#777",
  },

  button: {
    marginTop: 30,
    paddingVertical: 18,
    paddingHorizontal: 80,
    borderRadius: 40,
  },

  buttonText: {
    color: "white",
    fontSize: 20,
  },

  tailPurple: {
    position: "absolute",
    left: 20,
    bottom: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 10,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#cbb6ff",
  },

  tailOrange: {
    position: "absolute",
    right: 20,
    bottom: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 10,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#f7c98f",
  },

  tailBlue: {
    position: "absolute",
    left: 20,
    bottom: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 10,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#aab8ea",
  },
});
