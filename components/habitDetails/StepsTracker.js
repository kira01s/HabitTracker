import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { Pedometer } from "expo-sensors";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

function getStartOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function StepsTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();

  const goal = parseInt(habit?.params?.steps || 10000);
  const kcalPerStep = 0.04;

  const [permission, setPermission] = useState(null); // null | "granted" | "denied"
  const [todaySteps, setTodaySteps] = useState(0);
  const [history, setHistory] = useState([]); // last 7 days [{label, steps, isToday}]
  const [completedToday, setCompletedToday] = useState(false);

  const subscriptionRef = useRef(null);
  const completedRef = useRef(false); // prevent double-complete

  // ── Load stored completion flag ────────────────────────────
  const loadStorage = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(`stepsData_${habit.name}`);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.date === TODAY) setCompletedToday(data.completed || false);
      }
    } catch (_) {}
  }, [habit.name]);

  // ── Fetch today's steps from pedometer ─────────────────────
  const refreshSteps = useCallback(async () => {
    try {
      const start = getStartOfToday();
      const { steps } = await Pedometer.getStepCountAsync(start, new Date());
      setTodaySteps(steps);

      // Auto-complete when goal reached (once per day)
      if (steps >= goal && !completedRef.current && habit.lastCompletedDate !== TODAY) {
        completedRef.current = true;
        setCompletedToday(true);
        await AsyncStorage.setItem(
          `stepsData_${habit.name}`,
          JSON.stringify({ date: TODAY, completed: true }),
        );
        await completeHabit(habit.id ?? habit.name);
      }
    } catch (_) {}
  }, [goal, habit, completeHabit]);

  // ── Fetch last 7 days history ──────────────────────────────
  const loadHistory = useCallback(async () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const start = new Date(d);
      start.setHours(0, 0, 0, 0);
      const end = new Date(d);
      end.setHours(23, 59, 59, 999);
      const label = d.toLocaleDateString("en", { weekday: "short" });
      const isToday = i === 0;
      try {
        const { steps } = await Pedometer.getStepCountAsync(start, end);
        days.push({ label, steps, isToday });
      } catch (_) {
        days.push({ label, steps: 0, isToday });
      }
    }
    setHistory(days);
  }, []);

  // ── Request permission ─────────────────────────────────────
  const requestPermission = useCallback(async () => {
    const { status } = await Pedometer.requestPermissionsAsync();
    setPermission(status);
    if (status === "granted") {
      await refreshSteps();
      await loadHistory();
      startWatcher();
    }
  }, [refreshSteps, loadHistory]);

  // ── Live watcher — calls getStepCountAsync on each step event
  const startWatcher = useCallback(() => {
    if (subscriptionRef.current) subscriptionRef.current.remove();
    subscriptionRef.current = Pedometer.watchStepCount(() => {
      refreshSteps();
    });
  }, [refreshSteps]);

  // ── On screen focus ────────────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        await loadStorage();
        const { status } = await Pedometer.getPermissionsAsync();
        if (!active) return;
        setPermission(status);
        if (status === "granted") {
          await refreshSteps();
          await loadHistory();
          startWatcher();
        }
      })();
      return () => {
        active = false;
        if (subscriptionRef.current) {
          subscriptionRef.current.remove();
          subscriptionRef.current = null;
        }
      };
    }, [loadStorage, refreshSteps, loadHistory, startWatcher]),
  );

  // ── Derived ───────────────────────────────────────────────
  const progress = Math.min(todaySteps / goal, 1);
  const percent = Math.round(progress * 100);
  const kcal = Math.round(todaySteps * kcalPerStep);
  const remaining = Math.max(goal - todaySteps, 0);
  const maxHistory = Math.max(...history.map((d) => d.steps), goal, 1);

  // ── Permission denied UI ───────────────────────────────────
  if (permission === "denied") {
    return (
      <View style={s.card}>
        <View style={s.permRow}>
          <Text style={s.permEmoji}>🚫</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.permTitle}>Motion Access Denied</Text>
            <Text style={s.permSub}>
              Enable Motion & Fitness in your phone Settings to auto-count steps.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // ── Permission prompt UI ───────────────────────────────────
  if (permission !== "granted") {
    return (
      <View style={s.card}>
        <View style={s.permRow}>
          <Text style={s.permEmoji}>👟</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.permTitle}>Auto Step Counter</Text>
            <Text style={s.permSub}>
              Allow access to Motion & Fitness so the app counts your steps automatically.
            </Text>
          </View>
        </View>
        <TouchableOpacity style={s.permBtn} onPress={requestPermission} activeOpacity={0.85}>
          <Text style={s.permBtnTxt}>Allow Step Counting</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Main UI ────────────────────────────────────────────────
  return (
    <View style={s.card}>
      {/* Hero */}
      <LinearGradient
        colors={todaySteps >= goal ? ["#10B981", "#059669"] : ["#7C3AED", "#A855F7"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <Text style={s.heroEmoji}>🚶</Text>
        <Text style={s.heroSteps}>{todaySteps.toLocaleString()}</Text>
        <Text style={s.heroLabel}>steps today</Text>
        {todaySteps >= goal && (
          <View style={s.goalBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#10B981" />
            <Text style={s.goalBadgeTxt}>Goal reached! Keep going 💪</Text>
          </View>
        )}
      </LinearGradient>

      {/* Progress bar */}
      <View style={s.progressSection}>
        <View style={s.progressBg}>
          <View
            style={[
              s.progressFill,
              {
                width: `${Math.min(percent, 100)}%`,
                backgroundColor: todaySteps >= goal ? "#10B981" : "#7C3AED",
              },
            ]}
          />
          {todaySteps >= goal && (
            <View style={s.overflowFill} />
          )}
        </View>
        <View style={s.progressRow}>
          <Text style={s.progressPct}>{percent}%</Text>
          <Text style={s.progressGoal}>
            {todaySteps >= goal
              ? `🎯 ${goal.toLocaleString()} goal ✓`
              : `${remaining.toLocaleString()} left · 🎯 ${goal.toLocaleString()}`}
          </Text>
        </View>
      </View>

      {/* Stats chips */}
      <View style={s.chipsRow}>
        <View style={s.chip}>
          <Text style={s.chipVal}>🔥 {kcal}</Text>
          <Text style={s.chipLbl}>kcal</Text>
        </View>
        <View style={s.chip}>
          <Text style={s.chipVal}>📏 {(todaySteps * 0.00075).toFixed(1)} km</Text>
          <Text style={s.chipLbl}>distance</Text>
        </View>
        <View style={s.chip}>
          <Text style={s.chipVal}>⏱ ~{Math.round(todaySteps / 100)} min</Text>
          <Text style={s.chipLbl}>active</Text>
        </View>
      </View>

      {/* 7-day chart */}
      {history.length > 0 && (
        <View style={s.chartSection}>
          <Text style={s.chartTitle}>Last 7 days</Text>
          <View style={s.chart}>
            {history.map((day, i) => {
              const barH = day.steps > 0 ? Math.max((day.steps / maxHistory) * 72, 4) : 4;
              const atGoal = day.steps >= goal;
              return (
                <View key={i} style={s.chartCol}>
                  {day.steps > 0 && (
                    <Text style={s.chartCount}>
                      {day.steps >= 1000
                        ? `${(day.steps / 1000).toFixed(1)}k`
                        : day.steps}
                    </Text>
                  )}
                  <View style={s.chartTrack}>
                    <View
                      style={[
                        s.chartBar,
                        {
                          height: barH,
                          backgroundColor: day.isToday
                            ? atGoal ? "#10B981" : "#7C3AED"
                            : atGoal ? "#6EE7B7" : "#C4B5FD",
                        },
                      ]}
                    />
                  </View>
                  <Text style={[s.chartDay, day.isToday && s.chartDayToday]}>
                    {day.label}
                  </Text>
                </View>
              );
            })}
          </View>
          {/* Goal line label */}
          <Text style={s.goalLineLabel}>
            🎯 Daily goal: {goal.toLocaleString()} steps
          </Text>
        </View>
      )}

      {/* Live indicator */}
      <View style={s.liveRow}>
        <View style={s.liveDot} />
        <Text style={s.liveTxt}>Counting automatically · updates as you walk</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 16,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },

  // ── Permission states ──
  permRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    padding: 20,
    paddingBottom: 10,
  },
  permEmoji: { fontSize: 32, marginTop: 2 },
  permTitle: { fontSize: 15, fontWeight: "800", color: "#1F2937", marginBottom: 4 },
  permSub: { fontSize: 13, color: "#6B7280", lineHeight: 19 },
  permBtn: {
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: "#7C3AED",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  permBtnTxt: { color: "white", fontWeight: "800", fontSize: 15 },

  // ── Hero ──
  hero: {
    alignItems: "center",
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  heroEmoji: { fontSize: 40, marginBottom: 6 },
  heroSteps: {
    fontSize: 56,
    fontWeight: "900",
    color: "white",
    letterSpacing: -1,
  },
  heroLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "600",
    marginTop: 2,
  },
  goalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginTop: 12,
  },
  goalBadgeTxt: { fontSize: 13, color: "white", fontWeight: "700" },

  // ── Progress ──
  progressSection: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10 },
  progressBg: {
    height: 10,
    backgroundColor: "#F3F4F6",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: { height: "100%", borderRadius: 99 },
  overflowFill: { position: "absolute", right: 0, top: 0, bottom: 0, width: 6, backgroundColor: "#10B981", borderRadius: 99 },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressPct: { fontSize: 13, fontWeight: "800", color: "#7C3AED" },
  progressGoal: { fontSize: 12, color: "#9CA3AF", fontWeight: "500" },

  // ── Chips ──
  chipsRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 18,
    paddingTop: 8,
  },
  chip: {
    flex: 1,
    backgroundColor: "#F9F5FF",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
  chipVal: { fontSize: 12, fontWeight: "700", color: "#5B21B6" },
  chipLbl: { fontSize: 10, color: "#A78BFA", marginTop: 2, fontWeight: "600" },

  // ── Chart ──
  chartSection: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 14,
  },
  chartTitle: { fontSize: 13, fontWeight: "700", color: "#6B7280", marginBottom: 10 },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 100,
    paddingTop: 18,
    paddingBottom: 4,
  },
  chartCol: { alignItems: "center", flex: 1 },
  chartTrack: { height: 72, justifyContent: "flex-end", width: "60%" },
  chartBar: { width: "100%", borderRadius: 6 },
  chartCount: { fontSize: 9, color: "#9CA3AF", marginBottom: 3, fontWeight: "600" },
  chartDay: { fontSize: 10, color: "#9CA3AF", marginTop: 5, fontWeight: "500" },
  chartDayToday: { color: "#7C3AED", fontWeight: "700" },
  goalLineLabel: {
    fontSize: 11,
    color: "#A78BFA",
    fontWeight: "600",
    marginTop: 8,
    textAlign: "center",
  },

  // ── Live indicator ──
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 20,
    paddingBottom: 14,
    paddingTop: 4,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#10B981",
  },
  liveTxt: { fontSize: 11, color: "#9CA3AF", fontWeight: "500" },
});
