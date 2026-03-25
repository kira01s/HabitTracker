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
  const [editMode, setEditMode] = useState(false);

  useEffect(() => {
    loadSavedGoal();
  }, []);

  // Live result — recalculates as user types
  const wRaw = Number(weight.toString().replace(",", ".").trim());
  const liveResult = wRaw > 0 && !isNaN(wRaw)
    ? Math.round((unit === "lbs" ? wRaw * 0.453592 : wRaw) * 35)
    : null;

  // Reset saved badge when weight changes
  useEffect(() => { setSaved(false); }, [weight, unit]);

  const loadSavedGoal = async () => {
    try {
      const stored = await AsyncStorage.getItem("waterGoal");
      if (stored) {
        setSavedGoal(Number(stored));
        setEditMode(false);
      } else {
        setEditMode(true);
      }
    } catch (error) {
      console.log("Error loading water goal:", error);
      setEditMode(true);
    }
  };

  const saveGoal = async () => {
    if (!liveResult) return;
    const wKg = unit === "lbs" ? wRaw * 0.453592 : wRaw;
    setSavedGoal(liveResult);
    setSaved(true);
    try {
      await AsyncStorage.setItem("waterGoal", liveResult.toString());
      await AsyncStorage.setItem("userWeightKg", wKg.toString());
    } catch (error) {
      console.log("Error saving water goal:", error);
    }
  };

  const weightLabel = unit === "lbs" ? t("weight_lbs") : t("weight_kg");

  return (
    <LinearGradient colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]} style={styles.gradient}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Back button */}
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color="#A855F7" />
          <Text style={styles.backText}>{t("back")}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>💧 {t("water_calc_title")}</Text>

        {/* Saved goal display (when not in edit mode) */}
        {savedGoal !== null && !editMode && (
          <View style={styles.savedCard}>
            <Text style={styles.savedCardLabel}>{t("water_current_goal_label")}</Text>
            <Text style={styles.savedCardValue}>{savedGoal} ml</Text>
            <Text style={styles.savedCardLiters}>
              {(savedGoal / 1000).toFixed(1)} {t("water_liters_day")}
            </Text>
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => setEditMode(true)}
            >
              <Ionicons name="pencil-outline" size={16} color="#7C3AED" />
              <Text style={styles.editButtonText}>{t("edit")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Edit / input mode */}
        {editMode && (
          <View style={styles.card}>
            <Text style={styles.info}>{t("water_info")}</Text>

            {/* Unit toggle */}
            <View style={styles.unitToggleRow}>
              <TouchableOpacity
                style={[styles.unitBtn, unit === "kg" && styles.unitActive]}
                onPress={() => setUnit("kg")}
              >
                <Text style={[styles.unitText, unit === "kg" && styles.unitTextActive]}>kg</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unitBtn, unit === "lbs" && styles.unitActive]}
                onPress={() => setUnit("lbs")}
              >
                <Text style={[styles.unitText, unit === "lbs" && styles.unitTextActive]}>lbs</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>{weightLabel}</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder={unit === "lbs" ? "e.g. 154" : "e.g. 70"}
              value={weight}
              onChangeText={setWeight}
            />

            {/* Live result */}
            {liveResult !== null && (
              <View style={styles.resultBox}>
                <Text style={styles.resultLabel}>{t("water_should_drink")}</Text>
                <Text style={styles.resultMl}>{liveResult} ml</Text>
                <Text style={styles.resultLiters}>
                  {(liveResult / 1000).toFixed(1)} {t("water_liters_day")}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.button, !liveResult && styles.buttonDisabled]}
              onPress={saveGoal}
              disabled={!liveResult}
            >
              <Text style={styles.buttonText}>
                {saved ? t("water_saved_goal_btn") : t("water_save_goal_btn")}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },

  container: {
    paddingTop: 60,
    paddingHorizontal: 20,
    alignItems: "center",
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 12,
  },

  backText: {
    fontSize: 16,
    color: "#A855F7",
    fontWeight: "600",
    marginLeft: 2,
  },

  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 20,
    alignSelf: "flex-start",
  },

  savedCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 16,
  },

  savedCardLabel: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },

  savedCardValue: {
    fontSize: 42,
    fontWeight: "800",
    color: "#2563EB",
    marginBottom: 4,
  },

  savedCardLiters: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 16,
  },

  editButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    gap: 6,
  },

  editButtonText: {
    fontSize: 14,
    color: "#7C3AED",
    fontWeight: "600",
  },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 16,
  },

  info: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 20,
    lineHeight: 21,
  },

  unitToggleRow: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },

  unitBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },

  unitActive: {
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },

  unitText: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
  },

  unitTextActive: {
    color: "#7C3AED",
    fontWeight: "700",
  },

  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#F3F4F6",
    padding: 14,
    borderRadius: 14,
    marginBottom: 18,
    fontSize: 15,
  },

  button: {
    backgroundColor: "#3B82F6",
    padding: 15,
    borderRadius: 20,
    alignItems: "center",
    marginTop: 16,
  },
  buttonDisabled: {
    backgroundColor: "#BFDBFE",
  },

  buttonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
  },

  resultBox: {
    marginTop: 22,
    alignItems: "center",
  },

  resultLabel: {
    fontSize: 15,
    color: "#6B7280",
    marginBottom: 4,
  },

  resultMl: {
    fontSize: 42,
    fontWeight: "800",
    color: "#2563EB",
    marginVertical: 4,
  },

  resultLiters: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 8,
  },

  savedText: {
    marginTop: 6,
    fontSize: 13,
    color: "#10B981",
    fontWeight: "600",
  },
});
