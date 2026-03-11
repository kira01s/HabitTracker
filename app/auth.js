import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    Alert,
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

import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export default function Auth() {
  const router = useRouter();
  const { login } = useAuth();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [fontsLoaded] = useFonts({
    Quicksand_600SemiBold,
    Quicksand_700Bold,
  });

  // ✅ scheme din app.json
  const redirectUri = AuthSession.makeRedirectUri({
    scheme: "habittracker",
    path: "auth",
  });

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId:
      "778739594055-gohquajm21hjau5kmedl658t4gnnrsri.apps.googleusercontent.com",
    redirectUri,
  });

  useEffect(() => {
    console.log("✅ Redirect URI:", redirectUri);
  }, []);

  useEffect(() => {
    if (response?.type === "success") {
      login({ google: true });
      router.replace("/home");
    }
  }, [response]);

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
    Alert.alert(
      "Continue as Guest",
      "If you continue as a guest, your habits and progress will not be saved.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          onPress: () => {
            login({ guest: true });
            router.replace("/home");
          },
        },
      ],
    );
  };

  const handleAuth = () => {
    if (!email || !password) {
      Alert.alert("Missing info", "Please enter email and password");
      return;
    }

    if (!email.includes("@")) {
      Alert.alert("Invalid email", "Please enter a valid email address");
      return;
    }

    login({ email });
    router.replace("/home");
  };

  return (
    <LinearGradient
      colors={["#f5d6ff", "#ffdede", "#f6e7c7"]}
      style={styles.container}
    >
      <Animated.View style={[styles.shape1, shape1Style]} />
      <Animated.View style={[styles.shape2, shape2Style]} />
      <Animated.View style={[styles.shape3, shape3Style]} />

      <Animated.View entering={FadeInUp.duration(800)} style={styles.card}>
        <Text style={styles.title}>Start Your Habit Journey</Text>

        <Text style={styles.subtitle}>Build your habits daily</Text>

        <TouchableOpacity
          style={styles.googleBtn}
          disabled={!request}
          onPress={() => promptAsync()}
        >
          <View style={styles.socialRow}>
            <FontAwesome name="google" size={20} color="#DB4437" />
            <Text style={styles.btnText}>Continue with Google</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.appleBtn}>
          <View style={styles.socialRow}>
            <Ionicons name="logo-apple" size={22} color="black" />
            <Text style={styles.btnText}>Continue with Apple</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>OR</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.inputWrapper}>
          <Ionicons name="mail-outline" size={20} color="#777" />
          <TextInput
            placeholder="Email or Username"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={styles.inputWrapper}>
          <Ionicons name="lock-closed-outline" size={20} color="#777" />
          <TextInput
            placeholder="Password"
            secureTextEntry
            style={styles.input}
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
            <Text style={styles.mainText}>
              {isRegister ? "Register" : "Login"}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsRegister(!isRegister)}>
          <Text style={styles.switch}>
            {isRegister
              ? "Already have an account? Login"
              : "Don't have an account? Register"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={guestAlert}>
          <Text style={styles.guest}>Continue as guest</Text>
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

  title: { fontSize: 28, fontFamily: "Quicksand_700Bold", textAlign: "center" },

  subtitle: {
    fontSize: 16,
    color: "#777",
    textAlign: "center",
    marginBottom: 20,
    fontFamily: "Quicksand_600SemiBold",
  },

  socialRow: { flexDirection: "row", alignItems: "center", gap: 10 },

  googleBtn: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 15,
    marginBottom: 10,
    alignItems: "center",
  },

  appleBtn: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 15,
    marginBottom: 15,
    alignItems: "center",
  },

  btnText: { fontFamily: "Quicksand_600SemiBold" },

  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 15,
  },

  dividerLine: { flex: 1, height: 1, backgroundColor: "#ddd" },

  dividerText: {
    marginHorizontal: 10,
    color: "#777",
    fontFamily: "Quicksand_600SemiBold",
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

  input: { flex: 1, marginLeft: 10 },

  mainBtn: { marginTop: 5 },

  gradientBtn: { paddingVertical: 14, borderRadius: 18, alignItems: "center" },

  mainText: { color: "white", fontFamily: "Quicksand_700Bold", fontSize: 18 },

  switch: { textAlign: "center", marginTop: 15, color: "#666" },

  guest: { textAlign: "center", marginTop: 10, color: "#999" },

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
