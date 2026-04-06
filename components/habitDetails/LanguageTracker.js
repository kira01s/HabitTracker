import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

export function LanguageTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [languages, setLanguages] = useState([]);
  const [newLang, setNewLang] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const targetMinutes = parseInt(habit?.params?.minutes || 20);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`languages_${habit.name}`);
      if (stored) {
        setLanguages(JSON.parse(stored));
        return;
      }
      // Auto-populate from habit params on first open
      const langName = habit.params?.languageName;
      if (langName) {
        const initial = [{
          id: Date.now().toString(),
          name: langName,
          streak: 0,
          todayMinutes: 0,
          todayDate: "",
          lastStudied: "",
        }];
        setLanguages(initial);
        await AsyncStorage.setItem(`languages_${habit.name}`, JSON.stringify(initial));
      }
    } catch (e) {}
  };

  const saveData = async (langs) => {
    try {
      await AsyncStorage.setItem(
        `languages_${habit.name}`,
        JSON.stringify(langs),
      );
    } catch (e) {}
  };

  const addLanguage = async () => {
    if (!newLang.trim()) return;
    const lang = {
      id: Date.now().toString(),
      name: newLang.trim(),
      emoji: "🌍",
      todayMinutes: 0,
      todayDate: "",
      streak: 0,
      lastStudied: "",
    };
    const newLangs = [...languages, lang];
    setLanguages(newLangs);
    await saveData(newLangs);
    setNewLang("");
    setShowAdd(false);
  };

  const addMinutes = async (id, amount) => {
    const newLangs = languages.map((l) => {
      if (l.id !== id) return l;
      const todayMins =
        l.todayDate === TODAY ? (l.todayMinutes || 0) + amount : amount;
      const streak =
        l.lastStudied === new Date(Date.now() - 86400000).toDateString() ||
        l.lastStudied === TODAY
          ? l.streak
          : 0;
      const newStreak = l.todayDate !== TODAY ? streak + 1 : l.streak;
      return {
        ...l,
        todayMinutes: todayMins,
        todayDate: TODAY,
        streak: newStreak,
        lastStudied: TODAY,
      };
    });
    setLanguages(newLangs);
    await saveData(newLangs);
    const totalToday = newLangs.reduce(
      (sum, l) => sum + (l.todayDate === TODAY ? l.todayMinutes : 0),
      0,
    );
    if (totalToday >= targetMinutes && habit.lastCompletedDate !== TODAY) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const removeLanguage = async (id) => {
    Alert.alert(t("remove_language_title"), t("remove_language_confirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("remove"),
        style: "destructive",
        onPress: async () => {
          const newLangs = languages.filter((l) => l.id !== id);
          setLanguages(newLangs);
          await saveData(newLangs);
        },
      },
    ]);
  };

  const LANG_EMOJIS = {
    spanish: "🇪🇸",
    french: "🇫🇷",
    german: "🇩🇪",
    italian: "🇮🇹",
    portuguese: "🇵🇹",
    japanese: "🇯🇵",
    chinese: "🇨🇳",
    korean: "🇰🇷",
    arabic: "🇸🇦",
    russian: "🇷🇺",
    romanian: "🇷🇴",
    english: "🇬🇧",
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("languages_title")}</Text>
      <Text style={styles.langGoal}>{t("lang_goal").replace("{{n}}", targetMinutes)}</Text>

      {languages.map((lang) => {
        const todayMins = lang.todayDate === TODAY ? lang.todayMinutes : 0;
        const progress = Math.min(todayMins / targetMinutes, 1);
        const emoji = LANG_EMOJIS[lang.name.toLowerCase()] || "🌍";
        return (
          <View key={lang.id} style={styles.langCard}>
            <View style={styles.langHeader}>
              <Text style={styles.langEmoji}>{emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.langName}>{lang.name}</Text>
                <Text style={styles.langStreak}>
                  🔥 {lang.streak} {t("day_streak")}
                </Text>
              </View>
              <Text style={styles.langMinutes}>{todayMins} {t("min_today")}</Text>
              <TouchableOpacity
                onPress={() => removeLanguage(lang.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={18}
                  color="#D1D5DB"
                />
              </TouchableOpacity>
            </View>
            <View style={styles.langBar}>
              <View
                style={[styles.langBarFill, { width: `${progress * 100}%` }]}
              />
            </View>
            <View style={styles.langBtns}>
              {[10, 15, 20, 30].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.langBtn}
                  onPress={() => addMinutes(lang.id, m)}
                >
                  <Text style={styles.langBtnText}>+{m}m</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      })}

      <TouchableOpacity
        style={styles.addLangBtn}
        onPress={() => setShowAdd(!showAdd)}
      >
        <Ionicons
          name={showAdd ? "chevron-up" : "add-circle-outline"}
          size={18}
          color="#7C3AED"
        />
        <Text style={styles.addLangBtnText}>
          {showAdd ? t("cancel_btn") : t("add_language")}
        </Text>
      </TouchableOpacity>

      {showAdd && (
        <View style={styles.addLangForm}>
          <TextInput
            style={styles.langInput}
            placeholder={t("lang_placeholder")}
            placeholderTextColor="#bbb"
            value={newLang}
            onChangeText={setNewLang}
          />
          <TouchableOpacity style={styles.addLangSave} onPress={addLanguage}>
            <Text style={styles.addLangSaveText}>{t("add")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  trackerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },
  langGoal: { fontSize: 13, color: "#9CA3AF", marginBottom: 14 },
  langCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  langHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  langEmoji: { fontSize: 24 },
  langName: { fontSize: 15, fontWeight: "700", color: "#1F2937" },
  langStreak: { fontSize: 11, color: "#9CA3AF" },
  langMinutes: { fontSize: 13, fontWeight: "700", color: "#7C3AED" },
  langBar: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 10,
  },
  langBarFill: { height: "100%", backgroundColor: "#A855F7", borderRadius: 99 },
  langBtns: { flexDirection: "row", gap: 6 },
  langBtn: {
    flex: 1,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  langBtnText: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  addLangBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 4,
  },
  addLangBtnText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  addLangForm: { flexDirection: "row", gap: 8, marginTop: 10 },
  langInput: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  addLangSave: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  addLangSaveText: { color: "white", fontWeight: "700", fontSize: 14 },
});
