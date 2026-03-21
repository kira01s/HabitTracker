import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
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
import { useHabits } from "../context/HabitContext";

import { Ionicons } from "@expo/vector-icons";
import { habits as ALL_HABITS } from "../data/habits";
import { useLanguage } from "../context/LanguageContext";

export default function HabitSetup() {
  const { habit, emoji, tools } = useLocalSearchParams();
  const { habits, addHabit } = useHabits();
  const { t } = useLanguage();

  const habitData = ALL_HABITS.find((h) => h.name === habit);
  const params = habitData?.params || [
    {
      key: "goal",
      label: t("goal_label_setup"),
      placeholder: t("goal_placeholder_setup"),
      unit: "",
      keyboardType: "default",
    },
    {
      key: "days",
      label: t("challenge_duration"),
      placeholder: "30",
      unit: t("days_unit"),
      keyboardType: "numeric",
    },
  ];

  // toolNote & toolLink — dacă habitData le are, le afișăm
  const toolNote = habitData?.toolNote || null;
  const toolLink = habitData?.toolLink || null;
  const toolLinkLabel = habitData?.toolLinkLabel || "Open tool";
  const [values, setValues] = useState({});

  const setValue = (key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const saveHabit = async () => {
    try {
      const exists = habits.find((h) => h.name === habit);
      if (!exists) {
        const days = parseInt(values["days"] || values["duration"] || "30");
        await addHabit({
          name: habit,
          emoji: emoji || "⭐",
          tools: tools ? JSON.parse(tools) : [],
          params: values,
          goalDays: days,
          daysLeft: days,
          streak: 0,
          lastCompletedDate: null,
        });
      }
      router.replace("/(tabs)/home");
    } catch (e) {
      console.log(e);
    }
  };

  // Params care nu sunt "days" (days e mereu prezent)
  const nonDayParams = params.filter((p) => p.key !== "days");
  const allFilled = params.every(
    (p) => values[p.key] && values[p.key].trim() !== "",
  );

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backText}>{t("back")}</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>{emoji || "⭐"}</Text>
          <Text style={styles.title}>{habit}</Text>
          <Text style={styles.subtitle}>{t("set_challenge")}</Text>

          {/* ── TOOL NOTE BANNER ── */}
          {toolNote && (
            <View style={styles.toolBanner}>
              <Ionicons
                name="link"
                size={18}
                color="#7C3AED"
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.toolBannerText}>{toolNote}</Text>
                {toolLink && (
                  <TouchableOpacity
                    onPress={() => router.push(toolLink)}
                    style={styles.toolBannerBtn}
                  >
                    <Text style={styles.toolBannerBtnText}>
                      {toolLinkLabel} →
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* CARD */}
          <View style={styles.card}>
            {params.map((param) => (
              <View key={param.key} style={styles.fieldGroup}>
                <Text style={styles.label}>{param.label}</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder={param.placeholder}
                    placeholderTextColor="#bbb"
                    keyboardType={param.keyboardType || "default"}
                    value={values[param.key] || ""}
                    onChangeText={(val) => setValue(param.key, val)}
                  />
                  {param.unit ? (
                    <View style={styles.unitBadge}>
                      <Text style={styles.unitText}>{param.unit}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}

            {/* QUICK OPTIONS pentru days */}
            <Text style={styles.quickLabel}>{t("quick_duration")}</Text>
            <View style={styles.quickRow}>
              {["7", "14", "21", "30", "60", "90"].map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[
                    styles.quickChip,
                    values["days"] === d && styles.quickChipActive,
                  ]}
                  onPress={() => setValue("days", d)}
                >
                  <Text
                    style={[
                      styles.quickChipText,
                      values["days"] === d && styles.quickChipTextActive,
                    ]}
                  >
                    {d}d
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* START BUTTON */}
            <TouchableOpacity
              style={[styles.button, !allFilled && styles.buttonDisabled]}
              onPress={saveHabit}
              disabled={!allFilled}
            >
              <Text style={styles.buttonText}>{t("start_challenge")}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    paddingTop: Platform.OS === "ios" ? 56 : 40,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backArrow: {
    fontSize: 28,
    color: "#9B72CF",
    lineHeight: 28,
    marginRight: 2,
  },
  backText: {
    fontSize: 17,
    color: "#9B72CF",
    fontWeight: "600",
  },
  content: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 40,
    paddingHorizontal: 22,
  },
  emoji: {
    fontSize: 60,
    marginBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#2F3A4A",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: "#888",
    marginBottom: 20,
  },

  // ── Tool banner ──
  toolBanner: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#EDE9FE",
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
    width: "100%",
    borderWidth: 1,
    borderColor: "#C4B5FD",
    alignItems: "flex-start",
  },
  toolBannerText: {
    fontSize: 13,
    color: "#5B21B6",
    lineHeight: 20,
    marginBottom: 10,
  },
  toolBannerBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  toolBannerBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 22,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  fieldGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#F7F7F7",
    padding: 14,
    borderRadius: 15,
    fontSize: 16,
    color: "#333",
  },
  unitBadge: {
    backgroundColor: "#FFE8F0",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  unitText: {
    fontSize: 13,
    color: "#FF7A8A",
    fontWeight: "700",
  },
  quickLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 10,
  },
  quickRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 24,
  },
  quickChip: {
    backgroundColor: "#F7F7F7",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  quickChipActive: {
    backgroundColor: "#FF7A8A",
  },
  quickChipText: {
    fontSize: 13,
    color: "#555",
    fontWeight: "600",
  },
  quickChipTextActive: {
    color: "white",
  },
  button: {
    backgroundColor: "#FF7A8A",
    padding: 18,
    borderRadius: 25,
    alignItems: "center",
  },
  buttonDisabled: {
    backgroundColor: "#FFBDCA",
  },
  buttonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
  },
});
