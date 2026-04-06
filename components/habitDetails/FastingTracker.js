import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

export function FastingTracker({ habit }) {
  const { completeHabit, updateHabit } = useHabits();
  const { t } = useLanguage();
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [history, setHistory] = useState([]);
  const [editingHours, setEditingHours] = useState(false);
  const [hoursInput, setHoursInput] = useState("");
  const intervalRef = useRef(null);
  const targetHours = parseFloat(habit?.params?.fastingHours || 16);
  const targetMs = targetHours * 3600 * 1000;

  useFocusEffect(
    useCallback(() => {
      loadData();
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }, []),
  );

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setElapsed(Date.now() - startTime);
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, startTime]);

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`fasting_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.startTime && data.isRunning) {
        setStartTime(data.startTime);
        setElapsed(Date.now() - data.startTime);
        setIsRunning(true);
      }
      if (data.history) setHistory(data.history);
    } catch (e) {}
  };

  const saveData = async (update) => {
    try {
      const stored = await AsyncStorage.getItem(`fasting_${habit.name}`);
      const existing = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem(
        `fasting_${habit.name}`,
        JSON.stringify({ ...existing, ...update }),
      );
    } catch (e) {}
  };

  const handleStart = async () => {
    const now = Date.now();
    setStartTime(now);
    setElapsed(0);
    setIsRunning(true);
    await saveData({ startTime: now, isRunning: true });
  };

  const handleStop = async () => {
    setIsRunning(false);
    const durationMs = elapsed;
    const durationH = (durationMs / 3600000).toFixed(1);
    const entry = { date: TODAY, durationH: parseFloat(durationH), startTime };
    const newHistory = [entry, ...history].slice(0, 7);
    setHistory(newHistory);
    setElapsed(0);
    setStartTime(null);
    await saveData({ startTime: null, isRunning: false, history: newHistory });
    if (durationMs >= targetMs && habit.lastCompletedDate !== TODAY) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const formatTime = (ms) => {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const progress = Math.min(elapsed / targetMs, 1);
  const percent = Math.round(progress * 100);
  const isGoalReached = elapsed >= targetMs;

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("fasting_timer")}</Text>
      <View style={styles.fastingGoalRow}>
        <Ionicons name="time-outline" size={16} color="#7C3AED" />
        {editingHours ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <TextInput
              style={styles.paramInput}
              value={hoursInput}
              onChangeText={setHoursInput}
              keyboardType="numeric"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={async () => {
                const h = parseFloat(hoursInput);
                if (!isNaN(h) && h > 0) {
                  await updateHabit(habit.id ?? habit.name, {
                    params: { ...habit.params, fastingHours: String(h) },
                  });
                }
                setEditingHours(false);
              }}
              onBlur={async () => {
                const h = parseFloat(hoursInput);
                if (!isNaN(h) && h > 0) {
                  await updateHabit(habit.id ?? habit.name, {
                    params: { ...habit.params, fastingHours: String(h) },
                  });
                }
                setEditingHours(false);
              }}
            />
            <Text style={styles.fastingGoalText}>h fasting goal</Text>
          </View>
        ) : (
          <TouchableOpacity onPress={() => { setHoursInput(String(targetHours)); setEditingHours(true); }}>
            <Text style={styles.fastingGoalText}>
              {t("fasting_goal").replace("{{h}}", targetHours)} ✎
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Timer display */}
      <View
        style={[
          styles.fastingTimerBox,
          isRunning && styles.fastingTimerBoxActive,
        ]}
      >
        <Text
          style={[styles.fastingTimer, isRunning && styles.fastingTimerActive]}
        >
          {formatTime(elapsed)}
        </Text>
        {isGoalReached && (
          <Text style={styles.fastingGoalReached}>{t("goal_reached")}</Text>
        )}
      </View>

      {/* Progress bar */}
      <View style={styles.fastingBarBg}>
        <View
          style={[
            styles.fastingBarFill,
            {
              width: `${percent}%`,
              backgroundColor: isGoalReached ? "#10B981" : "#7C3AED",
            },
          ]}
        />
      </View>
      <Text style={styles.fastingPercent}>
        {percent}% {t("of_hours").replace("{{h}}", targetHours)}
      </Text>

      {/* Start / Stop button */}
      <TouchableOpacity
        style={[styles.fastingBtn, isRunning && styles.fastingBtnStop]}
        onPress={isRunning ? handleStop : handleStart}
        activeOpacity={0.85}
      >
        <Ionicons
          name={isRunning ? "stop-circle" : "play-circle"}
          size={24}
          color="white"
        />
        <Text style={styles.fastingBtnText}>
          {isRunning ? t("stop_fast") : t("start_fast")}
        </Text>
      </TouchableOpacity>

      {/* History */}
      {history.length > 0 && (
        <View style={styles.fastingHistory}>
          <Text style={styles.fastingHistoryTitle}>{t("recent_fasts")}</Text>
          {history.slice(0, 5).map((entry, i) => (
            <View key={i} style={styles.fastingHistoryRow}>
              <Text style={styles.fastingHistoryDate}>{entry.date}</Text>
              <Text
                style={[
                  styles.fastingHistoryDur,
                  {
                    color:
                      entry.durationH >= targetHours ? "#10B981" : "#F59E0B",
                  },
                ]}
              >
                {entry.durationH}h {entry.durationH >= targetHours ? "✓" : ""}
              </Text>
            </View>
          ))}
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
  paramInput: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    borderBottomWidth: 1.5,
    borderBottomColor: "#7C3AED",
    minWidth: 60,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  fastingGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  fastingGoalText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  fastingTimerBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  fastingTimerBoxActive: { backgroundColor: "#F5F3FF", borderColor: "#A78BFA" },
  fastingTimer: {
    fontSize: 44,
    fontWeight: "800",
    color: "#374151",
    fontVariant: ["tabular-nums"],
  },
  fastingTimerActive: { color: "#6D28D9" },
  fastingGoalReached: {
    fontSize: 14,
    color: "#10B981",
    fontWeight: "700",
    marginTop: 6,
  },
  fastingBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#EDE9FE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  fastingBarFill: { height: "100%", borderRadius: 99 },
  fastingPercent: {
    fontSize: 12,
    color: "#A78BFA",
    fontWeight: "600",
    marginBottom: 16,
    textAlign: "right",
  },
  fastingBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#7C3AED",
    borderRadius: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  fastingBtnStop: { backgroundColor: "#EF4444" },
  fastingBtnText: { color: "white", fontSize: 16, fontWeight: "700" },
  fastingHistory: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 14,
  },
  fastingHistoryTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  fastingHistoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  fastingHistoryDate: { fontSize: 12, color: "#9CA3AF" },
  fastingHistoryDur: { fontSize: 13, fontWeight: "700" },
});
