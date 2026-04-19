import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";

export const LIGHT = {
  mode: "light",
  bg: "#F3E8FF",
  bg2: "#FCE7F3",
  bg3: "#FFF7ED",
  card: "#FFFFFF",
  cardShadow: "#B478DC",
  text: "#1F2937",
  textSub: "#6B7280",
  textMuted: "#9CA3AF",
  border: "#E5E7EB",
  inputBg: "#F7F7F7",
  accent: "#7C3AED",
  accentLight: "#EDE9FE",
};

export const DARK = {
  mode: "dark",
  bg: "#1E1E2E",
  bg2: "#1E1E2E",
  bg3: "#1E1E2E",
  card: "#2A2B3D",
  cardShadow: "#0A0A15",
  text: "#CDD6F4",
  textSub: "#A6ADC8",
  textMuted: "#585B70",
  border: "#363654",
  inputBg: "#24243A",
  accent: "#CBA6F7",
  accentLight: "#2A2440",
};

const ThemeContext = createContext(undefined);

export function AppThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("appTheme")
      .then((val) => { if (val === "dark") setIsDark(true); })
      .catch(() => {});
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem("appTheme", next ? "dark" : "light").catch(() => {});
  };

  const theme = isDark ? DARK : LIGHT;

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
