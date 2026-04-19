import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLanguage } from "../../context/LanguageContext";

export default function WaterCalculator() {
  const router = useRouter();
  const { t } = useLanguage();

  const [unit, setUnit] = useState("kg");
  const [weight, setWeight] = useState("");
  const [saved, setSaved] = useState(false);
  const [savedGoal, setSavedGoal] = useState(null);

  useEffect(() => {
    loadSavedGoal();
  }, []);

  const wRaw = Number(weight.toString().replace(",", ".").trim());
  const liveResult =
    wRaw > 0 && !isNaN(wRaw)
      ? Math.round((unit === "lbs" ? wRaw * 0.453592 : wRaw) * 35)
      : null;

  useEffect(() => {
    setSaved(false);
  }, [weight, unit]);

  const loadSavedGoal = async () => {
    try {
      const stored = await AsyncStorage.getItem("waterGoal");
      if (stored) setSavedGoal(Number(stored));
    } catch (_) {}
  };

  const saveGoal = async () => {
    if (!liveResult) return;
    const wKg = unit === "lbs" ? wRaw * 0.453592 : wRaw;
    setSavedGoal(liveResult);
    setSaved(true);
    try {
      await AsyncStorage.setItem("waterGoal", liveResult.toString());
      await AsyncStorage.setItem("userWeightKg", wKg.toString());
    } catch (_) {}
    // Stay on screen so user sees the confirmation
  };

  const weightLabel = unit === "lbs" ? t("weight_lbs") : t("weight_kg");

  return (
    <LinearGradient
      colors={["#EFF6FF", "#DBEAFE", "#EFF6FF"]}
      style={styles.gradient}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back */}
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color="#2563EB" />
            <Text style={styles.backText}>{t("back")}</Text>
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerEmoji}>💧</Text>
            <View>
              <Text style={styles.title}>{t("water_calc_title")}</Text>
              <Text style={styles.subtitle}>{t("water_info")}</Text>
            </View>
          </View>

          {/* Saved goal banner */}
          {savedGoal !== null && !saved && (
            <View style={styles.savedBanner}>
              <Ionicons name="checkmark-circle" size={18} color="#2563EB" />
              <Text style={styles.savedBannerTxt}>
                {t("water_current_goal_label")}:{" "}
                <Text style={styles.savedBannerVal}>{savedGoal} ml</Text>
                {"  ·  "}
                {(savedGoal / 1000).toFixed(1)} {t("water_liters_day")}
              </Text>
            </View>
          )}

          {/* Calculator card */}
          <View style={styles.card}>
            {/* Unit toggle */}
            <View style={styles.unitToggleRow}>
              {["kg", "lbs"].map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[styles.unitBtn, unit === u && styles.unitActive]}
                  onPress={() => setUnit(u)}
                >
                  <Text
                    style={[
                      styles.unitText,
                      unit === u && styles.unitTextActive,
                    ]}
                  >
                    {u}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>{weightLabel}</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder={unit === "lbs" ? "e.g. 154" : "e.g. 70"}
              placeholderTextColor="#93C5FD"
              value={weight}
              onChangeText={setWeight}
            />

            {/* Live result */}
            {liveResult !== null ? (
              <View style={styles.resultBox}>
                <Text style={styles.resultLabel}>{t("water_should_drink")}</Text>
                <Text style={styles.resultMl}>{liveResult} ml</Text>
                <Text style={styles.resultLiters}>
                  {(liveResult / 1000).toFixed(1)} {t("water_liters_day")}
                </Text>
              </View>
            ) : (
              <View style={styles.placeholderBox}>
                <Text style={styles.placeholderTxt}>
                  💡 {t("formula_water")}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.button, !liveResult && styles.buttonDisabled, saved && styles.buttonSaved]}
              onPress={saveGoal}
              disabled={!liveResult || saved}
            >
              <Text style={styles.buttonText}>
                {saved ? t("water_saved_goal_btn") : t("water_save_goal_btn")}
              </Text>
            </TouchableOpacity>

          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: {
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 20,
  },
  backText: {
    fontSize: 16,
    color: "#2563EB",
    fontWeight: "600",
    marginLeft: 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 20,
  },
  headerEmoji: { fontSize: 44, lineHeight: 52 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1E3A8A",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: "#3B82F6",
    lineHeight: 19,
    maxWidth: 260,
  },
  savedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#DBEAFE",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  savedBannerTxt: {
    fontSize: 13,
    color: "#1D4ED8",
    flex: 1,
    flexWrap: "wrap",
  },
  savedBannerVal: { fontWeight: "800" },
  card: {
    backgroundColor: "white",
    borderRadius: 24,
    padding: 22,
    shadowColor: "#3B82F6",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
    marginBottom: 16,
  },
  unitToggleRow: {
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  unitBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  unitActive: {
    backgroundColor: "#2563EB",
    shadowColor: "#2563EB",
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
  unitText: { fontSize: 14, color: "#93C5FD", fontWeight: "600" },
  unitTextActive: { color: "white", fontWeight: "800" },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1.5,
    borderColor: "#BFDBFE",
    borderRadius: 14,
    padding: 14,
    fontSize: 18,
    fontWeight: "600",
    color: "#1E3A8A",
    marginBottom: 4,
  },
  placeholderBox: {
    alignItems: "center",
    paddingVertical: 24,
  },
  placeholderTxt: {
    fontSize: 13,
    color: "#93C5FD",
    textAlign: "center",
    lineHeight: 20,
  },
  resultBox: {
    alignItems: "center",
    paddingVertical: 20,
    backgroundColor: "#EFF6FF",
    borderRadius: 18,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  resultLabel: {
    fontSize: 13,
    color: "#3B82F6",
    fontWeight: "600",
    marginBottom: 4,
  },
  resultMl: {
    fontSize: 52,
    fontWeight: "800",
    color: "#1D4ED8",
    letterSpacing: -1,
  },
  resultLiters: {
    fontSize: 15,
    color: "#60A5FA",
    fontWeight: "600",
    marginTop: 2,
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 8,
    shadowColor: "#2563EB",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  buttonDisabled: {
    backgroundColor: "#BFDBFE",
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonSaved: {
    backgroundColor: "#10B981",
    shadowColor: "#10B981",
  },
  buttonText: { color: "white", fontWeight: "800", fontSize: 15 },
});
