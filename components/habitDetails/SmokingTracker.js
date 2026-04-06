import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

function usePulse() {
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.88,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 130,
        useNativeDriver: true,
      }),
    ]).start();
  };
  return { scale, pulse };
}

export function SmokingTracker({ habit }) {
  const { addCigarette, removeCigarette } = useHabits();
  const { t } = useLanguage();
  const [todayCount, setTodayCount] = useState(0);
  const [history, setHistory] = useState({});
  const { scale, pulse } = usePulse();

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem("smokingData");
      const data = stored ? JSON.parse(stored) : {};
      setHistory(data);
      // ia maximul dintre smokingData și cigarettesToday din home
      const fromStorage = data[TODAY] ?? 0;
      const fromHome = habit?.cigarettesDate === TODAY ? habit?.cigarettesToday || 0 : 0;
      setTodayCount(Math.max(fromStorage, fromHome));
    } catch (e) {}
  };

  const saveData = async (newHistory) => {
    try {
      await AsyncStorage.setItem("smokingData", JSON.stringify(newHistory));
    } catch (e) {}
  };

  const handleAdd = async () => {
    pulse();
    const newCount = todayCount + 1;
    setTodayCount(newCount);
    const newHistory = { ...history, [TODAY]: newCount };
    setHistory(newHistory);
    await saveData(newHistory);
    await addCigarette(habit.id ?? habit.name);
  };

  const handleUndo = async () => {
    if (todayCount === 0) return;
    const newCount = todayCount - 1;
    setTodayCount(newCount);
    const newHistory = { ...history, [TODAY]: newCount };
    setHistory(newHistory);
    await saveData(newHistory);
    await removeCigarette(habit.id ?? habit.name);
  };

  const targetPerDay = parseInt(habit?.params?.cigarettesPerDay || 0);
  const smokeFree = todayCount === 0;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    return {
      key,
      label: d.toLocaleDateString("en", { weekday: "short" }),
      count: history[key] ?? null,
      isToday: key === TODAY,
    };
  });
  const maxCount = Math.max(...weekDays.map((d) => d.count || 0), 1);

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>{t("cigarettes_today")}</Text>
      <View
        style={[
          styles.smokingStatus,
          { borderColor: smokeFree ? "#10B981" : "#EF4444" },
        ]}
      >
        <Text
          style={[
            styles.smokingStatusText,
            { color: smokeFree ? "#10B981" : "#EF4444" },
          ]}
        >
          {smokeFree
            ? t("smoke_free")
            : `${todayCount} ${todayCount !== 1 ? t("cigarettes_smoked") : t("cigarette") + " smoked"}`}
        </Text>
      </View>
      <View style={styles.smokingRow}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <TouchableOpacity
            style={styles.smokingAddBtn}
            onPress={handleAdd}
            activeOpacity={0.8}
          >
            <Text style={styles.smokingAddIcon}>🚬</Text>
            <Text style={styles.smokingAddText}>{t("add_btn")}</Text>
          </TouchableOpacity>
        </Animated.View>
        <Text style={styles.smokingCount}>{todayCount}</Text>
        <TouchableOpacity
          style={[styles.smokingUndoBtn, todayCount === 0 && { opacity: 0.3 }]}
          onPress={handleUndo}
          disabled={todayCount === 0}
        >
          <Ionicons name="arrow-undo" size={18} color="#6B7280" />
          <Text style={styles.smokingUndoText}>{t("undo")}</Text>
        </TouchableOpacity>
      </View>
      {targetPerDay > 0 && (
        <Text style={styles.targetText}>
          {t("target_max").replace("{{n}}", targetPerDay)} ·{" "}
          <Text
            style={{
              color: todayCount <= targetPerDay ? "#10B981" : "#EF4444",
              fontWeight: "700",
            }}
          >
            {todayCount <= targetPerDay ? t("on_track") : t("over_target")}
          </Text>
        </Text>
      )}
      <Text style={styles.weekLabel}>{t("week_label")}</Text>
      <View style={styles.weekRow}>
        {weekDays.map((day, i) => {
          const barH = day.count ? Math.max((day.count / maxCount) * 50, 6) : 4;
          return (
            <View key={i} style={styles.weekCol}>
              {day.count !== null && (
                <Text style={styles.weekCount}>{day.count}</Text>
              )}
              <View style={styles.weekBarTrack}>
                <View
                  style={[
                    styles.weekBar,
                    {
                      height: barH,
                      backgroundColor: day.isToday
                        ? "#EF4444"
                        : day.count === 0
                          ? "#34D399"
                          : "#FCA5A5",
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.weekDay,
                  day.isToday && { color: "#EF4444", fontWeight: "700" },
                ]}
              >
                {day.label}
              </Text>
            </View>
          );
        })}
      </View>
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
  smokingStatus: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 20,
  },
  smokingStatusText: { fontSize: 14, fontWeight: "700" },
  smokingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 8,
  },
  smokingAddBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEF2F2",
    borderWidth: 2,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  smokingAddIcon: { fontSize: 24, marginBottom: 2 },
  smokingAddText: { fontSize: 11, color: "#EF4444", fontWeight: "700" },
  smokingCount: { fontSize: 48, fontWeight: "800", color: "#1F2937" },
  smokingUndoBtn: { alignItems: "center", gap: 3, width: 52 },
  smokingUndoText: { fontSize: 11, color: "#6B7280", fontWeight: "600" },
  targetText: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 16,
  },
  weekLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 8,
  },
  weekCol: { alignItems: "center", flex: 1 },
  weekBarTrack: { height: 50, justifyContent: "flex-end", width: "55%" },
  weekBar: { width: "100%", borderRadius: 4 },
  weekCount: { fontSize: 10, color: "#6B7280", marginBottom: 2 },
  weekDay: { fontSize: 10, color: "#9CA3AF", marginTop: 4 },
});
