import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
} from "@expo-google-fonts/nunito";

import { FontAwesome, Ionicons } from "@expo/vector-icons";

import { useAuth } from "../context/authcontext";
import { useLanguage } from "../context/LanguageContext";
import { firebaseForgotPassword } from "../services/firebase";

const toEmail = (username) =>
  username.includes("@") ? username : `${username}@habittracker.app`;

// Maps Firebase error codes to translation keys
function getAuthErrorKey(code) {
  switch (code) {
    case "auth/invalid-email":         return "auth_err_invalid_email";
    case "auth/user-not-found":        return "auth_err_user_not_found";
    case "auth/wrong-password":        return "auth_err_wrong_password";
    case "auth/invalid-credential":    return "auth_err_invalid_credential";
    case "auth/email-already-in-use":  return "auth_err_email_in_use";
    case "auth/weak-password":         return "auth_err_weak_password";
    case "auth/network-request-failed":return "auth_err_network";
    case "auth/too-many-requests":     return "auth_err_too_many";
    default:                           return "auth_err_generic";
  }
}

export default function Auth() {
  const router = useRouter();
  const { login, register } = useAuth();
  const { t, language } = useLanguage();
  const isRu = language === "ru";
  const qBold = isRu ? "Nunito_700Bold" : "Quicksand_700Bold";
  const qSemi = isRu ? "Nunito_600SemiBold" : "Quicksand_600SemiBold";

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [forgotVisible, setForgotVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const [fontsLoaded] = useFonts({
    Quicksand_600SemiBold,
    Quicksand_700Bold,
    Nunito_600SemiBold,
    Nunito_700Bold,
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
        onPress: async () => {
          try {
            await login("guest", "");
          } catch (e) {
            console.log("Guest login error:", e);
          }
          router.replace("/(tabs)/home");
        },
      },
    ]);
  };

  const handleAuth = async () => {
    setError("");
    if (!email || !password) {
      setError(t("fill_fields"));
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await register(toEmail(email.trim()), password);
        router.replace("/quiz");
      } else {
        await login(toEmail(email.trim()), password);
        router.replace("/(tabs)/home");
      }
    } catch (e) {
      const key = getAuthErrorKey(e.code);
      setError(t(key));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    if (!resetEmail.trim()) {
      setError(t("fill_email"));
      return;
    }
    setResetLoading(true);
    try {
      await firebaseForgotPassword(resetEmail.trim());
      setForgotVisible(false);
      setResetEmail("");
      Alert.alert("", t("forgot_password_sent"));
    } catch (e) {
      const key = getAuthErrorKey(e.code);
      setError(t(key));
    } finally {
      setResetLoading(false);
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
              <Text style={[styles.btnText, { color: "#aaa", fontFamily: qSemi }]}>
                {t("continue_google")} ({t("coming_soon")})
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.appleBtn} disabled={true}>
            <View style={styles.socialRow}>
              <Ionicons name="logo-apple" size={22} color="#aaa" />
              <Text style={[styles.btnText, { color: "#aaa", fontFamily: qSemi }]}>
                {t("continue_apple")} ({t("coming_soon")})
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
              placeholder={t("username_placeholder")}
              placeholderTextColor="#555"
              style={[styles.input, { fontFamily: qSemi }]}
              value={email}
              onChangeText={(v) => { setEmail(v); setError(""); }}
              autoCapitalize="none"
              autoCorrect={false}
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
              onChangeText={(v) => { setPassword(v); setError(""); }}
            />
          </View>

          {error ? (
            <Text style={[styles.errorText, { fontFamily: qSemi }]}>{error}</Text>
          ) : null}

          {!isRegister && (
            <TouchableOpacity
              onPress={() => { setError(""); setForgotVisible(true); }}
              style={styles.forgotBtn}
            >
              <Text style={[styles.forgotText, { fontFamily: qSemi }]}>
                {t("forgot_password")}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.mainBtn}
            onPress={handleAuth}
            disabled={loading}
          >
            <LinearGradient
              colors={["#ff9aa2", "#ff6f91", "#ff4d6d"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradientBtn}
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={[styles.mainText, { fontFamily: qBold }]}>
                  {isRegister ? t("register") : t("login")}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => { setIsRegister(!isRegister); setError(""); }}>
            <Text style={styles.switch}>
              {isRegister ? t("have_account") : t("no_account")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={guestAlert}>
            <Text style={styles.guest}>{t("continue_guest")}</Text>
          </TouchableOpacity>
        </Animated.View>
      </LinearGradient>

      {/* Forgot Password Modal */}
      <Modal
        visible={forgotVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, { fontFamily: qBold }]}>
              {t("forgot_password_title")}
            </Text>
            <Text style={[styles.modalMsg, { fontFamily: qSemi }]}>
              {t("forgot_password_msg")}
            </Text>

            <View style={styles.inputWrapper}>
              <Ionicons name="mail-outline" size={20} color="#555" />
              <TextInput
                placeholder={t("forgot_password_email_label")}
                placeholderTextColor="#555"
                style={[styles.input, { fontFamily: qSemi }]}
                value={resetEmail}
                onChangeText={(v) => { setResetEmail(v); setError(""); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {error ? (
              <Text style={[styles.errorText, { fontFamily: qSemi }]}>{error}</Text>
            ) : null}

            <TouchableOpacity
              style={styles.mainBtn}
              onPress={handleForgotPassword}
              disabled={resetLoading}
            >
              <LinearGradient
                colors={["#ff9aa2", "#ff6f91", "#ff4d6d"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.gradientBtn}
              >
                {resetLoading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={[styles.mainText, { fontFamily: qBold }]}>
                    {t("send_reset_link")}
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => { setForgotVisible(false); setError(""); setResetEmail(""); }}>
              <Text style={[styles.switch, { fontFamily: qSemi }]}>{t("cancel")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    marginBottom: 15,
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
    marginBottom: 15,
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
    marginBottom: 12,
    height: 50,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#222",
  },
  errorText: {
    color: "#e53935",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 8,
  },
  forgotBtn: {
    alignSelf: "flex-end",
    marginBottom: 10,
  },
  forgotText: {
    color: "#ff6f91",
    fontSize: 13,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 25,
  },
  modalCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 25,
  },
  modalTitle: {
    fontSize: 22,
    textAlign: "center",
    marginBottom: 8,
  },
  modalMsg: {
    fontSize: 14,
    color: "#777",
    textAlign: "center",
    marginBottom: 20,
  },
});
