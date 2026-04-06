import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useLanguage } from "../context/LanguageContext";

const { width } = Dimensions.get("window");

const SLIDES = [
  {
    id: 1,
    emoji: "🔥",
    titleKey: "onboarding_slide1_title",
    subtitleKey: "onboarding_slide1_sub",
    image: require("../assets/images/character_happy.png"),
    colors: ["#E9D5FF", "#F3E8FF"],
    accent: "#7C3AED",
  },
  {
    id: 2,
    emoji: "😊",
    titleKey: "onboarding_slide2_title",
    subtitleKey: "onboarding_slide2_sub",
    image: require("../assets/images/character_excited.png"),
    colors: ["#FCE7F3", "#FDF2F8"],
    accent: "#DB2777",
  },
  {
    id: 3,
    emoji: "📊",
    titleKey: "onboarding_slide3_title",
    subtitleKey: "onboarding_slide3_sub",
    image: require("../assets/images/character_content.png"),
    colors: ["#D1FAE5", "#ECFDF5"],
    accent: "#059669",
  },
  {
    id: 4,
    emoji: "🏆",
    titleKey: "onboarding_slide4_title",
    subtitleKey: "onboarding_slide4_sub",
    image: require("../assets/images/character_excited.png"),
    colors: ["#FEF3C7", "#FFFBEB"],
    accent: "#D97706",
  },
];

export default function Onboarding() {
  const { t } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 120, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [activeIndex]);

  const finish = async () => {
    await AsyncStorage.setItem("hasSeenOnboarding", "true");
    router.replace("/motivation");
  };

  const goToNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (activeIndex < SLIDES.length - 1) {
      const next = activeIndex + 1;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
      setActiveIndex(next);
    } else {
      finish();
    }
  };

  const skip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    finish();
  };

  const onScroll = (e) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    if (index !== activeIndex) setActiveIndex(index);
  };

  const slide = SLIDES[activeIndex];
  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <LinearGradient colors={slide.colors} style={styles.container}>
      {/* Skip — always rendered to keep layout stable */}
      <TouchableOpacity
        style={[styles.skipBtn, isLast && { opacity: 0 }]}
        onPress={skip}
        activeOpacity={0.7}
        disabled={isLast}
      >
        <Text style={[styles.skipTxt, { color: slide.accent }]}>{t("onboarding_skip")}</Text>
      </TouchableOpacity>

      {/* Slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        scrollEventThrottle={16}
        style={{ flex: 1, width }}
        contentContainerStyle={{ alignItems: "flex-start" }}
      >
        {SLIDES.map((s) => (
          <View key={s.id} style={styles.slide}>
            <View style={[styles.imageWrap, { backgroundColor: s.accent + "18" }]}>
              <Image source={s.image} style={styles.image} resizeMode="contain" />
              <View style={[styles.emojiCircle, { backgroundColor: s.accent }]}>
                <Text style={styles.emojiTxt}>{s.emoji}</Text>
              </View>
            </View>

            <Animated.View style={{ opacity: fadeAnim }}>
              <Text style={[styles.title, { color: "#1C1028" }]}>{t(s.titleKey)}</Text>
              <Text style={styles.subtitle}>{t(s.subtitleKey)}</Text>
            </Animated.View>
          </View>
        ))}
      </ScrollView>

      {/* Dots */}
      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor:
                  i === activeIndex ? slide.accent : slide.accent + "40",
                width: i === activeIndex ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      {/* CTA Button */}
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: slide.accent }]}
        onPress={goToNext}
        activeOpacity={0.85}
      >
        <Text style={styles.btnTxt}>
          {isLast ? t("onboarding_get_started") : t("onboarding_next")}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
  },
  skipBtn: {
    alignSelf: "flex-end",
    marginTop: 56,
    marginRight: 24,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  skipTxt: {
    fontSize: 15,
    fontWeight: "700",
  },
  slide: {
    width,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingTop: 60,
    paddingBottom: 20,
  },
  imageWrap: {
    width: 240,
    height: 240,
    borderRadius: 120,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 36,
    position: "relative",
  },
  image: {
    width: 200,
    height: 200,
  },
  emojiCircle: {
    position: "absolute",
    bottom: 8,
    right: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  emojiTxt: { fontSize: 22 },
  title: {
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: 14,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 16,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: 8,
  },
  dots: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    marginBottom: 24,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  btn: {
    width: width - 48,
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  btnTxt: {
    color: "white",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
});
