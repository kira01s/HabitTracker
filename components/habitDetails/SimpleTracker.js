import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

export function SimpleTracker({ habit }) {
  const { completeHabit, uncompleteHabit } = useHabits();
  const { t } = useLanguage();
  const [status, setStatus] = useState(null);
  const storageKey = `dailySimple_${habit.name}`;

  useFocusEffect(useCallback(() => { loadData(); }, []));

  // Sync when home screen marks the habit done
  useEffect(() => {
    if (habit.lastCompletedDate === TODAY) setStatus("done");
  }, [habit.lastCompletedDate]);

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (stored) {
        const data = JSON.parse(stored);
        if (data.date === TODAY) { setStatus(data.status || null); return; }
      }
      // Reflect completion done from home screen
      if (habit.lastCompletedDate === TODAY) setStatus("done");
      else setStatus(null);
    } catch (e) {}
  };

  const handleStatus = async (newStatus) => {
    const val = status === newStatus ? null : newStatus;
    setStatus(val);
    try {
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ status: val, date: TODAY }),
      );
    } catch (e) {}
    if (val === "done" && habit.lastCompletedDate !== TODAY)
      await completeHabit(habit.id ?? habit.name);
    else if (val === null && habit.lastCompletedDate === TODAY)
      await uncompleteHabit(habit.id ?? habit.name);
  };

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("how_today")}</Text>
      <View style={styles.simpleBtns}>
        <TouchableOpacity
          style={[
            styles.simpleBtn,
            styles.simpleBtnDone,
            status === "done" && styles.simpleBtnDoneActive,
          ]}
          onPress={() => handleStatus("done")}
          activeOpacity={0.8}
        >
          <Text style={[styles.simpleBtnIcon, { color: status === "done" ? "white" : "#6EE7B7" }]}>✓</Text>
          <Text
            style={[
              styles.simpleBtnText,
              { color: status === "done" ? "white" : "#6EE7B7" },
            ]}
          >
            {t("done_btn")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.simpleBtn,
            styles.simpleBtnFail,
            status === "failed" && styles.simpleBtnFailActive,
          ]}
          onPress={() => handleStatus("failed")}
          activeOpacity={0.8}
        >
          <Text style={[styles.simpleBtnIcon, { color: status === "failed" ? "white" : "#FCA5A5" }]}>✗</Text>
          <Text
            style={[
              styles.simpleBtnText,
              { color: status === "failed" ? "white" : "#FCA5A5" },
            ]}
          >
            {t("didnt_manage")}
          </Text>
        </TouchableOpacity>
      </View>
      {status === "done" && (
        <Text style={styles.simpleMsg}>{t("amazing_streak")}</Text>
      )}
      {status === "failed" && (
        <Text style={[styles.simpleMsg, { color: "#EF4444" }]}>
          {t("ok_tomorrow")}
        </Text>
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
  simpleBtns: { flexDirection: "row", gap: 12, marginBottom: 14 },
  simpleBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 18,
    borderWidth: 2,
    gap: 6,
  },
  simpleBtnDone: { borderColor: "#A7F3D0", backgroundColor: "#F0FDF9" },
  simpleBtnDoneActive: { backgroundColor: "#34D399", borderColor: "#34D399" },
  simpleBtnFail: { borderColor: "#FECACA", backgroundColor: "#FFF8F8" },
  simpleBtnFailActive: { backgroundColor: "#F87171", borderColor: "#F87171" },
  simpleBtnIcon: { fontSize: 24, color: "white" },
  simpleBtnText: { fontSize: 15, fontWeight: "700", color: "#374151" },
  simpleMsg: {
    textAlign: "center",
    fontSize: 14,
    color: "#10B981",
    fontWeight: "500",
  },
});
