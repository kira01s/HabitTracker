import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { Fredoka_700Bold } from "@expo-google-fonts/fredoka";
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold } from "@expo-google-fonts/nunito";
import { useFonts } from "expo-font";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image as RNImage,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLanguage } from "../context/LanguageContext";

const LANGUAGES = [
  { code: "en", native: "English",  greeting: "Hello! 👋",      flagCode: "gb" },
  { code: "ro", native: "Română",   greeting: "Bună ziua! 👋",  flagCode: "ro" },
  { code: "ru", native: "Русский",  greeting: "Привет! 👋",     flagCode: "ru" },
];

const FLAG_BASE = "https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.0.0/flags/4x3/";

export default function LanguagePicker() {
  const { setLanguage, language, t, fonts } = useLanguage();
  const { from } = useLocalSearchParams();
  const [selected, setSelected] = useState(language || "en");

  const [fontsLoaded] = useFonts({ Fredoka_700Bold, Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold });

  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleContinue = async () => {
    await setLanguage(selected);
    if (from === "profile") {
      router.back();
    } else {
      router.replace("/motivation");
    }
  };

  if (!fontsLoaded) return null;

  return (
    <LinearGradient
      colors={["#f0e6ff", "#ffdede", "#fef3d0"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      <Animated.View
        style={[styles.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
      >
        {/* Logo + title */}
        <View style={styles.header}>
          <View style={styles.logoBox}>
            <RNImage
              source={require("../assets/images/icon.png")}
              style={styles.logoImg}
              resizeMode="cover"
            />
          </View>
          <Text style={[styles.appName, { fontFamily: "Fredoka_700Bold" }]}>HabitTracker</Text>
          <Text style={[styles.subtitle, { fontFamily: fonts.semiBold }]}>{t("choose_language")}</Text>
        </View>

        {/* Language cards */}
        <View style={styles.cards}>
          {LANGUAGES.map((lang) => {
            const isSelected = selected === lang.code;
            return (
              <TouchableOpacity
                key={lang.code}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => { setSelected(lang.code); setLanguage(lang.code); }}
                activeOpacity={0.8}
              >
                {/* Flag */}
                <View style={styles.flagWrapper}>
                  <Image
                    source={{ uri: `${FLAG_BASE}${lang.flagCode}.svg` }}
                    style={styles.flagImg}
                    contentFit="cover"
                  />
                </View>

                {/* Text */}
                <View style={styles.langText}>
                  <Text style={[styles.langNative, { fontFamily: fonts.bold }]}>{lang.native}</Text>
                  <Text style={[styles.langGreeting, { fontFamily: fonts.regular }]}>{lang.greeting}</Text>
                </View>

                {/* Checkmark */}
                {isSelected && (
                  <View style={styles.checkCircle}>
                    <Text style={[styles.checkmark, { fontFamily: fonts.bold }]}>✓</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Continue button */}
        <TouchableOpacity style={styles.continueBtn} onPress={handleContinue} activeOpacity={0.85}>
          <LinearGradient
            colors={["#D4AAFF", "#FF9BB5", "#FFD580"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.continueBtnGradient}
          >
            <Text style={[styles.continueBtnText, { fontFamily: fonts.bold }]}>{t("continue")} →</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  inner: {
    width: "100%",
    alignItems: "center",
  },

  // ── Header ──
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  logoBox: {
    width: 90,
    height: 90,
    backgroundColor: "white",
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    shadowColor: "#B478DC",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
    overflow: "hidden",
  },
  logoImg: {
    width: 90,
    height: 90,
  },
  appName: {
    fontSize: 32,
    color: "#2F3A4A",
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 14,
    color: "#B89FD4",
    letterSpacing: 0.3,
  },

  // ── Cards ──
  cards: {
    width: "100%",
    gap: 14,
    marginBottom: 32,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.95)",
    shadowColor: "#B478DC",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardSelected: {
    backgroundColor: "white",
    borderColor: "#D4AAFF",
    borderWidth: 2,
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },

  // ── Flag ──
  flagWrapper: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  flagImg: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },

  // ── Lang text ──
  langText: {
    flex: 1,
  },
  langNative: {
    fontSize: 17,
    color: "#2F3A4A",
    marginBottom: 3,
  },
  langGreeting: {
    fontSize: 13,
    color: "#B89FD4",
  },

  // ── Checkmark ──
  checkCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#D4AAFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#B478DC",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  checkmark: {
    fontSize: 15,
    color: "white",
  },

  // ── Continue button ──
  continueBtn: {
    width: "100%",
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#C878C8",
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  continueBtnGradient: {
    paddingVertical: 17,
    alignItems: "center",
    borderRadius: 18,
  },
  continueBtnText: {
    fontSize: 17,
    color: "white",
    letterSpacing: 0.4,
  },
});
