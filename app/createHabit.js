import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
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
import { useLanguage } from "../context/LanguageContext";

const EMOJIS = [
  "⭐",
  "🎯",
  "💡",
  "🔥",
  "🌟",
  "💎",
  "🏆",
  "🎪",
  "🌈",
  "🦋",
  "🌸",
  "🍀",
  "🎨",
  "🎵",
  "📌",
  "💪",
];

export default function CreateHabit() {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("⭐");
  const [goal, setGoal] = useState("");
  const [days, setDays] = useState("30");

  const saveHabit = async () => {
    if (!name.trim()) return;

    const stored = await AsyncStorage.getItem("selectedHabits");
    let habits = stored ? JSON.parse(stored) : [];

    const goalDays = parseInt(days) || 30;

    habits.push({
      name: name.trim(),
      emoji,
      tools: [],
      params: { goal, days },
      goalDays,
      daysLeft: goalDays,
      streak: 0,
      lastCompletedDate: null,
    });

    await AsyncStorage.setItem("selectedHabits", JSON.stringify(habits));
    router.replace("/(tabs)/home");
  };

  const canSave = name.trim().length > 0 && days.trim().length > 0;

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* BACK */}
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
          >
            <Text style={styles.backText}>{t("back_arrow")}</Text>
          </TouchableOpacity>

          {/* HEADER */}
          <Text style={styles.selectedEmoji}>{emoji}</Text>
          <Text style={styles.title}>{t("create_habit_title")}</Text>
          <Text style={styles.subtitle}>{t("create_habit_subtitle")}</Text>

          <View style={styles.card}>
            {/* EMOJI PICKER */}
            <Text style={styles.label}>{t("choose_emoji")}</Text>
            <View style={styles.emojiGrid}>
              {EMOJIS.map((e) => (
                <TouchableOpacity
                  key={e}
                  style={[
                    styles.emojiBtn,
                    emoji === e && styles.emojiBtnActive,
                  ]}
                  onPress={() => setEmoji(e)}
                >
                  <Text style={styles.emojiOption}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* NAME */}
            <Text style={styles.label}>{t("habit_name_label")}</Text>
            <TextInput
              style={styles.input}
              placeholder={t("habit_name_placeholder")}
              placeholderTextColor="#bbb"
              value={name}
              onChangeText={setName}
            />

            {/* GOAL */}
            <Text style={styles.label}>{t("goal_optional")}</Text>
            <TextInput
              style={styles.input}
              placeholder={t("goal_placeholder")}
              placeholderTextColor="#bbb"
              value={goal}
              onChangeText={setGoal}
            />

            {/* DURATION */}
            <Text style={styles.label}>{t("challenge_duration")}</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="30"
                placeholderTextColor="#bbb"
                keyboardType="numeric"
                value={days}
                onChangeText={setDays}
              />
              <View style={styles.unitBadge}>
                <Text style={styles.unitText}>{t("days_unit")}</Text>
              </View>
            </View>

            {/* QUICK DAYS */}
            <Text style={styles.quickLabel}>{t("quick_duration")}</Text>
            <View style={styles.quickRow}>
              {["7", "14", "21", "30", "60", "90"].map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[
                    styles.quickChip,
                    days === d && styles.quickChipActive,
                  ]}
                  onPress={() => setDays(d)}
                >
                  <Text
                    style={[
                      styles.quickChipText,
                      days === d && styles.quickChipTextActive,
                    ]}
                  >
                    {d}d
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* SAVE */}
            <TouchableOpacity
              style={[styles.button, !canSave && styles.buttonDisabled]}
              onPress={saveHabit}
              disabled={!canSave}
            >
              <Text style={styles.buttonText}>{t("create_habit_btn")}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 30 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 22,
  },

  backBtn: {
    alignSelf: "flex-start",
    marginBottom: 20,
  },

  backText: {
    fontSize: 16,
    color: "#666",
    fontWeight: "600",
  },

  selectedEmoji: {
    fontSize: 60,
    marginBottom: 8,
  },

  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#2F3A4A",
    marginBottom: 4,
  },

  subtitle: {
    fontSize: 14,
    color: "#888",
    marginBottom: 28,
  },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 22,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 10,
  },

  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },

  emojiBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F7F7F7",
    alignItems: "center",
    justifyContent: "center",
  },

  emojiBtnActive: {
    backgroundColor: "#FFE8F0",
    borderWidth: 2,
    borderColor: "#FF7A8A",
  },

  emojiOption: {
    fontSize: 22,
  },

  input: {
    flex: 1,
    backgroundColor: "#F7F7F7",
    padding: 14,
    borderRadius: 15,
    fontSize: 15,
    color: "#333",
    marginBottom: 16,
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },

  unitBadge: {
    backgroundColor: "#FFE8F0",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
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
