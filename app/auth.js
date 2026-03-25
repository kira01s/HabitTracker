import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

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

import { FontAwesome, Ionicons } from "@expo/vector-icons";

import { useAuth } from "../context/authcontext";
import { useLanguage } from "../context/LanguageContext";

export default function Auth() {
  const router = useRouter();
  const { login } = useAuth();
  const { t, language } = useLanguage();
  const qBold = language === "ru" ? undefined : "Quicksand_700Bold";
  const qSemi = language === "ru" ? undefined : "Quicksand_600SemiBold";

  const [isRegister, setIsRegister] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const [fontsLoaded] = useFonts({
    Quicksand_600SemiBold,
    Quicksand_700Bold,
  });

  const float1 = useSharedValue(0);
  const float2 = useSharedValue(0);
  const float3 = useSharedValue(0);

  useEffect(() => {
    float1.value = withRepeat(withTiming(20, { duration: 4000 }), -1, true);
    float2.value = withRepeat(withTiming(-15, { duration: 5000 }), -1, true);
    float3.value = withRepeat(withTiming(25, { duration: 4500 }), -1, true);
  }, []);

  const shape1Style = useAnimatedStyle(() => ({
    transform: [{ translateY: float1.value }],
  }));

  const shape2Style = useAnimatedStyle(() => ({
    transform: [{ translateY: float2.value }],
  }));

  const shape3Style = useAnimatedStyle(() => ({
    transform: [{ translateY: float3.value }],
  }));

  if (!fontsLoaded) return null;

  const guestAlert = () => {
    Alert.alert(t("guest_title"), t("guest_warning"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("continue"),
        onPress: () => {
          try {
            login({ guest: true, identifier: "guest" });
          } catch (e) {
            console.log("Guest login skipped:", e);
          } finally {
            router.replace("/(tabs)/home");
          }
        },
      },
    ]);
  };

  const handleAuth = async () => {
    if (!identifier || !password) {
      Alert.alert(t("missing_info"), t("fill_fields"));
      return;
    }

    await login({ identifier });

    if (isRegister) {
      router.replace("/quiz");
    } else {
      router.replace("/(tabs)/home");
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
    <LinearGradient
      colors={["#f5d6ff", "#ffdede", "#f6e7c7"]}
      style={styles.container}
    >
      <Animated.View style={[styles.shape1, shape1Style]} />
      <Animated.View style={[styles.shape2, shape2Style]} />
      <Animated.View style={[styles.shape3, shape3Style]} />

      <Animated.View entering={FadeInUp.duration(800)} style={styles.card}>
        <Text style={[styles.title, { fontFamily: qBold }]}>
          {t("auth_title")}
        </Text>
        <Text style={[styles.subtitle, { fontFamily: qSemi }]}>
          {t("auth_subtitle")}
        </Text>

        <TouchableOpacity style={styles.googleBtn} disabled={true}>
          <View style={styles.socialRow}>
            <FontAwesome name="google" size={20} color="#DB4437" />
            <Text
              style={[styles.btnText, { color: "#aaa", fontFamily: qSemi }]}
            >
              {t("continue_google")} ({t("coming_soon")})
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.appleBtn}>
          <View style={styles.socialRow}>
            <Ionicons name="logo-apple" size={22} color="black" />
            <Text style={[styles.btnText, { fontFamily: qSemi }]}>
              {t("continue_apple")}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={[styles.dividerText, { fontFamily: qSemi }]}>
            {t("or")}
          </Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.inputWrapper}>
          <Ionicons name="person-outline" size={20} color="#555" />
          <TextInput
            placeholder={t("email_placeholder")}
            placeholderTextColor="#555"
            style={[styles.input, { fontFamily: qSemi }]}
            value={identifier}
            onChangeText={setIdentifier}
          />
        </View>

        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={20} color="#555" />
          <TextInput
            placeholder={t("password_placeholder")}
            placeholderTextColor="#555"
            secureTextEntry
            style={[styles.input, { fontFamily: qSemi }]}
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <TouchableOpacity style={styles.mainBtn} onPress={handleAuth}>
          <LinearGradient
            colors={["#ff9aa2", "#ff6f91", "#ff4d6d"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradientBtn}
          >
            <Text style={[styles.mainText, { fontFamily: qBold }]}>
              {isRegister ? t("register") : t("login")}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsRegister(!isRegister)}>
          <Text style={styles.switch}>
            {isRegister ? t("have_account") : t("no_account")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={guestAlert}>
          <Text style={styles.guest}>{t("continue_guest")}</Text>
        </TouchableOpacity>
      </Animated.View>
    </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 25,
  },
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 25,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  title: {
    fontSize: 28,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#777",
    textAlign: "center",
    marginBottom: 20,
  },
  socialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  googleBtn: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 15,
    marginBottom: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#eee",
  },
  appleBtn: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 15,
    marginBottom: 15,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#eee",
  },
  btnText: {},
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 15,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#ddd",
  },
  dividerText: {
    marginHorizontal: 10,
    color: "#777",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f7f7f7",
    borderRadius: 15,
    paddingHorizontal: 15,
    marginBottom: 15,
    height: 50,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#222",
  },
  mainBtn: {
    marginTop: 5,
  },
  gradientBtn: {
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: "center",
  },
  mainText: {
    color: "white",
    fontSize: 18,
  },
  switch: {
    textAlign: "center",
    marginTop: 15,
    color: "#666",
  },
  guest: {
    textAlign: "center",
    marginTop: 10,
    color: "#999",
  },
  shape1: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "#ffd6f0",
    top: -60,
    left: -60,
    opacity: 0.5,
  },
  shape2: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "#d6f5ff",
    bottom: -40,
    right: -40,
    opacity: 0.5,
  },
  shape3: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#fff3c7",
    top: 200,
    right: -30,
    opacity: 0.4,
  },
});
