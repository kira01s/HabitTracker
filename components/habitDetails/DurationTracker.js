import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

export function DurationTracker({ habit, paramDef }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [done, setDone] = useState(false);
  const storageKey = `dailyDone_${habit.name}`;
  const target = habit?.params?.[paramDef.key];
  const unit = paramDef.unit || "";

  useFocusEffect(useCallback(() => { loadData(); }, []));

  // Sync when home screen marks the habit done
  useEffect(() => {
    if (habit.lastCompletedDate === TODAY) setDone(true);
  }, [habit.lastCompletedDate]);

  const loadData = async () => {
    // If already marked done from the home screen, trust that
    if (habit.lastCompletedDate === TODAY) {
      setDone(true);
      return;
    }
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (!stored) { setDone(false); return; }
      const data = JSON.parse(stored);
      setDone(data.date === TODAY ? (data.done || false) : false);
    } catch (e) {}
  };

  const handleDone = async () => {
    const newDone = !done;
    setDone(newDone);
    try {
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ done: newDone, date: TODAY }),
      );
    } catch (e) {}
    if (newDone && habit.lastCompletedDate !== TODAY)
      await completeHabit(habit.id ?? habit.name);
  };

  const fmtTarget = (() => {
    const val = parseInt(target) || 0;
    const isTimeBased = !paramDef.unit || ["min", "hrs", "h"].includes(paramDef.unit);
    if (!isTimeBased) return `${val} ${paramDef.unit}`;
    if (val < 60) return `${val} min`;
    const h = Math.floor(val / 60);
    const rem = val % 60;
    return rem === 0 ? `${h}h` : `${h}h ${rem}min`;
  })();

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("today_session")}</Text>
      {target && (
        <View style={styles.durationGoalRow}>
          <Ionicons name="time-outline" size={18} color="#7C3AED" />
          <Text style={styles.durationGoalText}>
            Goal: {fmtTarget}
          </Text>
        </View>
      )}
      <TouchableOpacity
        style={[styles.doneBtn, done && styles.doneBtnActive]}
        onPress={handleDone}
        activeOpacity={0.8}
      >
        <Ionicons
          name={done ? "checkmark-circle" : "ellipse-outline"}
          size={26}
          color={done ? "white" : "#7C3AED"}
        />
        <Text style={[styles.doneBtnText, done && styles.doneBtnTextActive]}>
          {done ? t("done_today") : t("mark_done")}
        </Text>
      </TouchableOpacity>
      {done && (
        <Text style={styles.doneSubtext}>{t("great_job")}</Text>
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
  durationGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    alignSelf: "flex-start",
  },
  durationGoalText: { fontSize: 14, color: "#7C3AED", fontWeight: "600" },
  doneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 2,
    borderColor: "#A855F7",
    borderRadius: 18,
    paddingVertical: 16,
    backgroundColor: "white",
  },
  doneBtnActive: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  doneBtnText: { fontSize: 17, fontWeight: "700", color: "#7C3AED" },
  doneBtnTextActive: { color: "white" },
  doneSubtext: {
    textAlign: "center",
    fontSize: 13,
    color: "#10B981",
    marginTop: 12,
    fontWeight: "500",
  },
});
