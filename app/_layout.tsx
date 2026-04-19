// Must be imported before any React rendering so the headless task is registered
import "../widgets/widgetTaskHandler";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Quicksand_600SemiBold,
  Quicksand_700Bold,
} from "@expo-google-fonts/quicksand";
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
} from "@expo-google-fonts/nunito";
import {
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { AuthProvider } from "../context/authcontext";
import { HabitProvider } from "../context/HabitContext";
import { LanguageProvider } from "../context/LanguageContext";
import { AppThemeProvider } from "../context/ThemeContext";
import { PremiumProvider } from "../context/PremiumContext";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    Quicksand_600SemiBold,
    Quicksand_700Bold,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <AppThemeProvider>
    <LanguageProvider>
      <AuthProvider>
        <PremiumProvider>
        <HabitProvider>
          <ThemeProvider
            value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
          >
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="language" />
              <Stack.Screen name="auth" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="motivation" />
              <Stack.Screen name="quiz" />
              {/* Tabs */}
              <Stack.Screen name="(tabs)" />

              {/* Other screens */}
              <Stack.Screen name="createHabit" />
              <Stack.Screen name="habitSetup" />
              <Stack.Screen name="habitDetails" />
              <Stack.Screen name="journal" />
              <Stack.Screen name="stats" />
              <Stack.Screen name="weeklyChallenge" />

              {/* Tools */}
              <Stack.Screen name="tools/waterCalculator" />
              <Stack.Screen name="tools/waterTracking" />
              <Stack.Screen name="tools/calorieCalculator" />
              <Stack.Screen name="tools/cycleTracker" />
              <Stack.Screen name="tools/sleepTracker" />
              <Stack.Screen name="tools/quitSmoking" />
            </Stack>

            <StatusBar style="auto" />
          </ThemeProvider>
        </HabitProvider>
        </PremiumProvider>
      </AuthProvider>
    </LanguageProvider>
    </AppThemeProvider>
  );
}
