import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { Fredoka_700Bold, useFonts } from "@expo-google-fonts/fredoka";
import { Nunito_400Regular } from "@expo-google-fonts/nunito";

export default function Index() {
  const fade = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(20)).current;

  const [fontsLoaded] = useFonts({
    Fredoka_700Bold,
    Nunito_400Regular,
  });

  useEffect(() => {
    // Animatie logo
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      }),
      Animated.timing(translate, {
        toValue: 0,
        duration: 1200,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(async () => {
      try {
        // Firebase persists the session in AsyncStorage under "currentUserId"
        const currentUserId = await AsyncStorage.getItem("currentUserId");

        if (currentUserId) {
          // Already logged in → skip motivation/auth entirely
          router.replace("/(tabs)/home");
        } else {
          router.replace("/language");
        }
      } catch (e) {
        router.replace("/language");
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [fade, translate]);

  if (!fontsLoaded) return null;

  return (
    <View style={styles.container}>
      <Animated.Image
        source={require("../assets/images/icon.png")}
        style={[
          styles.logo,
          {
            opacity: fade,
            transform: [{ translateY: translate }],
          },
        ]}
      />

      <Animated.Text
        style={[
          styles.title,
          {
            opacity: fade,
            transform: [{ translateY: translate }],
          },
        ]}
      >
        HabitTracker
      </Animated.Text>

      <Animated.Text style={[styles.subtitle, { opacity: fade }]}>
        Great things grow{"\n"}from small daily habits
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4EFF5",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 180,
    height: 180,
    marginBottom: 10,
  },
  title: {
    fontSize: 42,
    fontFamily: "Fredoka_700Bold",
    color: "#2F3A4A",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 17,
    fontFamily: "Nunito_400Regular",
    color: "#7A869A",
    textAlign: "center",
    lineHeight: 24,
  },
});
