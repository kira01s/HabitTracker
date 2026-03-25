import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

import { Svg, Rect, Text as SvgText, G } from "react-native-svg";

import { useHabits } from "../context/HabitContext";
import { habits as ALL_HABITS } from "../data/habits";
import { useLanguage } from "../context/LanguageContext";
import BirthdatePicker from "../components/BirthdatePicker";
import { scheduleHabitReminder, cancelHabitReminder } from "../utils/habitNotifications";
import {
  getCalorieAdjustment,
  getCyclePhase,
  getMoodInfo,
  getPhaseAdvice,
} from "../utils/cycleCalculations";

const TODAY = new Date().toDateString();
const CUP_ML = 250;

// ─────────────────────────────────────────────────────────────
// Notes History Card
// ─────────────────────────────────────────────────────────────
function NotesHistory({ habit }) {
  const { t } = useLanguage();
  const [notes, setNotes] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        try {
          const key = `habit_notes_${habit.id ?? habit.name}`;
          const raw = await AsyncStorage.getItem(key);
          setNotes(raw ? JSON.parse(raw) : []);
        } catch (_) {}
      };
      load();
    }, [habit.id, habit.name]),
  );

  if (notes.length === 0) return null;

  return (
    <View style={notesStyle.card}>
      <Text style={notesStyle.title}>{t("journal_title")}</Text>
      {notes.slice(0, 7).map((entry, i) => (
        <View key={i} style={[notesStyle.entry, i < notes.length - 1 && notesStyle.entryBorder]}>
          <Text style={notesStyle.date}>{entry.date}</Text>
          <Text style={notesStyle.note}>{entry.note}</Text>
        </View>
      ))}
      {notes.length > 7 && (
        <Text style={notesStyle.more}>{t("more_entries", { n: notes.length - 7 })}</Text>
      )}
    </View>
  );
}

const notesStyle = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },
  entry: {
    paddingVertical: 12,
  },
  entryBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  date: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  note: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
  },
  more: {
    fontSize: 12,
    color: "#A78BFA",
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
  },
});

// ─────────────────────────────────────────────────────────────
// Weekly Stats Card — 7-day bar chart + 30-day success rate
// ─────────────────────────────────────────────────────────────
function WeeklyStatsCard({ habit }) {
  const { t } = useLanguage();
  const [log, setLog] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        try {
          const key = `habit_log_${habit.id ?? habit.name}`;
          const raw = await AsyncStorage.getItem(key);
          const stored = raw ? JSON.parse(raw) : [];
          // Also inject today if habit was completed today (for habits completed before this feature)
          const today = new Date().toDateString();
          const merged =
            habit.lastCompletedDate === today && !stored.includes(today)
              ? [...stored, today]
              : stored;
          setLog(merged);
        } catch (_) {}
      };
      load();
    }, [habit.id, habit.name, habit.lastCompletedDate]),
  );

  // Build last 7 days array
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    return {
      key,
      label: d.toLocaleDateString("en", { weekday: "short" }),
      done: log.includes(key),
      isToday: key === new Date().toDateString(),
    };
  });

  // 30-day success rate
  const rate30 = (() => {
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      if (log.includes(d.toDateString())) count++;
    }
    const total = Math.min(log.length > 0 ? 30 : 0, 30);
    if (total === 0) return null;
    return Math.round((count / 30) * 100);
  })();

  const doneThisWeek = days.filter((d) => d.done).length;

  if (log.length === 0 && habit.lastCompletedDate !== new Date().toDateString()) {
    return null; // Nu afisa daca nu exista date inca
  }

  return (
    <View style={statsCardStyles.card}>
      <View style={statsCardStyles.header}>
        <Text style={statsCardStyles.title}>{t("weekly_progress")}</Text>
        {rate30 !== null && (
          <View style={statsCardStyles.rateBadge}>
            <Text style={statsCardStyles.rateText}>{t("this_month_pct", { n: rate30 })}</Text>
          </View>
        )}
      </View>

      <View style={statsCardStyles.barsRow}>
        {days.map((day, i) => (
          <View key={i} style={statsCardStyles.barCol}>
            <View style={statsCardStyles.barTrack}>
              <View
                style={[
                  statsCardStyles.barFill,
                  {
                    height: day.done ? "100%" : 4,
                    backgroundColor: day.done
                      ? day.isToday
                        ? "#7C3AED"
                        : "#10B981"
                      : "#E5E7EB",
                  },
                ]}
              />
            </View>
            <Text
              style={[
                statsCardStyles.dayLabel,
                day.isToday && statsCardStyles.dayLabelToday,
                day.done && statsCardStyles.dayLabelDone,
              ]}
            >
              {day.label}
            </Text>
            <Text style={statsCardStyles.dayDot}>{day.done ? "✓" : "·"}</Text>
          </View>
        ))}
      </View>

      <View style={statsCardStyles.footer}>
        <Text style={statsCardStyles.footerText}>
          {t("days_this_week", { n: doneThisWeek })}
          {doneThisWeek === 7 ? " 🔥" : doneThisWeek >= 5 ? " 💪" : ""}
        </Text>
      </View>
    </View>
  );
}

const statsCardStyles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
  },
  rateBadge: {
    backgroundColor: "#F3E8FF",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rateText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
  },
  barsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 12,
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  barTrack: {
    width: "70%",
    height: 52,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    borderRadius: 8,
  },
  dayLabel: {
    fontSize: 10,
    color: "#9CA3AF",
    fontWeight: "600",
  },
  dayLabelToday: {
    color: "#7C3AED",
    fontWeight: "800",
  },
  dayLabelDone: {
    color: "#374151",
  },
  dayDot: {
    fontSize: 10,
    color: "#10B981",
    fontWeight: "700",
    height: 14,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 12,
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "600",
  },
});

// ─────────────────────────────────────────────────────────────
// Monthly Progress Chart — 30-day SVG bar chart
// ─────────────────────────────────────────────────────────────
function MonthlyProgressChart({ habit }) {
  const [log, setLog] = useState([]);
  const [chartWidth, setChartWidth] = useState(320);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        try {
          const key = `habit_log_${habit.id ?? habit.name}`;
          const raw = await AsyncStorage.getItem(key);
          const stored = raw ? JSON.parse(raw) : [];
          const today = new Date().toDateString();
          const merged =
            habit.lastCompletedDate === today && !stored.includes(today)
              ? [...stored, today]
              : stored;
          setLog(merged);
        } catch (_) {}
      };
      load();
    }, [habit.id, habit.name, habit.lastCompletedDate]),
  );

  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    return {
      date: d,
      done: log.includes(d.toDateString()),
      isToday: i === 29,
    };
  });

  const doneCount = days.filter(d => d.done).length;

  let bestStreak = 0, cur = 0;
  for (const d of days) {
    if (d.done) { cur++; if (cur > bestStreak) bestStreak = cur; }
    else cur = 0;
  }

  if (log.length === 0 && habit.lastCompletedDate !== new Date().toDateString()) return null;

  const chartH = 72;
  const barMaxH = 54;
  const labelH = 18;
  const totalH = chartH + labelH;
  const BAR_COUNT = 30;
  const gap = 2.5;

  return (
    <View style={monthStyle.card}>
      <View style={monthStyle.header}>
        <Text style={monthStyle.title}>📅 30-Day History</Text>
        <View style={monthStyle.badge}>
          <Text style={monthStyle.badgeText}>{doneCount}/30 days</Text>
        </View>
      </View>

      <View onLayout={e => setChartWidth(e.nativeEvent.layout.width)}>
        <Svg width={chartWidth} height={totalH}>
          {days.map((day, i) => {
            const bw = Math.max((chartWidth - gap * (BAR_COUNT - 1)) / BAR_COUNT, 2);
            const x = i * (bw + gap);
            const barH = day.done ? barMaxH : 4;
            const y = chartH - barH;
            const fill = day.done
              ? (day.isToday ? "#7C3AED" : "#A78BFA")
              : "#EDE9FE";
            const showLabel = day.date.getDay() === 1 || i === 0;
            return (
              <G key={i}>
                <Rect x={x} y={y} width={bw} height={barH} rx={bw / 2} fill={fill} />
                {showLabel && (
                  <SvgText
                    x={x + bw / 2}
                    y={totalH - 2}
                    fontSize={8}
                    fill="#9CA3AF"
                    textAnchor="middle"
                    fontWeight="600"
                  >
                    {day.date.toLocaleDateString("en", { day: "numeric", month: "short" })}
                  </SvgText>
                )}
              </G>
            );
          })}
        </Svg>
      </View>

      <View style={monthStyle.stats}>
        <View style={monthStyle.stat}>
          <Text style={monthStyle.statVal}>{doneCount}</Text>
          <Text style={monthStyle.statLbl}>Completed</Text>
        </View>
        <View style={monthStyle.statDiv} />
        <View style={monthStyle.stat}>
          <Text style={monthStyle.statVal}>{Math.round((doneCount / 30) * 100)}%</Text>
          <Text style={monthStyle.statLbl}>Rate</Text>
        </View>
        <View style={monthStyle.statDiv} />
        <View style={monthStyle.stat}>
          <Text style={monthStyle.statVal}>{bestStreak}</Text>
          <Text style={monthStyle.statLbl}>Best streak</Text>
        </View>
      </View>
    </View>
  );
}

const monthStyle = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.09,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: { fontSize: 16, fontWeight: "700", color: "#374151" },
  badge: {
    backgroundColor: "#EDE9FE",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  stats: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  stat: { alignItems: "center" },
  statVal: { fontSize: 22, fontWeight: "800", color: "#1F2937" },
  statLbl: {
    fontSize: 10,
    color: "#9CA3AF",
    fontWeight: "600",
    marginTop: 2,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  statDiv: { width: 1, backgroundColor: "#F3F4F6" },
});

// ─────────────────────────────────────────────────────────────
// Pulse animation hook
// ─────────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────────
// Water Cup component
// ─────────────────────────────────────────────────────────────
function WaterCup({ filled, onPress, index }) {
  const scale = useRef(new Animated.Value(1)).current;
  const fill = useRef(new Animated.Value(filled ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(fill, {
      toValue: filled ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [filled]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.85,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
    onPress(index);
  };

  const fillHeight = fill.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        style={cupStyle.wrapper}
      >
        <View style={cupStyle.outer}>
          <Animated.View style={[cupStyle.fill, { height: fillHeight }]} />
          <Text style={cupStyle.emoji}>{filled ? "💧" : "🥛"}</Text>
        </View>
        <Text style={cupStyle.label}>{CUP_ML}ml</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const cupStyle = StyleSheet.create({
  wrapper: { alignItems: "center", margin: 5 },
  outer: {
    width: 52,
    height: 60,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
    borderColor: "#BFDBFE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  fill: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#60A5FA",
    opacity: 0.5,
  },
  emoji: { fontSize: 20 },
  label: { fontSize: 9, color: "#93C5FD", marginTop: 3, fontWeight: "600" },
});

// ─────────────────────────────────────────────────────────────
// Embedded Water Tracker
// ─────────────────────────────────────────────────────────────
function WaterTracker({ habit }) {
  const { addWaterCup } = useHabits();
  const { t } = useLanguage();
  const [goal, setGoal] = useState(2000);
  const [drank, setDrank] = useState(0);
  const [weight, setWeight] = useState("");
  const [showCalc, setShowCalc] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      // waterGoal is always the source of truth — never override with stale waterData.goal
      const savedGoal = await AsyncStorage.getItem("waterGoal");
      if (savedGoal) setGoal(Number(savedGoal));
      const stored = await AsyncStorage.getItem("waterData");
      if (stored) {
        const data = JSON.parse(stored);
        if (data.date === TODAY) {
          const fromHome = habit?.waterDate === TODAY ? habit?.waterTodayMl || 0 : 0;
          setDrank(Math.max(data.drank || 0, fromHome));
        } else {
          const fromHome = habit?.waterDate === TODAY ? habit?.waterTodayMl || 0 : 0;
          setDrank(fromHome);
        }
      } else {
        const fromHome = habit?.waterDate === TODAY ? habit?.waterTodayMl || 0 : 0;
        setDrank(fromHome);
      }
    } catch (e) {}
  };

  const saveWater = async (newDrank, newGoal) => {
    const g = newGoal ?? goal;
    try {
      await AsyncStorage.setItem(
        "waterData",
        JSON.stringify({ goal: g, drank: newDrank, date: TODAY }),
      );
    } catch (e) {}
  };

  const handleCupPress = async (cupIndex) => {
    const currentFilled = Math.floor(drank / CUP_ML);
    let newDrank =
      cupIndex < currentFilled ? cupIndex * CUP_ML : (cupIndex + 1) * CUP_ML;
    setDrank(newDrank);
    await saveWater(newDrank);
    const diff = newDrank - drank;
    if (diff > 0) await addWaterCup(habit.id ?? habit.name, diff);
  };

  const handleQuickAdd = async (ml) => {
    const newDrank = drank + ml;
    setDrank(newDrank);
    await saveWater(newDrank);
    await addWaterCup(habit.id ?? habit.name, ml);
  };

  const calculateGoal = async () => {
    const kg = parseFloat(weight);
    if (!kg) return;
    const newGoal = Math.round(kg * 35);
    setGoal(newGoal);
    setDrank(0);
    await AsyncStorage.setItem("waterGoal", newGoal.toString());
    await saveWater(0, newGoal);
    setShowCalc(false);
    setWeight("");
  };

  const goalCups = Math.ceil(goal / CUP_ML);
  const drankCups = Math.floor(drank / CUP_ML);
  const totalCups = Math.max(goalCups, drankCups);
  const percent = Math.round((drank / goal) * 100);
  const overGoal = drank > goal;

  return (
    <View style={styles.trackerCard}>
      {/* Myth banner + calculator — sus, înainte de hydration */}
      <View style={styles.mythBanner}>
        <Text style={styles.mythText}>{t("water_myth")}</Text>
      </View>
      <TouchableOpacity
        style={styles.calcToggle}
        onPress={() => setShowCalc(!showCalc)}
      >
        <Ionicons name="calculator-outline" size={16} color="#2563EB" />
        <Text style={styles.calcToggleText}>
          {showCalc ? t("hide_calculator") : t("calculate_goal")}
        </Text>
        <Ionicons
          name={showCalc ? "chevron-up" : "chevron-down"}
          size={14}
          color="#2563EB"
        />
      </TouchableOpacity>
      {showCalc && (
        <View style={styles.calcBox}>
          <Text style={styles.calcLabel}>{t("your_weight_kg")}</Text>
          <View style={styles.calcRow}>
            <TextInput
              style={styles.calcInput}
              keyboardType="numeric"
              placeholder="e.g. 65"
              placeholderTextColor="#bbb"
              value={weight}
              onChangeText={setWeight}
            />
            <TouchableOpacity style={styles.calcBtn} onPress={calculateGoal}>
              <Text style={styles.calcBtnText}>{t("calculate")}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.calcHint}>{t("formula_water")}</Text>
        </View>
      )}

      {/* Separator */}
      <View style={styles.divider} />

      <Text style={styles.trackerTitle}>{t("hydration_today")}</Text>
      <View style={styles.waterProgressRow}>
        <Text style={styles.waterDrank}>
          {drank} ml
          {overGoal && <Text style={styles.overGoalText}>{t("over_goal")}</Text>}
        </Text>
        <Text style={styles.waterGoalText}>goal: {goal} ml</Text>
      </View>
      <View style={styles.barBgBlue}>
        <View
          style={[styles.barFillBlue, { width: `${Math.min(percent, 100)}%` }]}
        />
      </View>
      <Text style={styles.percentText}>{percent}%</Text>
      <View style={styles.cupsGrid}>
        {Array.from({ length: totalCups }).map((_, i) => (
          <WaterCup
            key={i}
            index={i}
            filled={i < drankCups}
            onPress={handleCupPress}
          />
        ))}
      </View>
      <Text style={styles.cupsHint}>{t("tap_cup")}</Text>
      <View style={styles.quickRow}>
        {[200, 330, 500, 750].map((ml) => (
          <TouchableOpacity
            key={ml}
            style={styles.quickBtn}
            onPress={() => handleQuickAdd(ml)}
          >
            <Text style={styles.quickBtnText}>+{ml}ml</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Embedded Quit Smoking Tracker
// ─────────────────────────────────────────────────────────────
function SmokingTracker({ habit }) {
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

// ─────────────────────────────────────────────────────────────
// Fasting Tracker — start/stop timer
// ─────────────────────────────────────────────────────────────
function FastingTracker({ habit }) {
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

// ─────────────────────────────────────────────────────────────
// Tasks Tracker — plan the day with priority + deadline
// ─────────────────────────────────────────────────────────────
function TasksTracker({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");
  const [priority, setPriority] = useState("medium");
  const [deadline, setDeadline] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`tasks_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      // Keep today's tasks + future deadlines
      setTasks(data.tasks || []);
    } catch (e) {}
  };

  const saveData = async (newTasks) => {
    try {
      await AsyncStorage.setItem(
        `tasks_${habit.name}`,
        JSON.stringify({ tasks: newTasks }),
      );
    } catch (e) {}
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    const task = {
      id: Date.now().toString(),
      text: newTask.trim(),
      priority,
      deadline: deadline.trim(),
      done: false,
      createdAt: TODAY,
    };
    const newTasks = [task, ...tasks];
    setTasks(newTasks);
    await saveData(newTasks);
    setNewTask("");
    setDeadline("");
    setPriority("medium");
    setShowAdd(false);
  };

  const toggleTask = async (id) => {
    const newTasks = tasks.map((t) =>
      t.id === id ? { ...t, done: !t.done } : t,
    );
    setTasks(newTasks);
    await saveData(newTasks);
    const allDone = newTasks
      .filter((t) => t.createdAt === TODAY)
      .every((t) => t.done);
    if (
      allDone &&
      newTasks.filter((t) => t.createdAt === TODAY).length > 0 &&
      habit.lastCompletedDate !== TODAY
    ) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const deleteTask = async (id) => {
    const newTasks = tasks.filter((t) => t.id !== id);
    setTasks(newTasks);
    await saveData(newTasks);
  };

  const PRIORITY_COLORS = {
    high: "#EF4444",
    medium: "#F59E0B",
    low: "#10B981",
  };
  const PRIORITY_LABELS = { high: t("priority_high"), medium: t("priority_medium"), low: t("priority_low") };

  const todayTasks = tasks.filter((t) => t.createdAt === TODAY);
  const doneTodayCount = todayTasks.filter((t) => t.done).length;

  return (
    <View style={styles.trackerCard}>
      <View style={styles.tasksHeader}>
        <Text style={styles.trackerTitle}>{t("todays_tasks")}</Text>
        <Text style={styles.tasksProgress}>
          {doneTodayCount}/{todayTasks.length} {t("tasks_done")}
        </Text>
      </View>

      {/* Add task button */}
      <TouchableOpacity
        style={styles.addTaskBtn}
        onPress={() => setShowAdd(!showAdd)}
      >
        <Ionicons
          name={showAdd ? "chevron-up" : "add-circle-outline"}
          size={20}
          color="#7C3AED"
        />
        <Text style={styles.addTaskBtnText}>
          {showAdd ? t("cancel_btn") : t("add_task")}
        </Text>
      </TouchableOpacity>

      {showAdd && (
        <View style={styles.addTaskForm}>
          <TextInput
            style={styles.taskInput}
            placeholder={t("task_placeholder")}
            placeholderTextColor="#bbb"
            value={newTask}
            onChangeText={setNewTask}
          />
          {/* Priority selector */}
          <View style={styles.priorityRow}>
            {["high", "medium", "low"].map((p) => (
              <TouchableOpacity
                key={p}
                style={[
                  styles.priorityChip,
                  {
                    borderColor: PRIORITY_COLORS[p],
                    backgroundColor:
                      priority === p ? PRIORITY_COLORS[p] : "white",
                  },
                ]}
                onPress={() => setPriority(p)}
              >
                <Text
                  style={[
                    styles.priorityChipText,
                    { color: priority === p ? "white" : PRIORITY_COLORS[p] },
                  ]}
                >
                  {PRIORITY_LABELS[p]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {/* Deadline */}
          <TextInput
            style={styles.deadlineInput}
            placeholder={t("deadline_placeholder")}
            placeholderTextColor="#bbb"
            value={deadline}
            onChangeText={setDeadline}
          />
          <TouchableOpacity style={styles.saveTaskBtn} onPress={addTask}>
            <Text style={styles.saveTaskBtnText}>{t("add_task")}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Task list */}
      {tasks.length === 0 ? (
        <Text style={styles.tasksEmpty}>
          {t("no_tasks")}
        </Text>
      ) : (
        tasks.map((task) => (
          <View
            key={task.id}
            style={[styles.taskRow, task.done && styles.taskRowDone]}
          >
            <TouchableOpacity
              style={[styles.taskCheck, task.done && styles.taskCheckDone]}
              onPress={() => toggleTask(task.id)}
            >
              {task.done && (
                <Ionicons name="checkmark" size={14} color="white" />
              )}
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={[styles.taskText, task.done && styles.taskTextDone]}>
                {task.text}
              </Text>
              <View style={styles.taskMeta}>
                <View
                  style={[
                    styles.priorityDot,
                    { backgroundColor: PRIORITY_COLORS[task.priority] },
                  ]}
                />
                <Text style={styles.taskMetaText}>
                  {PRIORITY_LABELS[task.priority]}
                </Text>
                {task.deadline ? (
                  <Text style={styles.taskDeadline}>· {task.deadline}</Text>
                ) : null}
              </View>
            </View>
            <TouchableOpacity
              onPress={() => deleteTask(task.id)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={16} color="#D1D5DB" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Language Tracker — multiple languages
// ─────────────────────────────────────────────────────────────
function LanguageTracker({ habit }) {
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

// ─────────────────────────────────────────────────────────────
// Sleep Tracker helpers
// ─────────────────────────────────────────────────────────────
function sleepCalcStreak(entries) {
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().split("T")[0];
    if (entries[key]) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}
function sleepCalcAvg(entries) {
  const vals = Object.values(entries).map((e) => e.hours).filter(Boolean);
  if (!vals.length) return null;
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
}
function sleepRec(hours, quality) {
  if (!hours) return null;
  if (hours < 6) return { emoji: "⚠️", color: "#EF4444", title: "Too little sleep", text: "You're sleeping under 6 hours. Try going to bed 30 min earlier tonight." };
  if (hours > 9) return { emoji: "💤", color: "#F59E0B", title: "Oversleeping", text: "Sleeping over 9 hours can leave you feeling groggy. Keep a consistent wake-up time." };
  if (quality <= 2) return { emoji: "🌙", color: "#8B5CF6", title: "Poor sleep quality", text: "Avoid screens 1h before bed, keep your room cool (18°C), limit caffeine after 2pm." };
  if (hours >= 7 && hours <= 9 && quality >= 4) return { emoji: "✨", color: "#10B981", title: "Well rested!", text: "You're hitting the sweet spot. Good sleep supports memory and muscle recovery." };
  return { emoji: "👍", color: "#3B82F6", title: "Decent sleep", text: "Aim for 7–9 hours with consistent bed and wake times to improve quality over time." };
}

// ─────────────────────────────────────────────────────────────
// Sleep Tracker (embedded) — dark purple design
// ─────────────────────────────────────────────────────────────
function SleepTrackerEmbed({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [entries, setEntries] = useState({});
  const [bedHour, setBedHour] = useState(23);
  const [bedMin, setBedMin] = useState(0);
  const [wakeHour, setWakeHour] = useState(7);
  const [wakeMin, setWakeMin] = useState(0);
  const [quality, setQuality] = useState(null);
  const [savedToday, setSavedToday] = useState(false);
  const targetHours = parseFloat(habit?.params?.targetHours || 0);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem("sleepData");
      if (!stored) return;
      const data = JSON.parse(stored);
      setEntries(data);
      const todayEntry = data[new Date().toISOString().split("T")[0]];
      if (todayEntry) {
        setBedHour(todayEntry.bedHour ?? 23);
        setBedMin(todayEntry.bedMin ?? 0);
        setWakeHour(todayEntry.wakeHour ?? 7);
        setWakeMin(todayEntry.wakeMin ?? 0);
        setQuality(todayEntry.quality ?? null);
        setSavedToday(true);
      }
    } catch (e) {}
  };

  const calcHours = () => {
    let diff = wakeHour * 60 + wakeMin - (bedHour * 60 + bedMin);
    if (diff < 0) diff += 24 * 60;
    return parseFloat((diff / 60).toFixed(1));
  };

  const saveToday = async () => {
    if (!quality) return;
    const hours = calcHours();
    const todayKey = new Date().toISOString().split("T")[0];
    const newEntries = { ...entries, [todayKey]: { hours, quality, bedHour, bedMin, wakeHour, wakeMin } };
    setEntries(newEntries);
    setSavedToday(true);
    try {
      await AsyncStorage.setItem("sleepData", JSON.stringify(newEntries));
    } catch (e) {}
    if ((!targetHours || hours >= targetHours) && habit.lastCompletedDate !== TODAY) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const QUALITY_OPTIONS = [
    { value: 1, emoji: "😫", label: t("quality_terrible") },
    { value: 2, emoji: "😔", label: t("quality_poor") },
    { value: 3, emoji: "😐", label: t("quality_ok") },
    { value: 4, emoji: "😊", label: t("quality_good") },
    { value: 5, emoji: "😴", label: t("quality_great") },
  ];

  const hours = calcHours();
  const todayKey = new Date().toISOString().split("T")[0];
  const todayEntry = entries[todayKey];
  const streak = sleepCalcStreak(entries);
  const avg = sleepCalcAvg(entries);
  const rec = todayEntry ? sleepRec(todayEntry.hours, todayEntry.quality) : null;

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split("T")[0];
    return { key, label: d.toLocaleDateString("en", { weekday: "short" }), hours: entries[key]?.hours || 0, isToday: key === todayKey };
  });

  const ALL_HOURS = Array.from({ length: 24 }, (_, i) => i);
  const MINUTES = [0, 15, 30, 45];

  return (
    <LinearGradient colors={["#1E1B4B", "#312E81", "#4C1D95"]} style={se.wrap}>
      <Text style={se.title}>🌙 Sleep Tracker</Text>
      <Text style={se.subtitle}>{t("sleep_log")}</Text>

      {/* Stats */}
      <View style={se.statsRow}>
        <View style={se.statCard}>
          <Text style={se.statVal}>{streak}</Text>
          <Text style={se.statLbl}>day streak</Text>
        </View>
        <View style={[se.statCard, se.statCardMid]}>
          <Text style={se.statVal}>{avg ?? "—"}</Text>
          <Text style={se.statLbl}>avg hours</Text>
        </View>
        <View style={se.statCard}>
          <Text style={se.statVal}>
            {todayEntry ? (QUALITY_OPTIONS.find((q) => q.value === todayEntry.quality)?.emoji ?? "—") : "—"}
          </Text>
          <Text style={se.statLbl}>last night</Text>
        </View>
      </View>

      {/* Weekly chart */}
      <View style={se.card}>
        <Text style={se.cardTitle}>This week</Text>
        <View style={se.chart}>
          {last7.map((day, i) => {
            const barH = day.hours ? Math.max((day.hours / 10) * 80, 6) : 4;
            return (
              <View key={i} style={se.chartCol}>
                {day.hours > 0 && <Text style={se.chartHours}>{day.hours}h</Text>}
                <View style={se.chartTrack}>
                  <View style={[se.chartBar, { height: barH, backgroundColor: day.isToday ? "#6D28D9" : day.hours >= 7 ? "#A78BFA" : day.hours > 0 ? "#F9A8D4" : "#3730A3" }]} />
                </View>
                <Text style={[se.chartDay, day.isToday && se.chartDayToday]}>{day.label}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Log form */}
      <View style={se.card}>
        <Text style={se.cardTitle}>{savedToday ? "✅ Logged today" : "Log last night"}</Text>

        {/* Bedtime */}
        <Text style={se.pickerLabel}>🛏  {t("bedtime")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={se.hourScroll}>
          {ALL_HOURS.map((h) => (
            <TouchableOpacity key={h} style={[se.hourChip, bedHour === h && se.hourChipActive]} onPress={() => setBedHour(h)}>
              <Text style={[se.hourTxt, bedHour === h && se.hourTxtActive]}>{String(h).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={se.minRow}>
          {MINUTES.map((m) => (
            <TouchableOpacity key={m} style={[se.minChip, bedMin === m && se.minChipActive]} onPress={() => setBedMin(m)}>
              <Text style={[se.minTxt, bedMin === m && se.minTxtActive]}>:{String(m).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Wake up */}
        <Text style={[se.pickerLabel, { marginTop: 14 }]}>⏰  {t("wake_up")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={se.hourScroll}>
          {ALL_HOURS.map((h) => (
            <TouchableOpacity key={h} style={[se.hourChip, wakeHour === h && se.hourChipActive]} onPress={() => setWakeHour(h)}>
              <Text style={[se.hourTxt, wakeHour === h && se.hourTxtActive]}>{String(h).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={se.minRow}>
          {MINUTES.map((m) => (
            <TouchableOpacity key={m} style={[se.minChip, wakeMin === m && se.minChipActive]} onPress={() => setWakeMin(m)}>
              <Text style={[se.minTxt, wakeMin === m && se.minTxtActive]}>:{String(m).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Hours preview */}
        <View style={se.preview}>
          <Text style={se.previewTxt}>
            That's <Text style={se.previewBold}>{hours}h</Text> of sleep
            {targetHours > 0 ? <Text style={se.previewGoal}> · goal {targetHours}h</Text> : null}
          </Text>
        </View>

        {/* Quality */}
        <Text style={se.qualLabel}>{t("sleep_quality")}</Text>
        <View style={se.qualRow}>
          {QUALITY_OPTIONS.map((opt) => (
            <TouchableOpacity key={opt.value} style={[se.qualBtn, quality === opt.value && se.qualBtnActive]} onPress={() => setQuality(opt.value)}>
              <Text style={se.qualEmoji}>{opt.emoji}</Text>
              <Text style={[se.qualTxt, quality === opt.value && se.qualTxtActive]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={[se.saveBtn, !quality && se.saveBtnDisabled]} onPress={saveToday} disabled={!quality}>
          <LinearGradient colors={quality ? ["#7C3AED","#6D28D9"] : ["#4B5563","#4B5563"]} start={{x:0,y:0}} end={{x:1,y:1}} style={se.saveBtnGrad}>
            <Text style={se.saveTxt}>{savedToday ? t("update_sleep") : t("save_sleep")}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Recommendation */}
      {rec && (
        <View style={[se.recCard, { borderLeftColor: rec.color }]}>
          <Text style={se.recEmoji}>{rec.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[se.recTitle, { color: rec.color }]}>{rec.title}</Text>
            <Text style={se.recText}>{rec.text}</Text>
          </View>
        </View>
      )}

      {/* Tips */}
      <View style={se.tipsCard}>
        <Text style={se.tipsTitle}>💡 Sleep hygiene tips</Text>
        {[
          { icon: "📵", tip: "No screens 1 hour before bed" },
          { icon: "🌡️", tip: "Keep your room at 18–20°C" },
          { icon: "☕", tip: "No caffeine after 2pm" },
          { icon: "⏰", tip: "Same wake-up time every day" },
          { icon: "🌒", tip: "Keep the room dark and quiet" },
        ].map((item, i) => (
          <View key={i} style={se.tipRow}>
            <Text style={se.tipIcon}>{item.icon}</Text>
            <Text style={se.tipTxt}>{item.tip}</Text>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

const se = StyleSheet.create({
  wrap: { width: "100%", borderRadius: 20, padding: 20, marginBottom: 16, overflow: "hidden" },
  title: { fontSize: 26, fontWeight: "800", color: "#F5F3FF", marginBottom: 2 },
  subtitle: { fontSize: 13, color: "#A78BFA", marginBottom: 18 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statCard: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1, borderColor: "rgba(167,139,250,0.2)" },
  statCardMid: { backgroundColor: "rgba(109,40,217,0.3)", borderColor: "rgba(167,139,250,0.4)" },
  statVal: { fontSize: 22, fontWeight: "800", color: "#F5F3FF" },
  statLbl: { fontSize: 10, color: "#A78BFA", marginTop: 2 },
  card: { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "rgba(167,139,250,0.15)" },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#E9D5FF", marginBottom: 10 },
  chart: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 90, paddingTop: 20, paddingBottom: 4 },
  chartCol: { alignItems: "center", flex: 1 },
  chartTrack: { height: 80, justifyContent: "flex-end", width: "60%" },
  chartBar: { width: "100%", borderRadius: 6 },
  chartHours: { fontSize: 9, color: "#A78BFA", marginBottom: 3 },
  chartDay: { fontSize: 10, color: "#6B7280", marginTop: 5, fontWeight: "500" },
  chartDayToday: { color: "#A78BFA", fontWeight: "700" },
  pickerLabel: { fontSize: 13, fontWeight: "700", color: "#E9D5FF", marginBottom: 8 },
  hourScroll: { gap: 6, paddingBottom: 2 },
  hourChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.08)" },
  hourChipActive: { backgroundColor: "#6D28D9" },
  hourTxt: { fontSize: 13, fontWeight: "600", color: "#9CA3AF" },
  hourTxtActive: { color: "#fff" },
  minRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  minChip: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.08)" },
  minChipActive: { backgroundColor: "#6D28D9" },
  minTxt: { fontSize: 13, fontWeight: "600", color: "#9CA3AF" },
  minTxtActive: { color: "#fff" },
  preview: { backgroundColor: "rgba(109,40,217,0.25)", borderRadius: 12, paddingVertical: 10, alignItems: "center", marginTop: 14, marginBottom: 14 },
  previewTxt: { fontSize: 14, color: "#DDD6FE" },
  previewBold: { fontWeight: "800", fontSize: 18, color: "#A78BFA" },
  previewGoal: { fontSize: 13, color: "#C4B5FD" },
  qualLabel: { fontSize: 13, fontWeight: "700", color: "#E9D5FF", marginBottom: 10 },
  qualRow: { flexDirection: "row", gap: 6, marginBottom: 16 },
  qualBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(167,139,250,0.15)" },
  qualBtnActive: { backgroundColor: "rgba(109,40,217,0.4)", borderColor: "#7C3AED" },
  qualEmoji: { fontSize: 18, marginBottom: 3 },
  qualTxt: { fontSize: 9, color: "#9CA3AF", fontWeight: "500" },
  qualTxtActive: { color: "#E9D5FF" },
  saveBtn: { borderRadius: 14, overflow: "hidden" },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnGrad: { paddingVertical: 14, alignItems: "center" },
  saveTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  recCard: { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 16, padding: 16, marginBottom: 12, borderLeftWidth: 4, flexDirection: "row", gap: 12, alignItems: "flex-start", borderWidth: 1, borderColor: "rgba(167,139,250,0.1)" },
  recEmoji: { fontSize: 26, marginTop: 2 },
  recTitle: { fontSize: 14, fontWeight: "700", marginBottom: 4 },
  recText: { fontSize: 12, color: "#C4B5FD", lineHeight: 18 },
  tipsCard: { backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 16, padding: 16, marginBottom: 4, borderWidth: 1, borderColor: "rgba(167,139,250,0.1)" },
  tipsTitle: { fontSize: 13, fontWeight: "700", color: "#E9D5FF", marginBottom: 12 },
  tipRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  tipIcon: { fontSize: 16, width: 24 },
  tipTxt: { fontSize: 12, color: "#C4B5FD", lineHeight: 18, flex: 1 },
});

// ─────────────────────────────────────────────────────────────
// Finance Tracker
// ─────────────────────────────────────────────────────────────
const CURRENCIES = [
  { code: "RON", symbol: "RON", flag: "🇷🇴" },
  { code: "EUR", symbol: "€",   flag: "🇪🇺" },
  { code: "USD", symbol: "$",   flag: "🇺🇸" },
  { code: "GBP", symbol: "£",   flag: "🇬🇧" },
  { code: "MDL", symbol: "MDL", flag: "🇲🇩" },
  { code: "UAH", symbol: "₴",   flag: "🇺🇦" },
];

const FINANCE_CATEGORIES = [
  "Food","Groceries","Transport","Rent","Utilities",
  "Entertainment","Shopping","Health","Personal Care",
  "Education","Travel","Insurance","Subscriptions",
  "Sports","Gifts","Other",
];
const CAT_COLORS = {
  Food: "#F59E0B", Groceries: "#84CC16", Transport: "#3B82F6",
  Rent: "#6366F1", Utilities: "#0EA5E9", Entertainment: "#8B5CF6",
  Shopping: "#EC4899", Health: "#10B981", "Personal Care": "#F472B6",
  Education: "#06B6D4", Travel: "#F97316", Insurance: "#64748B",
  Subscriptions: "#A855F7", Sports: "#22C55E", Gifts: "#EF4444", Other: "#6B7280",
};
const CAT_EMOJIS = {
  Food: "🍔", Groceries: "🛒", Transport: "🚗",
  Rent: "🏠", Utilities: "💡", Entertainment: "🎬",
  Shopping: "🛍️", Health: "💊", "Personal Care": "🧴",
  Education: "📚", Travel: "✈️", Insurance: "🛡️",
  Subscriptions: "📱", Sports: "🏋️", Gifts: "🎁", Other: "📦",
};

// Parse "DD/MM/YYYY" → months remaining from now
function monthsUntil(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split("/");
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0]);
  const m = parseInt(parts[1]) - 1;
  const y = parseInt(parts[2]);
  if (isNaN(d) || isNaN(m) || isNaN(y)) return null;
  const now = new Date();
  const target = new Date(y, m, d);
  if (target <= now) return 1;
  const diff = (y - now.getFullYear()) * 12 + (m - now.getMonth());
  return Math.max(diff, 1);
}

function generatePlans(budget, goal, currentSavings, avgMonthlyExpenses, targetDate) {
  const remaining    = Math.max(goal - currentSavings, 0);
  const monthsLeft   = monthsUntil(targetDate);
  // What's actually available to save each month after real expenses
  const maxSaveable  = Math.max(budget - avgMonthlyExpenses, 0);

  if (maxSaveable <= 0 || remaining <= 0) return [];

  // Plans are percentages of what's realistically saveable — never exceeds income
  const defs = [
    { key: "light",  emoji: "🌱", label: "Light",  pct: 0.25, color: "#10B981", bg: "#F0FDF4" },
    { key: "medium", emoji: "⚖️",  label: "Medium", pct: 0.50, color: "#F59E0B", bg: "#FFFBEB" },
    { key: "hard",   emoji: "🔥", label: "Hard",   pct: 0.80, color: "#EF4444", bg: "#FEF2F2" },
  ];

  return defs.map(d => {
    const save         = Math.max(Math.round(maxSaveable * d.pct), 1);
    const monthsToGoal = Math.ceil(remaining / save);
    const reachDate    = (() => {
      const dt = new Date();
      dt.setMonth(dt.getMonth() + monthsToGoal);
      return dt.toLocaleDateString("en", { month: "long", year: "numeric" });
    })();
    const dailyBudget  = Math.max((budget - save) / 30, 0);
    const vsDeadline   = monthsLeft ? monthsToGoal - monthsLeft : null;

    // What user WILL have by deadline (even if goal not reached)
    const projectedByDeadline = monthsLeft
      ? Math.min(currentSavings + save * monthsLeft, goal)
      : null;
    const shortfall = monthsLeft && projectedByDeadline !== null
      ? Math.max(goal - (currentSavings + save * monthsLeft), 0)
      : 0;
    const canReachByDeadline = shortfall === 0;

    return { ...d, save, monthsToGoal, reachDate, dailyBudget, vsDeadline, projectedByDeadline, shortfall, canReachByDeadline };
  });
}

function FinanceTracker({ habit }) {
  const { t } = useLanguage();

  // ── Persisted state ──
  const [expenses,      setExpenses]      = useState([]);
  const [savings,       setSavings]       = useState(0);
  const [currency,      setCurrency]      = useState("RON");
  // Monthly budget editable per month (overrides habit.params)
  const [monthlyBudget, setMonthlyBudget] = useState(parseFloat(habit?.params?.monthlyBudget || 0));
  // Selected savings plan key: "light" | "medium" | "hard" | "custom" | null
  const [selectedPlan,  setSelectedPlan]  = useState(null);
  // User's chosen savings for THIS month (can differ from the auto-calculated needed amount)
  const [thisMonthSave, setThisMonthSave] = useState(null); // null = use calculated value

  // ── UI state ──
  const [showCurrencyPicker, setShowCurrencyPicker]   = useState(false);
  const [showEditBudget,     setShowEditBudget]       = useState(false);
  const [showAddExpense,     setShowAddExpense]        = useState(false);
  const [showAddSavings,     setShowAddSavings]        = useState(false);
  const [showEditSavings,    setShowEditSavings]       = useState(false);
  const [editSavingsVal2,    setEditSavingsVal2]       = useState("");
  const [showSaveAdjust,     setShowSaveAdjust]        = useState(false);
  const [showPlans,          setShowPlans]             = useState(false);
  const [showEditDeadline,   setShowEditDeadline]      = useState(false);
  const [editDeadlineVal,    setEditDeadlineVal]       = useState("");
  const [editBudgetVal,      setEditBudgetVal]         = useState("");
  const [expenseAmount,      setExpenseAmount]         = useState("");
  const [expenseLabel,       setExpenseLabel]          = useState("");
  const [expenseCategory,    setExpenseCategory]       = useState("Food");
  const [addSavingsAmount,   setAddSavingsAmount]      = useState("");
  const [adjustSaveVal,      setAdjustSaveVal]         = useState("");

  // ── From habit.params (set at setup, never changed) ──
  const savingsGoal  = parseFloat(habit?.params?.savingsGoal  || 0);
  const [targetDate, setTargetDate] = useState(habit?.params?.targetDate || "");
  const currencySymbol = CURRENCIES.find(c => c.code === currency)?.symbol || currency;
  const selectedCur    = CURRENCIES.find(c => c.code === currency) || CURRENCIES[0];

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(`finance_${habit.name}`);
      if (!stored) return;
      const data = JSON.parse(stored);
      setExpenses(data.expenses || []);
      setSavings(data.savings   || 0);
      if (data.currency)       setCurrency(data.currency);
      if (data.monthlyBudget  != null) setMonthlyBudget(data.monthlyBudget);
      if (data.thisMonthSave  != null) setThisMonthSave(data.thisMonthSave);
      if (data.selectedPlan   != null) setSelectedPlan(data.selectedPlan);
      if (data.targetDate     != null) setTargetDate(data.targetDate);
    } catch (e) {}
  };

  const saveData = async (updates = {}) => {
    try {
      const stored   = await AsyncStorage.getItem(`finance_${habit.name}`);
      const existing = stored ? JSON.parse(stored) : {};
      await AsyncStorage.setItem(`finance_${habit.name}`, JSON.stringify({ ...existing, ...updates }));
    } catch (e) {}
  };

  // ── Calculations ────────────────────────────────────────────
  const now           = new Date();
  const thisMonthName = now.toLocaleDateString("en", { month: "long", year: "numeric" });
  const daysInMonth   = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const remainingDays = Math.max(daysInMonth - now.getDate() + 1, 1);

  const monthExpenses = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Average monthly expenses from all history
  const allMonths = [...new Set(expenses.map(e => {
    const d = new Date(e.date); return `${d.getFullYear()}-${d.getMonth()}`;
  }))];
  const avgMonthlyExpenses = allMonths.length > 0
    ? expenses.reduce((s, e) => s + e.amount, 0) / allMonths.length
    : totalSpent;

  // Generate savings plans
  const plans = (savingsGoal > 0 && monthlyBudget > 0)
    ? generatePlans(monthlyBudget, savingsGoal, savings, avgMonthlyExpenses, targetDate)
    : [];

  // Months left until deadline → needed per month
  const monthsLeft       = monthsUntil(targetDate);
  const neededPerMonth   = savingsGoal > 0 && monthsLeft
    ? Math.ceil(Math.max(savingsGoal - savings, 0) / monthsLeft)
    : 0;

  // Commit = selected plan's amount, or custom thisMonthSave, or neededPerMonth
  const activePlan       = plans.find(p => p.key === selectedPlan);
  const commitThisMonth  = activePlan
    ? activePlan.save
    : (thisMonthSave !== null ? thisMonthSave : neededPerMonth);

  // ── The core correct formula ──
  // 1. How much of this month's budget can be spent (not saved)
  const spendableBudget  = Math.max(monthlyBudget - commitThisMonth, 0);
  // 2. How much of that spendable budget is still left
  const budgetRemaining  = spendableBudget - totalSpent;
  // 3. Daily allowance = remaining spendable / remaining days
  const dailyAllowance   = budgetRemaining > 0 ? budgetRemaining / remainingDays : 0;
  const overBudget       = budgetRemaining < 0;

  const spendProgress  = spendableBudget > 0 ? Math.min(totalSpent / spendableBudget, 1) : 0;
  const savingsProgress = savingsGoal > 0 ? Math.min(savings / savingsGoal, 1) : 0;

  // Group expenses by date
  const groupedExpenses = monthExpenses.reduce((acc, e) => {
    const dk = new Date(e.date).toLocaleDateString("en", { day: "numeric", month: "short" });
    if (!acc[dk]) acc[dk] = [];
    acc[dk].push(e);
    return acc;
  }, {});

  // ── Handlers ──
  const handleCurrencySelect = async (code) => {
    setCurrency(code); setShowCurrencyPicker(false);
    await saveData({ currency: code });
  };

  const saveBudgetEdit = async () => {
    const nb = parseFloat(editBudgetVal);
    if (!isNaN(nb) && nb > 0) {
      setMonthlyBudget(nb);
      await saveData({ monthlyBudget: nb });
    }
    setShowEditBudget(false); setEditBudgetVal("");
  };

  const selectPlan = async (key) => {
    const plan = plans.find(p => p.key === key);
    if (!plan) return;
    setSelectedPlan(key);
    setThisMonthSave(null);
    await saveData({ selectedPlan: key, thisMonthSave: null });
  };

  const applyAdjustSave = async () => {
    const val = parseFloat(adjustSaveVal);
    if (!isNaN(val) && val >= 0) {
      setThisMonthSave(val);
      setSelectedPlan("custom");
      await saveData({ thisMonthSave: val, selectedPlan: "custom" });
    }
    setShowSaveAdjust(false); setAdjustSaveVal("");
  };

  const resetAdjustSave = async () => {
    setThisMonthSave(null);
    await saveData({ thisMonthSave: null });
    setShowSaveAdjust(false);
  };

  const addExpense = async () => {
    const amount = parseFloat(expenseAmount);
    if (!amount || !expenseLabel.trim()) return;
    const expense = { id: Date.now().toString(), amount, label: expenseLabel.trim(), category: expenseCategory, date: TODAY };
    const newExpenses = [expense, ...expenses];
    setExpenses(newExpenses);
    await saveData({ expenses: newExpenses });
    setExpenseAmount(""); setExpenseLabel(""); setShowAddExpense(false);
  };

  const addSavings = async () => {
    const amount = parseFloat(addSavingsAmount);
    if (!amount) return;
    const newSavings = savings + amount;
    setSavings(newSavings);
    await saveData({ savings: newSavings });
    setAddSavingsAmount(""); setShowAddSavings(false);
  };

  const setExactSavings = async () => {
    const val = parseFloat(editSavingsVal2);
    if (isNaN(val) || val < 0) return;
    setSavings(val);
    await saveData({ savings: val });
    setEditSavingsVal2(""); setShowEditSavings(false);
  };

  const deleteExpense = async (id) => {
    const newExpenses = expenses.filter(e => e.id !== id);
    setExpenses(newExpenses);
    await saveData({ expenses: newExpenses });
  };

  return (
    <View style={styles.trackerCard}>

      {/* ── Header ── */}
      <View style={ft.topRow}>
        <Text style={styles.trackerTitle}>💰 Finance Tracker</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity style={ft.iconBtn} onPress={() => {
            setEditBudgetVal(String(monthlyBudget || ""));
            setShowEditBudget(v => !v);
            setShowCurrencyPicker(false);
          }}>
            <Ionicons name="wallet-outline" size={15} color="#7C3AED" />
          </TouchableOpacity>
          <TouchableOpacity style={ft.currencyBtn} onPress={() => {
            setShowCurrencyPicker(v => !v);
            setShowEditBudget(false);
          }}>
            <Text style={ft.currencyBtnText}>{selectedCur.flag} {selectedCur.code}</Text>
            <Ionicons name="chevron-down" size={12} color="#7C3AED" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Edit budget panel ── */}
      {showEditBudget && (
        <View style={ft.editPanel}>
          <Text style={ft.editPanelTitle}>
            Budget for {now.toLocaleDateString("en", { month: "long", year: "numeric" })}
          </Text>
          <Text style={ft.editLabel}>Monthly income / budget</Text>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
            <TextInput
              style={[ft.editInput, { flex: 1 }]}
              keyboardType="numeric"
              placeholder={String(monthlyBudget || "e.g. 3000")}
              placeholderTextColor="#bbb"
              value={editBudgetVal}
              onChangeText={setEditBudgetVal}
            />
            <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 20 }]} onPress={saveBudgetEdit}>
              <Text style={ft.editSaveBtnText}>Save</Text>
            </TouchableOpacity>
          </View>
          <Text style={[ft.editLabel, { color: "#9CA3AF" }]}>
            Update every month when your income changes.
          </Text>
        </View>
      )}

      {/* ── Currency picker ── */}
      {showCurrencyPicker && (
        <View style={ft.currencyDropdown}>
          {CURRENCIES.map(c => (
            <TouchableOpacity
              key={c.code}
              style={[ft.currencyOption, c.code === currency && ft.currencyOptionActive]}
              onPress={() => handleCurrencySelect(c.code)}
            >
              <Text style={ft.currencyOptionText}>{c.flag}  {c.code}  ({c.symbol})</Text>
              {c.code === currency && <Ionicons name="checkmark" size={14} color="#7C3AED" />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── No budget set prompt ── */}
      {monthlyBudget === 0 && (
        <TouchableOpacity
          style={ft.setBudgetPrompt}
          onPress={() => { setEditBudgetVal(""); setShowEditBudget(true); }}
        >
          <Ionicons name="wallet-outline" size={22} color="#7C3AED" />
          <Text style={ft.setBudgetText}>Tap 👛 to set your income for this month</Text>
        </TouchableOpacity>
      )}

      {/* ── Savings goal progress ── */}
      {savingsGoal > 0 && (
        <View style={ft.goalProgressCard}>
          {/* Top row: goal title + saved amount */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={ft.planTitle}>🎯 {currencySymbol} {savingsGoal.toLocaleString()}</Text>
              {/* Deadline row */}
              <TouchableOpacity
                style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}
                onPress={() => { setEditDeadlineVal(targetDate); setShowEditDeadline(v => !v); }}
              >
                {targetDate ? (
                  <>
                    <Ionicons name="calendar-outline" size={11} color="#7C3AED" />
                    <Text style={ft.planSub}>{targetDate} · {monthsLeft} mo left</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="calendar-outline" size={11} color="#A78BFA" />
                    <Text style={[ft.planSub, { color: "#A78BFA" }]}>Set deadline</Text>
                  </>
                )}
                <Ionicons name="pencil-outline" size={10} color="#A78BFA" />
              </TouchableOpacity>
            </View>
            {/* Savings amount — tap to edit */}
            <TouchableOpacity
              style={ft.savingsEditTap}
              onPress={() => { setEditSavingsVal2(String(savings)); setShowEditSavings(v => !v); setShowAddSavings(false); }}
            >
              <Text style={ft.planGoalAmt}>{currencySymbol} {savings.toFixed(0)}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <Text style={ft.planGoalOf}>saved so far</Text>
                <Ionicons name="pencil-outline" size={10} color="#A78BFA" />
              </View>
            </TouchableOpacity>
          </View>

          {/* Edit deadline inline */}
          {showEditDeadline && (
            <View style={[ft.savingsEditBox, { marginBottom: 10 }]}>
              <Text style={ft.editLabel}>Deadline</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                <TextInput
                  style={[ft.editInput, { flex: 1, letterSpacing: 1 }]}
                  placeholder="DD/MM/YYYY"
                  placeholderTextColor="#bbb"
                  value={editDeadlineVal}
                  onChangeText={(text) => {
                    const digits = text.replace(/\D/g, "").slice(0, 8);
                    let formatted = digits;
                    if (digits.length > 4) {
                      formatted = digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4);
                    } else if (digits.length > 2) {
                      formatted = digits.slice(0, 2) + "/" + digits.slice(2);
                    }
                    setEditDeadlineVal(formatted);
                  }}
                  keyboardType="numeric"
                  maxLength={10}
                />
                <TouchableOpacity
                  style={[ft.editSaveBtn, { paddingHorizontal: 16 }]}
                  onPress={async () => {
                    const val = editDeadlineVal.trim();
                    setTargetDate(val);
                    await saveData({ targetDate: val });
                    setShowEditDeadline(false);
                  }}
                >
                  <Text style={ft.editSaveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Progress bar */}
          <View style={{ marginBottom: 6 }}>
            <View style={ft.goalBarBg}>
              <LinearGradient
                colors={savingsProgress >= 1 ? ["#10B981","#059669"] : ["#A78BFA","#7C3AED"]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={[ft.goalBarFill, { width: `${Math.max(savingsProgress * 100, 2)}%` }]}
              />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
              <Text style={ft.barLabel}>{Math.round(savingsProgress * 100)}% reached</Text>
              <Text style={ft.barLabel}>{currencySymbol} {Math.max(savingsGoal - savings, 0).toLocaleString()} to go</Text>
            </View>
          </View>

          {/* Feasibility banner */}
          {targetDate && plans.length > 0 && (
            plans[plans.length - 1].canReachByDeadline ? (
              <View style={ft.feasibleOk}>
                <Ionicons name="checkmark-circle" size={14} color="#059669" />
                <Text style={ft.feasibleOkText}>Possible to reach by {targetDate} ✓</Text>
              </View>
            ) : (
              <View style={ft.feasibleWarn}>
                <Ionicons name="warning-outline" size={14} color="#B45309" />
                <Text style={ft.feasibleWarnText}>
                  Not reachable by {targetDate} — max {currencySymbol} {Math.round(plans[plans.length - 1].projectedByDeadline)} by then
                </Text>
              </View>
            )
          )}

          {/* Edit exact savings */}
          {showEditSavings && (
            <View style={ft.savingsEditBox}>
              <Text style={ft.editLabel}>Edit total saved amount</Text>
              <Text style={[ft.editLabel, { color: "#9CA3AF", fontWeight: "400", marginBottom: 6 }]}>
                Set the exact amount you have in savings right now.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  style={[ft.editInput, { flex: 1 }]}
                  keyboardType="numeric"
                  placeholder={`${currencySymbol} ${savings.toFixed(0)}`}
                  placeholderTextColor="#bbb"
                  value={editSavingsVal2}
                  onChangeText={setEditSavingsVal2}
                />
                <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 16 }]} onPress={setExactSavings}>
                  <Text style={ft.editSaveBtnText}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Add deposit */}
          {!showEditSavings && (
            <>
              <TouchableOpacity style={ft.addSavingsBtn} onPress={() => { setShowAddSavings(!showAddSavings); setShowEditSavings(false); }}>
                <Ionicons name="add-circle-outline" size={15} color="#6D28D9" />
                <Text style={ft.addSavingsBtnText}>Add deposit</Text>
              </TouchableOpacity>
              {showAddSavings && (
                <View style={[ft.addSavingsForm, { marginTop: 8 }]}>
                  <TextInput
                    style={[ft.editInput, { flex: 1 }]}
                    keyboardType="numeric"
                    placeholder={`Amount (${currencySymbol})`}
                    placeholderTextColor="#bbb"
                    value={addSavingsAmount}
                    onChangeText={setAddSavingsAmount}
                  />
                  <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 16 }]} onPress={addSavings}>
                    <Text style={ft.editSaveBtnText}>Add</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
      )}

      {/* ── Choose savings plan ── */}
      {plans.length > 0 && (
        <View style={{ marginBottom: 16 }}>
          <TouchableOpacity
            style={ft.plansToggleBtn}
            onPress={() => setShowPlans(v => !v)}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={ft.plansToggleIcon}>
                <Ionicons name="podium-outline" size={16} color="#7C3AED" />
              </View>
              <View>
                <Text style={ft.plansToggleTitle}>Savings Plans</Text>
                {selectedPlan && (
                  <Text style={ft.plansToggleSub}>
                    Active: {selectedPlan.charAt(0).toUpperCase() + selectedPlan.slice(1)}
                    {activePlan ? ` · ${currencySymbol} ${activePlan.save}/mo` : ""}
                  </Text>
                )}
                {!selectedPlan && <Text style={ft.plansToggleSub}>Tap to choose a plan</Text>}
              </View>
            </View>
            <Ionicons name={showPlans ? "chevron-up" : "chevron-down"} size={18} color="#7C3AED" />
          </TouchableOpacity>

          {showPlans && (
          <>
          <Text style={[ft.barLabel, { marginBottom: 10 }]}>
            You can save up to {currencySymbol} {Math.round(plans[2]?.save / 0.8)} / month after expenses
          </Text>

          {/* Global warning if even Hard can't meet deadline */}
          {monthsLeft && plans.length > 0 && !plans[2].canReachByDeadline && (
            <View style={ft.deadlineWarning}>
              <Ionicons name="warning-outline" size={18} color="#B45309" />
              <Text style={ft.deadlineWarningText}>
                With your current income and expenses, you can't reach {currencySymbol} {savingsGoal} by {targetDate}.{"\n"}
                The best you can save by then is {currencySymbol} {Math.round(plans[2].projectedByDeadline)} — consider increasing income or reducing expenses.
              </Text>
            </View>
          )}

          {plans.map(plan => {
            const isActive = selectedPlan === plan.key;
            return (
              <TouchableOpacity
                key={plan.key}
                style={[ft.planOptionCard, { borderColor: isActive ? plan.color : "#E5E7EB", backgroundColor: isActive ? plan.bg : "white" }]}
                onPress={() => selectPlan(plan.key)}
                activeOpacity={0.8}
              >
                {/* Left */}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Text style={ft.planOptionEmoji}>{plan.emoji}</Text>
                    <Text style={[ft.planOptionLabel, { color: plan.color }]}>{plan.label}</Text>
                    {isActive && (
                      <View style={[ft.activeBadge, { backgroundColor: plan.color }]}>
                        <Text style={ft.activeBadgeText}>Active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={ft.planOptionSave}>
                    Save <Text style={{ fontWeight: "800", color: plan.color }}>{currencySymbol} {plan.save}</Text> / month
                  </Text>
                  <Text style={ft.planOptionDaily}>
                    Daily budget: {currencySymbol} {plan.dailyBudget.toFixed(0)}/day
                  </Text>

                  {/* Deadline projection */}
                  {monthsLeft && (
                    plan.canReachByDeadline ? (
                      <View style={ft.deadlineOk}>
                        <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                        <Text style={ft.deadlineOkText}>
                          {plan.vsDeadline < 0
                            ? `Goal reached ${Math.abs(plan.vsDeadline)} months early!`
                            : plan.vsDeadline === 0
                            ? "Reaches goal exactly on time"
                            : `On time (${plan.vsDeadline}mo delay)`}
                        </Text>
                      </View>
                    ) : (
                      <View style={ft.deadlineMiss}>
                        <Ionicons name="alert-circle" size={12} color="#EF4444" />
                        <Text style={ft.deadlineMissText}>
                          By {targetDate}: {currencySymbol} {Math.round(plan.projectedByDeadline)} · {currencySymbol} {Math.round(plan.shortfall)} short
                        </Text>
                      </View>
                    )
                  )}
                </View>

                {/* Right: months to full goal */}
                <View style={[ft.planTimeline, { backgroundColor: isActive ? `${plan.color}18` : "#F9FAFB" }]}>
                  <Text style={[ft.planMonths, { color: plan.color }]}>{plan.monthsToGoal}</Text>
                  <Text style={ft.planMonthsLabel}>months</Text>
                  <Text style={ft.planReachDate}>{plan.reachDate}</Text>
                </View>
              </TouchableOpacity>
            );
          })}

          {/* Custom option */}
          <TouchableOpacity
            style={[ft.planOptionCard, {
              borderColor: selectedPlan === "custom" ? "#7C3AED" : "#E5E7EB",
              backgroundColor: selectedPlan === "custom" ? "#F5F3FF" : "white",
            }]}
            onPress={() => { setAdjustSaveVal(String(commitThisMonth)); setShowSaveAdjust(v => !v); }}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <Text style={ft.planOptionEmoji}>✏️</Text>
                <Text style={[ft.planOptionLabel, { color: "#7C3AED" }]}>Custom</Text>
                {selectedPlan === "custom" && (
                  <View style={[ft.activeBadge, { backgroundColor: "#7C3AED" }]}>
                    <Text style={ft.activeBadgeText}>Active</Text>
                  </View>
                )}
              </View>
              <Text style={ft.planOptionSave}>Set your own amount</Text>
              {selectedPlan === "custom" && thisMonthSave !== null && (
                <Text style={[ft.planOptionSave, { color: "#7C3AED", fontWeight: "700" }]}>
                  {currencySymbol} {thisMonthSave} / month
                </Text>
              )}
            </View>
            <Ionicons name="chevron-forward" size={18} color="#C4B5FD" />
          </TouchableOpacity>

          {showSaveAdjust && (
            <View style={[ft.editPanel, { marginTop: 8 }]}>
              <Text style={ft.editLabel}>How much will you save this month?</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                <TextInput
                  style={[ft.editInput, { flex: 1 }]}
                  keyboardType="numeric"
                  placeholder={`${currencySymbol} amount`}
                  placeholderTextColor="#bbb"
                  value={adjustSaveVal}
                  onChangeText={setAdjustSaveVal}
                />
                <TouchableOpacity style={[ft.editSaveBtn, { paddingHorizontal: 16 }]} onPress={applyAdjustSave}>
                  <Text style={ft.editSaveBtnText}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          </>
          )}
        </View>
      )}

      {/* ── Daily allowance hero ── */}
      {monthlyBudget > 0 && (
        <LinearGradient
          colors={!overBudget ? ["#10B981", "#059669"] : ["#EF4444", "#DC2626"]}
          style={ft.dailyCard}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        >
          <Text style={ft.dailyLabel}>
            {!overBudget ? "You can spend today" : "Spending over budget!"}
          </Text>
          <Text style={ft.dailyAmount}>
            {!overBudget
              ? `${currencySymbol} ${dailyAllowance.toFixed(0)}`
              : `- ${currencySymbol} ${Math.abs(budgetRemaining).toFixed(0)}`}
          </Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <Text style={ft.dailyChip}>📅 {remainingDays} days left</Text>
            <Text style={ft.dailyChip}>💸 {currencySymbol} {totalSpent.toFixed(0)} spent</Text>
            {commitThisMonth > 0 && (
              <Text style={ft.dailyChip}>🏦 {currencySymbol} {commitThisMonth.toFixed(0)} for savings</Text>
            )}
          </View>
        </LinearGradient>
      )}

      {/* ── Spending progress bar ── */}
      {spendableBudget > 0 && (
        <View style={{ marginBottom: 16 }}>
          <View style={ft.barBg}>
            <View style={[ft.barFill, {
              width: `${Math.min(spendProgress, 1) * 100}%`,
              backgroundColor: spendProgress > 0.9 ? "#EF4444" : spendProgress > 0.7 ? "#F59E0B" : "#10B981",
            }]} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
            <Text style={ft.barLabel}>
              {currencySymbol} {totalSpent.toFixed(0)} of {currencySymbol} {spendableBudget.toFixed(0)} spendable
            </Text>
            <Text style={[ft.barLabel, { color: budgetRemaining >= 0 ? "#10B981" : "#EF4444" }]}>
              {budgetRemaining >= 0 ? `${currencySymbol} ${budgetRemaining.toFixed(0)} left` : "over!"}
            </Text>
          </View>
        </View>
      )}

      {/* ── Add expense button ── */}
      <TouchableOpacity
        style={ft.addExpenseBtn}
        onPress={() => setShowAddExpense(!showAddExpense)}
      >
        <Ionicons name={showAddExpense ? "close-circle-outline" : "add-circle-outline"} size={18} color="#EF4444" />
        <Text style={ft.addExpenseBtnText}>{showAddExpense ? "Cancel" : "Add expense"}</Text>
      </TouchableOpacity>

      {/* ── Add expense form ── */}
      {showAddExpense && (
        <View style={ft.addExpenseForm}>
          <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
            <TextInput
              style={[ft.editInput, { flex: 1 }]}
              keyboardType="numeric"
              placeholder={`${currencySymbol} amount`}
              placeholderTextColor="#bbb"
              value={expenseAmount}
              onChangeText={setExpenseAmount}
            />
            <TextInput
              style={[ft.editInput, { flex: 2 }]}
              placeholder="Description"
              placeholderTextColor="#bbb"
              value={expenseLabel}
              onChangeText={setExpenseLabel}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {FINANCE_CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[ft.catChip, {
                    borderColor: CAT_COLORS[cat],
                    backgroundColor: expenseCategory === cat ? CAT_COLORS[cat] : "white",
                  }]}
                  onPress={() => setExpenseCategory(cat)}
                >
                  <Text style={{ fontSize: 12 }}>{CAT_EMOJIS[cat]}</Text>
                  <Text style={[ft.catChipText, { color: expenseCategory === cat ? "white" : CAT_COLORS[cat] }]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
          <TouchableOpacity style={ft.expenseSaveBtn} onPress={addExpense}>
            <Text style={ft.expenseSaveBtnText}>Add expense</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Expenses grouped by date ── */}
      {monthExpenses.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 8 }}>
            <Text style={ft.sectionTitle}>{thisMonthName}</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: "#F3F4F6" }} />
            <Text style={[ft.sectionTitle, { color: "#EF4444" }]}>
              - {currencySymbol} {totalSpent.toFixed(0)}
            </Text>
          </View>
          {Object.entries(groupedExpenses).map(([date, items]) => {
            const dayTotal = items.reduce((s, e) => s + e.amount, 0);
            return (
              <View key={date} style={{ marginBottom: 6 }}>
                {/* Date pill */}
                <View style={ft.dateHeaderRow}>
                  <View style={ft.datePill}>
                    <Ionicons name="calendar-outline" size={10} color="#6B7280" />
                    <Text style={ft.dateHeader}>{date}</Text>
                  </View>
                  <View style={{ flex: 1, height: 1, backgroundColor: "#F3F4F6", marginHorizontal: 8 }} />
                  <Text style={ft.dateDayTotal}>- {currencySymbol} {dayTotal.toFixed(0)}</Text>
                </View>

                {/* Expense cards */}
                {items.map(expense => {
                  const catColor = CAT_COLORS[expense.category] || "#6B7280";
                  return (
                    <View key={expense.id} style={ft.expenseCard}>
                      {/* Left color stripe */}
                      <View style={[ft.expenseStripe, { backgroundColor: catColor }]} />
                      {/* Emoji icon */}
                      <View style={[ft.expenseCatBox, { backgroundColor: `${catColor}18` }]}>
                        <Text style={{ fontSize: 22 }}>{CAT_EMOJIS[expense.category] || "📦"}</Text>
                      </View>
                      {/* Info */}
                      <View style={{ flex: 1 }}>
                        <Text style={ft.expenseCardLabel} numberOfLines={1}>
                          {expense.label || expense.category}
                        </Text>
                        <View style={[ft.expenseCatTag, { backgroundColor: `${catColor}15` }]}>
                          <Text style={[ft.expenseCatTagText, { color: catColor }]}>
                            {CAT_EMOJIS[expense.category]} {expense.category}
                          </Text>
                        </View>
                      </View>
                      {/* Amount + delete */}
                      <View style={{ alignItems: "flex-end", gap: 6 }}>
                        <Text style={[ft.expenseCardAmt, { color: catColor }]}>
                          - {currencySymbol} {expense.amount}
                        </Text>
                        <TouchableOpacity onPress={() => deleteExpense(expense.id)}>
                          <Ionicons name="trash-outline" size={13} color="#D1D5DB" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Countable Tracker
// ─────────────────────────────────────────────────────────────
function CountableTracker({ habit, paramDef }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [count, setCount] = useState(0);
  const target = parseInt(habit?.params?.[paramDef.key] || 1);
  const storageKey = `dailyCount_${habit.name}`;

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.date === TODAY) setCount(data.count || 0);
      else setCount(0);
    } catch (e) {}
  };

  const save = async (newCount) => {
    try {
      await AsyncStorage.setItem(
        storageKey,
        JSON.stringify({ count: newCount, date: TODAY }),
      );
    } catch (e) {}
  };

  const handleAdd = async () => {
    const newCount = count + 1;
    setCount(newCount);
    await save(newCount);
    if (newCount >= target && habit.lastCompletedDate !== TODAY)
      await completeHabit(habit.id ?? habit.name);
  };

  const handleRemove = async () => {
    if (count === 0) return;
    const newCount = count - 1;
    setCount(newCount);
    await save(newCount);
  };

  const isDone = count >= target;

  return (
    <View style={styles.trackerCard}>
      <Text style={styles.trackerTitle}>
        {t("today")} — {paramDef.label.toLowerCase()}
      </Text>
      <View style={styles.circlesRow}>
        {Array.from({ length: Math.min(target, 20) }).map((_, i) => (
          <View
            key={i}
            style={[styles.circle, i < count && styles.circleFilled]}
          >
            {i < count && <Ionicons name="checkmark" size={16} color="white" />}
          </View>
        ))}
      </View>
      <Text style={styles.countDisplay}>
        <Text style={[styles.countCurrent, isDone && { color: "#10B981" }]}>
          {count}
        </Text>
        {" / "}
        <Text style={styles.countTarget}>{target}</Text>
        {paramDef.unit ? (
          <Text style={styles.countUnit}> {paramDef.unit}</Text>
        ) : null}
      </Text>
      {isDone && (
        <View style={styles.doneBadge}>
          <Text style={styles.doneBadgeText}>{t("goal_reached_today")}</Text>
        </View>
      )}
      <View style={styles.countBtns}>
        <TouchableOpacity
          style={[
            styles.countBtn,
            styles.countBtnMinus,
            count === 0 && { opacity: 0.3 },
          ]}
          onPress={handleRemove}
          disabled={count === 0}
        >
          <Text style={styles.countBtnTextMinus}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.countBtnPlus} onPress={handleAdd}>
          <Text style={styles.countBtnTextPlus}>{t("add_one")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Duration Tracker
// ─────────────────────────────────────────────────────────────
function DurationTracker({ habit, paramDef }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [done, setDone] = useState(false);
  const storageKey = `dailyDone_${habit.name}`;
  const target = habit?.params?.[paramDef.key];
  const unit = paramDef.unit || "";

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (!stored) return;
      const data = JSON.parse(stored);
      if (data.date === TODAY) setDone(data.done || false);
      else setDone(false);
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

// ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────
// Gym Notes Card
// ─────────────────────────────────────────────────────────────
const GYM_DAY_FULL = {
  Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday",
  Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday",
};
const GYM_TODAY = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date().getDay()];

function GymNotesCard({ habit, editMode }) {
  const { updateHabit } = useHabits();
  const scheduleDays = habit?.params?.scheduleDays;
  if (!scheduleDays || scheduleDays.length === 0) return null;

  const gymNotes = habit?.params?.gymNotes || {};
  const [notes, setNotes] = useState({ ...gymNotes });

  const save = async (day, value) => {
    const updated = { ...notes, [day]: value };
    setNotes(updated);
    await updateHabit(habit.id ?? habit.name, {
      params: { ...habit.params, gymNotes: updated },
    });
  };

  return (
    <View style={styles.gymCard}>
      <Text style={styles.gymCardTitle}>🏋️ Workout Plan</Text>
      {scheduleDays.map((day) => {
        const isToday = day === GYM_TODAY;
        const note = notes[day] || "";
        return (
          <View key={day} style={[styles.gymDayRow, isToday && styles.gymDayRowToday]}>
            <View style={[styles.gymDayBadge, isToday && styles.gymDayBadgeToday]}>
              <Text style={[styles.gymDayLabel, isToday && styles.gymDayLabelToday]}>
                {GYM_DAY_FULL[day]}
              </Text>
              {isToday && <Text style={styles.gymTodayTag}>today</Text>}
            </View>
            {editMode ? (
              <TextInput
                style={styles.gymNoteInput}
                value={note}
                placeholder="e.g. Chest & triceps"
                placeholderTextColor="#C4B5FD"
                onChangeText={(v) => setNotes((n) => ({ ...n, [day]: v }))}
                onBlur={() => save(day, notes[day] || "")}
                returnKeyType="done"
                onSubmitEditing={() => save(day, notes[day] || "")}
              />
            ) : (
              <Text style={[styles.gymNoteText, !note && styles.gymNoteEmpty]}>
                {note || "Not set"}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

// Simple Tracker
// ─────────────────────────────────────────────────────────────
function SimpleTracker({ habit }) {
  const { completeHabit, uncompleteHabit } = useHabits();
  const { t } = useLanguage();
  const [status, setStatus] = useState(null);
  const storageKey = `dailySimple_${habit.name}`;

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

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

// ─────────────────────────────────────────────────────────────
// Calorie Burn Card — for fitness habits
// ─────────────────────────────────────────────────────────────
function CalorieBurnCard({ habitDef, savedParams }) {
  const burn = habitDef?.caloriesBurn;
  const [weightInput, setWeightInput] = useState("");
  const [unit, setUnit] = useState("kg");

  useEffect(() => {
    AsyncStorage.getItem("userWeightKg").then((w) => {
      if (w) {
        const saved = parseFloat(w);
        setWeightInput(String(Math.round(saved)));
        setUnit("kg");
      }
    });
  }, []);

  if (!burn) return null;
  const val = parseFloat(savedParams?.[burn.paramKey]);
  if (!val || isNaN(val)) return null;

  const rawWeight = parseFloat(weightInput.replace(",", "."));
  const weightKg = !rawWeight || isNaN(rawWeight)
    ? 70
    : unit === "lbs" ? rawWeight * 0.453592 : rawWeight;
  const hasWeight = !!rawWeight && !isNaN(rawWeight);

  const kcal = Math.round(val * burn.kcalPerUnit * (weightKg / 70));

  const saveWeight = async () => {
    if (hasWeight) {
      await AsyncStorage.setItem("userWeightKg", weightKg.toString());
    }
  };

  return (
    <View style={styles.calBurnCard}>
      <View style={styles.calBurnHeader}>
        <Text style={styles.calBurnEmoji}>🔥</Text>
        <Text style={styles.calBurnTitle}>Estimated calories burned</Text>
      </View>

      {/* Weight input row */}
      <View style={styles.calBurnWeightRow}>
        <TextInput
          style={styles.calBurnWeightInput}
          placeholder="Your weight"
          placeholderTextColor="#D97706"
          keyboardType="numeric"
          value={weightInput}
          onChangeText={setWeightInput}
          onBlur={saveWeight}
          onSubmitEditing={saveWeight}
        />
        {/* kg / lbs toggle */}
        <View style={styles.calBurnUnitRow}>
          {["kg", "lbs"].map((u) => (
            <TouchableOpacity
              key={u}
              style={[styles.calBurnUnitBtn, unit === u && styles.calBurnUnitBtnActive]}
              onPress={() => setUnit(u)}
            >
              <Text style={[styles.calBurnUnitTxt, unit === u && styles.calBurnUnitTxtActive]}>
                {u}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <Text style={styles.calBurnKcal}>~{kcal.toLocaleString()} kcal</Text>
      <Text style={styles.calBurnSub}>per session · {val} {burn.label}</Text>
      <Text style={styles.calBurnNote}>
        {hasWeight
          ? `For ~${Math.round(weightKg)} kg · actual burn varies by speed & intensity`
          : "Enter your weight for a possible estimate"}
      </Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Inline Calorie Calculator (collapsible)
// ─────────────────────────────────────────────────────────────
const CAL_ACTIVITIES = [
  { key: "sedentary", label: "Sedentary", description: "Little/no exercise", emoji: "🛋️", multiplier: 1.2 },
  { key: "light",     label: "Light",     description: "1-3 days/week",      emoji: "🚶", multiplier: 1.375 },
  { key: "moderate",  label: "Moderate",  description: "3-5 days/week",      emoji: "🏃", multiplier: 1.55 },
  { key: "active",    label: "Active",    description: "6-7 days/week",      emoji: "💪", multiplier: 1.725 },
];

function InlineCalorieCalculator({ habitName }) {
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState("metric");
  const [gender, setGender] = useState("female");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [activity, setActivity] = useState("moderate");
  const [maintenance, setMaintenance] = useState(null);
  const [loss, setLoss] = useState(null);
  const [gain, setGain] = useState(null);
  const [bmi, setBmi] = useState(null);
  const [macros, setMacros] = useState(null);
  const [cyclePhase, setCyclePhase] = useState("");
  const [adjustment, setAdjustment] = useState(0);
  const [cycleModal, setCycleModal] = useState(false);
  const [cycleDay, setCycleDay] = useState("");
  const [cycleMonth, setCycleMonth] = useState("");
  const [cycleYear, setCycleYear] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [healthRaw, cycleRaw, calRaw] = await AsyncStorage.multiGet([
          "userHealthData", "cycleData", "calorieGoal",
        ]).then((pairs) => pairs.map(([, v]) => v));
        if (healthRaw) {
          const d = JSON.parse(healthRaw);
          setWeight(d.weight || "");
          setHeight(d.height || "");
          setBirthdate(d.birthdate || "");
          setGender(d.gender || "female");
          setUnit(d.unit || "metric");
          setActivity(d.activity || "moderate");
        }
        if (cycleRaw) {
          const c = JSON.parse(cycleRaw);
          if (c?.date) setCyclePhase(getCyclePhase(c.date));
        }
        if (calRaw) {
          const cal = JSON.parse(calRaw);
          setMaintenance(cal.maintenance);
          setLoss(cal.loss);
          setGain(cal.gain);
          if (cal.bmi) setBmi(cal.bmi);
          if (cal.macros) setMacros(cal.macros);
        }
      } catch (_) {}
    })();
  }, []);

  const saveCycleDate = async () => {
    const d = cycleDay.padStart(2, "0");
    const m = cycleMonth.padStart(2, "0");
    const y = cycleYear || new Date().getFullYear().toString();
    const dateStr = `${y}-${m}-${d}`;
    if (!cycleDay || !cycleMonth) return;
    try {
      await AsyncStorage.setItem("cycleData", JSON.stringify({ date: dateStr }));
    } catch (_) {}
    const newPhase = getCyclePhase(dateStr);
    setCyclePhase(newPhase);
    setCycleModal(false);
    // Recalculează automat dacă avem deja datele necesare
    if (weight && height && age) {
      const wRaw = Number(weight);
      const hRaw = Number(height);
      const a = Number(age);
      if (wRaw && hRaw && a) {
        const wKg = unit === "imperial" ? wRaw * 0.453592 : wRaw;
        const hCm = unit === "imperial" ? hRaw * 2.54 : hRaw;
        const bmr = gender === "female"
          ? 10 * wKg + 6.25 * hCm - 5 * a - 161
          : 10 * wKg + 6.25 * hCm - 5 * a + 5;
        const mult = CAL_ACTIVITIES.find(l => l.key === activity)?.multiplier ?? 1.55;
        const base = Math.round(bmr * mult);
        const adj = getCalorieAdjustment(newPhase);
        const final = base + adj;
        setAdjustment(adj);
        setMaintenance(final);
        setLoss(final - 400);
        setGain(final + 300);
        try {
          await AsyncStorage.setItem("calorieGoal",
            JSON.stringify({ maintenance: final, loss: final - 400, gain: final + 300, bmi, savedAt: new Date().toISOString() }));
        } catch (_) {}
      }
    }
  };

  const calculate = async () => {
    const wRaw = Number(weight);
    const hRaw = Number(height);
    // Support both birthdate (new) and age fallback (legacy)
    const a = (() => {
      if (birthdate) {
        const [dd, mm, yyyy] = birthdate.split("/");
        const birth = new Date(+yyyy, +mm - 1, +dd);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
        return age;
      }
      return 0;
    })();
    if (!wRaw || !hRaw || !a) return;
    const wKg = unit === "imperial" ? wRaw * 0.453592 : wRaw;
    const hCm = unit === "imperial" ? hRaw * 2.54 : hRaw;
    try {
      await AsyncStorage.setItem("userHealthData", JSON.stringify({ weight, height, birthdate, gender, unit, activity }));
    } catch (_) {}
    const bmr = gender === "female"
      ? 10 * wKg + 6.25 * hCm - 5 * a - 161
      : 10 * wKg + 6.25 * hCm - 5 * a + 5;
    const mult = CAL_ACTIVITIES.find((l) => l.key === activity)?.multiplier ?? 1.55;
    const base = Math.round(bmr * mult);
    const adj = gender === "female" && cyclePhase ? getCalorieAdjustment(cyclePhase) : 0;
    const final = base + adj;
    const bmiVal = parseFloat((wKg / Math.pow(hCm / 100, 2)).toFixed(1));

    // Macros
    const fiberG = gender === "female" ? 25 : 38;
    const buildMacros = (kcal, proteinMult) => {
      const pG = Math.round(wKg * proteinMult);
      const fG = Math.round((kcal * 0.28) / 9);
      const cG = Math.max(Math.round((kcal - pG * 4 - fG * 9) / 4), 0);
      const sG = Math.round((kcal * 0.10) / 4);
      return { protein: pG, proteinKcal: pG * 4, fat: fG, fatKcal: fG * 9, carbs: cG, carbsKcal: cG * 4, fiber: fiberG, sugar: sG };
    };
    const macrosVal = {
      loss:     buildMacros(final - 400, 2.2),
      maintain: buildMacros(final,       1.7),
      gain:     buildMacros(final + 300, 1.9),
    };

    setBmi(bmiVal);
    setMacros(macrosVal);
    setAdjustment(adj);
    setMaintenance(final);
    setLoss(final - 400);
    setGain(final + 300);
    try {
      await AsyncStorage.setItem("calorieGoal", JSON.stringify({
        maintenance: final, loss: final - 400, gain: final + 300,
        bmi: bmiVal, macros: macrosVal, savedAt: new Date().toISOString()
      }));
    } catch (_) {}
  };

  const getBmiStatus = (v) => {
    if (v < 18.5) return { label: "Underweight", color: "#3B82F6" };
    if (v < 25) return { label: "Normal", color: "#10B981" };
    if (v < 30) return { label: "Overweight", color: "#F59E0B" };
    return { label: "Obese", color: "#EF4444" };
  };

  return (
    <View style={cal.card}>
      {/* ── Header ── */}
      <TouchableOpacity style={cal.header} onPress={() => setOpen(o => !o)} activeOpacity={0.8}>
        <LinearGradient colors={["#A855F7", "#EC4899"]} style={cal.headerIcon}>
          <Text style={{ fontSize: 16 }}>🔥</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={cal.headerTitle}>Calorie Calculator</Text>
          <Text style={cal.headerSub}>
            {maintenance !== null
              ? `${maintenance} kcal maintenance · tap to ${open ? "collapse" : "edit"}`
              : "Tap to calculate your daily needs"}
          </Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color="#A855F7" />
      </TouchableOpacity>

      {/* ── Saved summary (collapsed) ── */}
      {!open && maintenance !== null && (
        <View style={cal.summaryRow}>
          <View style={cal.summaryChip}>
            <Text style={cal.summaryLabel}>Maintain</Text>
            <Text style={[cal.summaryVal, { color: "#7C3AED" }]}>{maintenance}</Text>
          </View>
          <View style={cal.summaryChip}>
            <Text style={cal.summaryLabel}>Loss</Text>
            <Text style={[cal.summaryVal, { color: "#EC4899" }]}>{loss}</Text>
          </View>
          <View style={cal.summaryChip}>
            <Text style={cal.summaryLabel}>Gain</Text>
            <Text style={[cal.summaryVal, { color: "#D97706" }]}>{gain}</Text>
          </View>
          {bmi && (() => {
            const bs = getBmiStatus(bmi);
            return (
              <View style={cal.summaryChip}>
                <Text style={cal.summaryLabel}>BMI</Text>
                <Text style={[cal.summaryVal, { color: bs.color }]}>{bmi}</Text>
              </View>
            );
          })()}
        </View>
      )}

      {/* ── Macro highlight — specific to habit type ── */}
      {maintenance !== null && macros && (() => {
        const isProtein = habitName?.toLowerCase().includes("protein");
        const isSugar   = habitName?.toLowerCase().includes("sugar");
        if (!isProtein && !isSugar) return null;
        const m = macros.maintain;
        return (
          <View style={cal.macroHighlight}>
            {isProtein && (
              <>
                <Text style={cal.macroHighlightTitle}>🍗 Your Protein Goal</Text>
                <View style={cal.macroHighlightRow}>
                  {[
                    { label: "Weight Loss",   val: macros.loss.protein,     note: "2.2g/kg", color: "#EC4899" },
                    { label: "Maintenance",   val: macros.maintain.protein, note: "1.7g/kg", color: "#7C3AED" },
                    { label: "Weight Gain",   val: macros.gain.protein,     note: "1.9g/kg", color: "#F59E0B" },
                  ].map(item => (
                    <View key={item.label} style={cal.macroHighlightChip}>
                      <Text style={[cal.macroHighlightVal, { color: item.color }]}>{item.val}g</Text>
                      <Text style={cal.macroHighlightKcal}>{item.val * 4} kcal</Text>
                      <Text style={cal.macroHighlightLabel}>{item.label}</Text>
                      <Text style={cal.macroHighlightNote}>{item.note}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            {isSugar && (
              <>
                <Text style={cal.macroHighlightTitle}>🍬 Max Daily Sugar</Text>
                <View style={[cal.macroHighlightChip, { alignSelf: "center", paddingHorizontal: 24 }]}>
                  <Text style={[cal.macroHighlightVal, { color: "#EC4899", fontSize: 32 }]}>
                    {"< "}{m.sugar}g
                  </Text>
                  <Text style={cal.macroHighlightKcal}>{m.sugar * 4} kcal</Text>
                  <Text style={cal.macroHighlightLabel}>Added sugars limit</Text>
                  <Text style={cal.macroHighlightNote}>WHO: max 10% of calories</Text>
                </View>
              </>
            )}
          </View>
        );
      })()}

      {open && (
        <View style={cal.body}>
          {/* Unit toggle */}
          <View style={cal.seg}>
            {["metric", "imperial"].map(u => (
              <TouchableOpacity key={u} style={[cal.segBtn, unit === u && cal.segActive]} onPress={() => setUnit(u)}>
                <Text style={[cal.segTxt, unit === u && cal.segTxtActive]}>
                  {u === "metric" ? "kg / cm" : "lbs / in"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Gender */}
          <View style={cal.row}>
            {["female", "male"].map(g => (
              <TouchableOpacity
                key={g}
                style={[cal.genderBtn, gender === g && (g === "female" ? cal.genderF : cal.genderM)]}
                onPress={() => setGender(g)}
              >
                <Text style={[cal.genderTxt, gender === g && (g === "female" ? { color: "#EC4899" } : { color: "#2563EB" })]}>
                  {g === "female" ? "♀ Female" : "♂ Male"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Weight + Height side by side */}
          <View style={cal.row}>
            <View style={{ flex: 1 }}>
              <Text style={cal.label}>{unit === "imperial" ? "Weight (lbs)" : "Weight (kg)"}</Text>
              <TextInput style={cal.input} keyboardType="numeric"
                placeholder={unit === "imperial" ? "154" : "70"} placeholderTextColor="#C4B5FD"
                value={weight} onChangeText={setWeight} />
            </View>
            <View style={{ width: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={cal.label}>{unit === "imperial" ? "Height (in)" : "Height (cm)"}</Text>
              <TextInput style={cal.input} keyboardType="numeric"
                placeholder={unit === "imperial" ? "67" : "170"} placeholderTextColor="#C4B5FD"
                value={height} onChangeText={setHeight} />
            </View>
          </View>

          {/* Birthdate */}
          <Text style={cal.label}>Date of Birth</Text>
          <BirthdatePicker value={birthdate} onChange={setBirthdate} accentColor="#A855F7" />

          {/* Activity */}
          <Text style={cal.label}>Activity Level</Text>
          <View style={cal.actGrid}>
            {CAL_ACTIVITIES.map(lv => (
              <TouchableOpacity
                key={lv.key}
                style={[cal.actBtn, activity === lv.key && cal.actBtnActive]}
                onPress={() => setActivity(lv.key)}
              >
                <Text style={cal.actEmoji}>{lv.emoji}</Text>
                <Text style={[cal.actLabel, activity === lv.key && cal.actLabelActive]}>{lv.label}</Text>
                <Text style={cal.actDesc}>{lv.description}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Cycle link */}
          {gender === "female" && (
            <>
              <View style={cyclePhase ? cal.cycleConnected : cal.cycleBanner}>
                <Text style={{ fontSize: 16 }}>{cyclePhase ? "✅" : "🌸"}</Text>
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => {
                    const today = new Date();
                    setCycleDay(String(today.getDate()));
                    setCycleMonth(String(today.getMonth() + 1));
                    setCycleYear(String(today.getFullYear()));
                    setCycleModal(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={cyclePhase ? cal.cycleConnTxt : cal.cycleBannerTxt}>
                    {cyclePhase
                      ? `Cycle connected · ${cyclePhase} phase — tap to update`
                      : "Link Cycle Tracker for phase-based adjustment"}
                  </Text>
                </TouchableOpacity>
                {cyclePhase ? (
                  <TouchableOpacity
                    onPress={async () => {
                      await AsyncStorage.removeItem("cycleData");
                      setCyclePhase("");
                      setAdjustment(0);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={18} color="#EF4444" />
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="chevron-forward" size={14} color="#EC4899" />
                )}
              </View>

              <Modal visible={cycleModal} transparent animationType="slide">
                <KeyboardAvoidingView
                  style={{ flex: 1 }}
                  behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                  <TouchableOpacity
                    style={cal.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setCycleModal(false)}
                  >
                    <TouchableOpacity activeOpacity={1} style={cal.modalSheet}>
                      <View style={cal.modalHandle} />
                      <Text style={cal.modalTitle}>🌸 First day of last period</Text>
                      <Text style={cal.modalSub}>Enter the date your last period started</Text>

                      <View style={cal.modalDateRow}>
                        <View style={cal.modalDateField}>
                          <Text style={cal.modalDateLabel}>Day</Text>
                          <TextInput
                            style={cal.modalDateInput}
                            keyboardType="numeric"
                            maxLength={2}
                            placeholder="DD"
                            placeholderTextColor="#C4B5FD"
                            value={cycleDay}
                            onChangeText={setCycleDay}
                          />
                        </View>
                        <View style={cal.modalDateField}>
                          <Text style={cal.modalDateLabel}>Month</Text>
                          <TextInput
                            style={cal.modalDateInput}
                            keyboardType="numeric"
                            maxLength={2}
                            placeholder="MM"
                            placeholderTextColor="#C4B5FD"
                            value={cycleMonth}
                            onChangeText={setCycleMonth}
                          />
                        </View>
                        <View style={cal.modalDateField}>
                          <Text style={cal.modalDateLabel}>Year</Text>
                          <TextInput
                            style={cal.modalDateInput}
                            keyboardType="numeric"
                            maxLength={4}
                            placeholder="YYYY"
                            placeholderTextColor="#C4B5FD"
                            value={cycleYear}
                            onChangeText={setCycleYear}
                          />
                        </View>
                      </View>

                      <TouchableOpacity style={cal.modalSaveBtn} onPress={saveCycleDate}>
                        <Text style={cal.modalSaveTxt}>Save & Connect ✓</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={cal.modalCancelBtn} onPress={() => setCycleModal(false)}>
                        <Text style={cal.modalCancelTxt}>Cancel</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  </TouchableOpacity>
                </KeyboardAvoidingView>
              </Modal>
            </>
          )}

          {/* Cycle phase info card — shown immediately after connecting, even before calculating */}
          {gender === "female" && cyclePhase && maintenance === null && (() => {
            const mood = getMoodInfo(cyclePhase);
            const adj = getCalorieAdjustment(cyclePhase);
            return (
              <View style={[cal.phaseCard, { borderColor: mood.color + "44", marginBottom: 14 }]}>
                <Text style={cal.phaseTitle}>{mood.emoji} {cyclePhase} phase</Text>
                <Text style={cal.phaseSub}>{getPhaseAdvice(cyclePhase)}</Text>
                {adj !== 0 && (
                  <Text style={[cal.phaseAdj, { color: adj > 0 ? "#D97706" : "#059669" }]}>
                    {adj > 0 ? "+" : ""}{adj} kcal will be adjusted in your calculation
                  </Text>
                )}
              </View>
            );
          })()}

          {/* Calculate button */}
          <TouchableOpacity style={cal.calcBtn} onPress={calculate} activeOpacity={0.85}>
            <Text style={cal.calcBtnTxt}>Calculate</Text>
          </TouchableOpacity>

          {/* Results */}
          {maintenance !== null && (
            <View style={cal.results}>
              {gender === "female" && cyclePhase && (() => {
                const mood = getMoodInfo(cyclePhase);
                return (
                  <View style={[cal.phaseCard, { borderColor: mood.color + "44" }]}>
                    <Text style={cal.phaseTitle}>{mood.emoji} {cyclePhase} phase</Text>
                    <Text style={cal.phaseSub}>{getPhaseAdvice(cyclePhase)}</Text>
                    {adjustment !== 0 && (
                      <Text style={[cal.phaseAdj, { color: adjustment > 0 ? "#D97706" : "#059669" }]}>
                        {adjustment > 0 ? "+" : ""}{adjustment} kcal adjusted
                      </Text>
                    )}
                  </View>
                );
              })()}

              {/* 3 cards side by side */}
              <View style={cal.resultRow}>
                <View style={[cal.resultChip, { borderTopColor: "#7C3AED" }]}>
                  <Text style={cal.chipLabel}>Maintain</Text>
                  <Text style={[cal.chipVal, { color: "#7C3AED" }]}>{maintenance}</Text>
                  <Text style={cal.chipUnit}>kcal</Text>
                </View>
                <View style={[cal.resultChip, { borderTopColor: "#EC4899" }]}>
                  <Text style={cal.chipLabel}>Loss</Text>
                  <Text style={[cal.chipVal, { color: "#EC4899" }]}>{loss}</Text>
                  <Text style={cal.chipUnit}>kcal</Text>
                </View>
                <View style={[cal.resultChip, { borderTopColor: "#F59E0B" }]}>
                  <Text style={cal.chipLabel}>Gain</Text>
                  <Text style={[cal.chipVal, { color: "#D97706" }]}>{gain}</Text>
                  <Text style={cal.chipUnit}>kcal</Text>
                </View>
              </View>

              {bmi && (() => {
                const bs = getBmiStatus(bmi);
                return (
                  <View style={[cal.bmiRow, { backgroundColor: bs.color + "12" }]}>
                    <Text style={cal.bmiLabel}>BMI</Text>
                    <Text style={[cal.bmiVal, { color: bs.color }]}>{bmi}</Text>
                    <Text style={[cal.bmiStatus, { color: bs.color }]}>{bs.label}</Text>
                  </View>
                );
              })()}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const cal = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 22,
    marginTop: 10,
    shadowColor: "#A855F7",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 15, fontWeight: "700", color: "#1C1028" },
  headerSub:   { fontSize: 12, color: "#9CA3AF", marginTop: 2 },

  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 8,
  },
  summaryChip: {
    flex: 1,
    backgroundColor: "#F7F8FA",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  summaryLabel: { fontSize: 10, fontWeight: "600", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.3 },
  summaryVal:   { fontSize: 16, fontWeight: "800", marginTop: 2 },

  macroHighlight: {
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: "#F9F5FF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E9D5FF",
  },
  macroHighlightTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#5B21B6",
    marginBottom: 12,
  },
  macroHighlightRow: {
    flexDirection: "row",
    gap: 8,
  },
  macroHighlightChip: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  macroHighlightVal:   { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  macroHighlightKcal:  { fontSize: 11, color: "#9CA3AF", fontWeight: "600", marginTop: 2 },
  macroHighlightLabel: { fontSize: 10, fontWeight: "700", color: "#374151", marginTop: 4 },
  macroHighlightNote:  { fontSize: 9,  color: "#A78BFA", fontWeight: "600", marginTop: 1 },

  body: { paddingHorizontal: 16, paddingBottom: 18 },

  seg: { flexDirection: "row", backgroundColor: "#F3F4F6", borderRadius: 12, padding: 3, marginBottom: 14 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center" },
  segActive: { backgroundColor: "white", shadowColor: "#000", shadowOpacity: 0.07, shadowRadius: 4, elevation: 2 },
  segTxt:       { fontSize: 13, color: "#9CA3AF", fontWeight: "500" },
  segTxtActive: { color: "#7C3AED", fontWeight: "700" },

  row: { flexDirection: "row", gap: 10, marginBottom: 14 },

  genderBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: "center", backgroundColor: "#F3F4F6" },
  genderF:   { backgroundColor: "#FCE7F3" },
  genderM:   { backgroundColor: "#DBEAFE" },
  genderTxt: { fontSize: 14, color: "#6B7280", fontWeight: "600" },

  label: { fontSize: 12, fontWeight: "700", color: "#6B7280", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.3 },
  input: {
    backgroundColor: "#F7F8FA",
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    fontWeight: "600",
    color: "#1C1028",
    marginBottom: 14,
  },

  actGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  actBtn:       { width: "47%", backgroundColor: "#F7F8FA", borderRadius: 14, padding: 10, borderWidth: 1.5, borderColor: "transparent" },
  actBtnActive: { backgroundColor: "#EDE9FE", borderColor: "#A855F7" },
  actEmoji:      { fontSize: 18, marginBottom: 3 },
  actLabel:      { fontSize: 13, fontWeight: "700", color: "#374151" },
  actLabelActive:{ color: "#7C3AED" },
  actDesc:       { fontSize: 11, color: "#9CA3AF", marginTop: 1 },

  cycleBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: "#FDF2F8", borderRadius: 12,
    padding: 12, marginBottom: 14,
    borderWidth: 1, borderColor: "#F9A8D4",
  },
  cycleBannerTxt: { fontSize: 12, color: "#BE185D", fontWeight: "600" },
  cycleConnected: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: "#ECFDF5", borderRadius: 12,
    padding: 12, marginBottom: 14,
    borderWidth: 1, borderColor: "#6EE7B7",
  },
  cycleConnTxt: { fontSize: 12, color: "#065F46", fontWeight: "600" },

  calcBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  calcBtnTxt: { color: "white", fontWeight: "800", fontSize: 15 },

  results: { gap: 10, marginTop: 16 },

  phaseCard: {
    backgroundColor: "#FAFAFA", borderRadius: 14,
    padding: 12, borderWidth: 1.5,
  },
  phaseTitle: { fontSize: 13, fontWeight: "700", color: "#1C1028", marginBottom: 2 },
  phaseSub:   { fontSize: 12, color: "#6B7280", marginBottom: 4 },
  phaseAdj:   { fontSize: 13, fontWeight: "700" },

  resultRow: { flexDirection: "row", gap: 8 },
  resultChip: {
    flex: 1, backgroundColor: "#F7F8FA",
    borderRadius: 14, padding: 12,
    alignItems: "center",
    borderTopWidth: 3,
  },
  chipLabel: { fontSize: 10, fontWeight: "700", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 4 },
  chipVal:   { fontSize: 20, fontWeight: "800" },
  chipUnit:  { fontSize: 11, color: "#9CA3AF", marginTop: 1 },

  bmiRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  bmiLabel:  { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  bmiVal:    { fontSize: 18, fontWeight: "800" },
  bmiStatus: { fontSize: 12, fontWeight: "600" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "white",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 40,
  },
  modalHandle: {
    width: 40, height: 4,
    backgroundColor: "#E5E7EB",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: "#1C1028", marginBottom: 6 },
  modalSub:   { fontSize: 13, color: "#9CA3AF", marginBottom: 20 },
  modalDateRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  modalDateField: { flex: 1 },
  modalDateLabel: { fontSize: 11, fontWeight: "700", color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 },
  modalDateInput: {
    backgroundColor: "#F7F8FA",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    fontSize: 18,
    fontWeight: "700",
    color: "#1C1028",
    textAlign: "center",
  },
  modalSaveBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
    marginBottom: 10,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  modalSaveTxt:   { color: "white", fontWeight: "800", fontSize: 15 },
  modalCancelBtn: { alignItems: "center", paddingVertical: 10 },
  modalCancelTxt: { color: "#9CA3AF", fontWeight: "600", fontSize: 14 },
});

// ─────────────────────────────────────────────────────────────
// Main HabitDetails screen
// ─────────────────────────────────────────────────────────────
export default function HabitDetails() {
  const { habitName } = useLocalSearchParams();
  const { habits, updateHabit, removeHabit } = useHabits();
  const { t } = useLanguage();
  const [editingParam, setEditingParam] = useState(null);
  const [editingValue, setEditingValue] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editingHours, setEditingHours] = useState("0");
  const [editingMinutes, setEditingMinutes] = useState("0");
  const [localScheduleDays, setLocalScheduleDays] = useState(null);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);

  const handleDelete = () => {
    Alert.alert(
      "Delete habit",
      `Are you sure you want to delete "${habitName}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const habit = habits.find((h) => h.name === habitName);
            if (habit) {
              await cancelHabitReminder(habit.id ?? habit.name);
              await removeHabit(habit.id ?? habit.name);
            }
            router.back();
          },
        },
      ],
    );
  };

  const habitDef = ALL_HABITS.find((h) => h.name === habitName);
  const savedHabit = habits.find((h) => h.name === habitName);

  useEffect(() => {
    setLocalScheduleDays(savedHabit?.params?.scheduleDays || null);
    const r = savedHabit?.params?.reminder;
    if (r) {
      setReminderEnabled(true);
      setReminderHour(r.hour ?? 8);
      setReminderMinute(r.minute ?? 0);
    } else {
      setReminderEnabled(false);
    }
  }, [savedHabit]);

  const saveReminder = async () => {
    const habit = savedHabit;
    if (!habit) return;
    const key = habit.id ?? habitName;
    if (reminderEnabled) {
      await updateHabit(habit.id ?? habitName, {
        params: { ...habit.params, reminder: { hour: reminderHour, minute: reminderMinute } },
      });
      await scheduleHabitReminder(key, habitName, habit.emoji || "⭐", reminderHour, reminderMinute);
    } else {
      const { reminder: _r, ...restParams } = habit.params || {};
      await updateHabit(habit.id ?? habitName, { params: restParams });
      await cancelHabitReminder(key);
    }
  };

  const formatDuration = (val) => {
    const m = parseInt(val) || 0;
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h}h` : `${h}h ${rem}min`;
  };

  const WEEK_DAYS_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const toggleScheduleDay = async (day) => {
    const current = localScheduleDays || [];
    const updated = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort(
          (a, b) => WEEK_DAYS_ORDER.indexOf(a) - WEEK_DAYS_ORDER.indexOf(b)
        );
    setLocalScheduleDays(updated.length ? updated : null);
    const habit = savedHabit;
    if (!habit) return;
    await updateHabit(habit.id ?? habitName, {
      params: {
        ...habit.params,
        scheduleDays: updated.length ? updated : undefined,
      },
    });
  };

  const emoji = habitDef?.emoji || savedHabit?.emoji || "⭐";
  const category = habitDef?.category || "";
  const paramDefs = habitDef?.params || [];
  const trackerType = habitDef?.trackerType || null;

  const streak = savedHabit?.streak || 0;
  const daysLeft = savedHabit?.daysLeft ?? 0;
  const goalDays = savedHabit?.goalDays || 30;
  const savedParams = savedHabit?.params || {};

  const daysCompleted = goalDays - daysLeft;
  const progressPct =
    goalDays > 0 ? Math.round((daysCompleted / goalDays) * 100) : 0;

  // Detect tracker
  const isWater =
    trackerType === "water" || habitName?.toLowerCase().includes("water");
  const isSmoking =
    trackerType === "smoking" || habitName?.toLowerCase().includes("smok");
  const isFasting = trackerType === "fasting";
  const isTasks = trackerType === "tasks";
  const isLanguage = trackerType === "language";
  const isSleep = trackerType === "sleep";
  const isFinance = trackerType === "finance";
  const isSpecial =
    isWater ||
    isSmoking ||
    isFasting ||
    isTasks ||
    isLanguage ||
    isSleep ||
    isFinance;

  const firstParam = paramDefs.find((p) => p.key !== "days");
  const isCountable =
    firstParam &&
    ["timesPerDay", "mealsPerDay", "maxCups"].includes(firstParam.key);
  const isDuration =
    firstParam &&
    ["duration", "minutes", "hours", "distance", "steps", "pages", "laps", "maxMinutes"].includes(firstParam.key);
  const isSimple = !firstParam || (!isCountable && !isDuration);

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          {editMode ? (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => { setEditMode(false); setEditingParam(null); }}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnTxt}>Cancel</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={22} color="#9B72CF" />
              <Text style={styles.backText}>{t("back")}</Text>
            </TouchableOpacity>
          )}

          {editMode ? (
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={async () => { await saveReminder(); setEditMode(false); setEditingParam(null); }}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnTxt}>Save</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => setEditMode(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="pencil-outline" size={15} color="#7C3AED" />
              <Text style={styles.editBtnTxt}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={styles.title}>{habitName}</Text>
        {category ? <Text style={styles.category}>{category}</Text> : null}

        {savedHabit && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("progress_card")}</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{streak}</Text>
                <Text style={styles.statLabel}>{t("streak_label")}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{daysCompleted}</Text>
                <Text style={styles.statLabel}>{t("done_label")}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{daysLeft}</Text>
                <Text style={styles.statLabel}>{t("left_label")}</Text>
              </View>
            </View>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${progressPct}%` }]} />
            </View>
            <Text style={styles.barLabel}>
              {progressPct}% {t("complete_label")} · {goalDays} {t("days_unit")}
            </Text>
            {paramDefs
              .filter((p) => p.key !== "days" && savedParams[p.key])
              .map((p) => (
                <View key={p.key} style={styles.paramRow}>
                  <Text style={styles.paramLabel}>{p.label}</Text>
                  {editingParam === p.key ? (
                    p.unit === "min" ? (
                      // Hours + minutes dual input
                      <View style={styles.durationEditRow}>
                        <TextInput
                          style={styles.durationPartInput}
                          value={editingHours}
                          onChangeText={setEditingHours}
                          keyboardType="numeric"
                          autoFocus
                          returnKeyType="next"
                          onSubmitEditing={async () => {
                            const total = (parseInt(editingHours) || 0) * 60 + (parseInt(editingMinutes) || 0);
                            if (total > 0) {
                              await updateHabit(savedHabit.id ?? habitName, {
                                params: { ...savedParams, [p.key]: String(total) },
                              });
                            }
                            setEditingParam(null);
                          }}
                          onBlur={async () => {
                            const total = (parseInt(editingHours) || 0) * 60 + (parseInt(editingMinutes) || 0);
                            if (total > 0) {
                              await updateHabit(savedHabit.id ?? habitName, {
                                params: { ...savedParams, [p.key]: String(total) },
                              });
                            }
                            setEditingParam(null);
                          }}
                        />
                        <Text style={styles.durationPartLabel}>h</Text>
                        <TextInput
                          style={styles.durationPartInput}
                          value={editingMinutes}
                          onChangeText={setEditingMinutes}
                          keyboardType="numeric"
                          returnKeyType="done"
                        />
                        <Text style={styles.durationPartLabel}>min</Text>
                      </View>
                    ) : (
                      <View style={styles.paramEditRow}>
                        <TextInput
                          style={styles.paramInput}
                          value={editingValue}
                          onChangeText={setEditingValue}
                          keyboardType={p.keyboardType || "default"}
                          autoFocus
                          onBlur={async () => {
                            if (editingValue.trim()) {
                              await updateHabit(
                                savedHabit.id ?? habitName,
                                { params: { ...savedParams, [p.key]: editingValue.trim() } }
                              );
                            }
                            setEditingParam(null);
                          }}
                          returnKeyType="done"
                          onSubmitEditing={async () => {
                            if (editingValue.trim()) {
                              await updateHabit(
                                savedHabit.id ?? habitName,
                                { params: { ...savedParams, [p.key]: editingValue.trim() } }
                              );
                            }
                            setEditingParam(null);
                          }}
                        />
                        {p.unit ? <Text style={styles.paramUnit}>{p.unit}</Text> : null}
                      </View>
                    )
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        if (!editMode) return;
                        setEditingParam(p.key);
                        if (p.unit === "min") {
                          const total = parseInt(savedParams[p.key]) || 0;
                          setEditingHours(String(Math.floor(total / 60)));
                          setEditingMinutes(String(total % 60));
                        } else {
                          setEditingValue(savedParams[p.key] || "");
                        }
                      }}
                      activeOpacity={editMode ? 0.7 : 1}
                    >
                      <Text style={styles.paramValue}>
                        {p.unit === "min"
                          ? formatDuration(savedParams[p.key])
                          : `${savedParams[p.key]}${p.unit ? ` ${p.unit}` : ""}`}
                        {editMode ? " ✎" : ""}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}

            {/* Schedule days row */}
            {savedHabit && (localScheduleDays?.length > 0 || editMode) && (
              <View style={styles.paramRow}>
                <Text style={styles.paramLabel}>Schedule</Text>
                {editMode ? (
                  <View style={styles.scheduleDaysWrap}>
                    {WEEK_DAYS_ORDER.map((day) => {
                      const active = (localScheduleDays || []).includes(day);
                      return (
                        <TouchableOpacity
                          key={day}
                          style={[styles.schedChip, active && styles.schedChipActive]}
                          onPress={() => toggleScheduleDay(day)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.schedChipTxt, active && styles.schedChipTxtActive]}>
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.scheduleDaysWrap}>
                    {(localScheduleDays || []).map((day) => (
                      <View key={day} style={styles.schedChipActive}>
                        <Text style={styles.schedChipTxtActive}>{day}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
            {/* Reminder row */}
            <View style={styles.reminderRow}>
              <TouchableOpacity
                style={styles.reminderLeft}
                onPress={() => editMode && setReminderEnabled((v) => !v)}
                activeOpacity={editMode ? 0.8 : 1}
              >
                <Text style={styles.reminderRowIcon}>🔔</Text>
                <View>
                  <Text style={styles.reminderRowTitle}>Daily Reminder</Text>
                  <Text style={styles.reminderRowSub}>
                    {reminderEnabled
                      ? `${String(reminderHour).padStart(2, "0")}:${String(reminderMinute).padStart(2, "0")}`
                      : "No reminder"}
                  </Text>
                </View>
              </TouchableOpacity>
              <View style={[styles.toggleTrack, reminderEnabled && styles.toggleTrackOn]}>
                <TouchableOpacity
                  onPress={() => editMode && setReminderEnabled((v) => !v)}
                  disabled={!editMode}
                  activeOpacity={0.8}
                >
                  <View style={[styles.toggleThumb, reminderEnabled && styles.toggleThumbOn]} />
                </TouchableOpacity>
              </View>
            </View>

            {reminderEnabled && editMode && (
              <View style={styles.timePickerInline}>
                <View style={styles.timePickerRow}>
                  <View style={styles.timeUnit}>
                    <TouchableOpacity onPress={() => setReminderHour((h) => (h + 1) % 24)}>
                      <Text style={styles.timeBtnTxt}>▲</Text>
                    </TouchableOpacity>
                    <Text style={styles.timeValue}>{String(reminderHour).padStart(2, "0")}</Text>
                    <TouchableOpacity onPress={() => setReminderHour((h) => (h - 1 + 24) % 24)}>
                      <Text style={styles.timeBtnTxt}>▼</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.timeSep}>:</Text>
                  <View style={styles.timeUnit}>
                    <TouchableOpacity onPress={() => setReminderMinute((m) => (m + 5) % 60)}>
                      <Text style={styles.timeBtnTxt}>▲</Text>
                    </TouchableOpacity>
                    <Text style={styles.timeValue}>{String(reminderMinute).padStart(2, "0")}</Text>
                    <TouchableOpacity onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}>
                      <Text style={styles.timeBtnTxt}>▼</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {savedHabit && <WeeklyStatsCard habit={savedHabit} />}
        {savedHabit && <MonthlyProgressChart habit={savedHabit} />}
        {savedHabit && <NotesHistory habit={savedHabit} />}

        {savedHabit && habitName?.toLowerCase().includes("gym") && (
          <GymNotesCard habit={savedHabit} editMode={editMode} />
        )}

        {savedHabit && habitDef?.caloriesBurn && (
          <CalorieBurnCard habitDef={habitDef} savedParams={savedParams} />
        )}
        {savedHabit && isWater && <WaterTracker habit={savedHabit} />}
        {savedHabit && isSmoking && <SmokingTracker habit={savedHabit} />}
        {savedHabit && isFasting && <FastingTracker habit={savedHabit} />}
        {savedHabit && isTasks && <TasksTracker habit={savedHabit} />}
        {savedHabit && isLanguage && <LanguageTracker habit={savedHabit} />}
        {savedHabit && isSleep && <SleepTrackerEmbed habit={savedHabit} />}
        {savedHabit && isFinance && <FinanceTracker habit={savedHabit} />}
        {savedHabit && !isSpecial && isCountable && (
          <CountableTracker habit={savedHabit} paramDef={firstParam} />
        )}
        {savedHabit && !isSpecial && isDuration && (
          <DurationTracker habit={savedHabit} paramDef={firstParam} />
        )}
        {savedHabit && !isSpecial && isSimple && (
          <SimpleTracker habit={savedHabit} />
        )}

        {savedHabit && habitDef?.toolLink === "/tools/calorieCalculator" && (
          <InlineCalorieCalculator habitName={habitName} />
        )}

        <TouchableOpacity
          style={styles.deleteHabitBtn}
          onPress={handleDelete}
          activeOpacity={0.8}
        >
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
          <Text style={styles.deleteHabitTxt}>Delete Habit</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 8,
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  cancelBtnTxt: {
    fontSize: 16,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  saveBtn: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  saveBtnTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "white",
  },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  editBtnTxt: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7C3AED",
  },
  calorieToolBtn: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    backgroundColor: "white",
    borderRadius: 18,
    padding: 16,
    marginTop: 8,
    gap: 12,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  calorieToolEmoji: {
    fontSize: 28,
  },
  calorieToolTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1C1028",
    marginBottom: 2,
  },
  calorieToolSub: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  deleteHabitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 16,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FECACA",
    backgroundColor: "#FFF5F5",
  },
  deleteHabitTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "#EF4444",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  backText: {
    fontSize: 17,
    color: "#9B72CF",
    fontWeight: "600",
    marginLeft: 2,
  },
  emoji: { fontSize: 60, marginBottom: 10 },
  title: { fontSize: 28, fontWeight: "700", color: "#2F3A4A", marginBottom: 4 },
  category: { color: "#888", marginBottom: 24, fontSize: 14 },
  card: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 16,
  },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
  },
  statValue: { fontSize: 22, fontWeight: "800", color: "#7C3AED" },
  statLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 2 },
  barBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    marginBottom: 6,
  },
  barFill: { height: "100%", borderRadius: 8, backgroundColor: "#A855F7" },
  barLabel: { fontSize: 12, color: "#9CA3AF", marginBottom: 4 },
  paramRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    marginTop: 4,
  },
  paramLabel: { fontSize: 13, color: "#6B7280", flex: 1 },
  paramValue: { fontSize: 13, fontWeight: "600", color: "#7C3AED" },
  paramEditRow: { flexDirection: "row", alignItems: "center", gap: 6 },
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
  paramUnit: { fontSize: 13, color: "#9CA3AF" },
  durationEditRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  durationPartInput: {
    fontSize: 15,
    fontWeight: "700",
    color: "#374151",
    borderBottomWidth: 1.5,
    borderBottomColor: "#7C3AED",
    minWidth: 40,
    paddingVertical: 2,
    paddingHorizontal: 4,
    textAlign: "center",
  },
  durationPartLabel: { fontSize: 13, color: "#9CA3AF", fontWeight: "600" },
  scheduleDaysWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flex: 1,
    justifyContent: "flex-end",
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 14,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  reminderRowIcon: { fontSize: 18 },
  reminderRowTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },
  reminderRowSub: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 1,
  },
  toggleTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#D1D5DB",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  toggleTrackOn: { backgroundColor: "#7C3AED" },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "white",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleThumbOn: { alignSelf: "flex-end" },
  timePickerInline: {
    marginTop: 12,
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  timePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timeUnit: { alignItems: "center", gap: 2 },
  timeBtnTxt: {
    fontSize: 14,
    color: "#7C3AED",
    fontWeight: "700",
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  timeValue: {
    fontSize: 32,
    fontWeight: "800",
    color: "#2F3A4A",
    minWidth: 52,
    textAlign: "center",
  },
  timeSep: {
    fontSize: 32,
    fontWeight: "800",
    color: "#9CA3AF",
    marginBottom: 2,
  },

  schedChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
  },
  schedChipActive: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "#EDE9FE",
    borderWidth: 1.5,
    borderColor: "#7C3AED",
  },
  schedChipTxt: { fontSize: 12, fontWeight: "700", color: "#9CA3AF" },
  schedChipTxtActive: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },

  gymCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  gymCardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1C1028",
    marginBottom: 14,
  },
  gymDayRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 12,
  },
  gymDayRowToday: {
    backgroundColor: "#FAF5FF",
    borderRadius: 12,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderBottomWidth: 0,
    marginBottom: 1,
  },
  gymDayBadge: {
    width: 90,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  gymDayBadgeToday: {},
  gymDayLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  gymDayLabelToday: {
    color: "#7C3AED",
    fontWeight: "700",
  },
  gymTodayTag: {
    fontSize: 10,
    fontWeight: "700",
    color: "#A855F7",
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gymNoteText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#1C1028",
  },
  gymNoteEmpty: {
    color: "#D1D5DB",
    fontStyle: "italic",
    fontWeight: "400",
  },
  gymNoteInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#7C3AED",
    backgroundColor: "#EDE9FE",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  calBurnCard: {
    width: "100%",
    backgroundColor: "#FFF7ED",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  calBurnHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  calBurnEmoji: { fontSize: 22 },
  calBurnTitle: { fontSize: 14, fontWeight: "700", color: "#92400E" },
  calBurnWeightRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  calBurnWeightInput: {
    flex: 1,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: "#92400E",
    fontWeight: "600",
  },
  calBurnUnitRow: { flexDirection: "row", gap: 4 },
  calBurnUnitBtn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: "#FEF3C7", borderWidth: 1, borderColor: "#FCD34D" },
  calBurnUnitBtnActive: { backgroundColor: "#EA580C", borderColor: "#EA580C" },
  calBurnUnitTxt: { fontSize: 13, fontWeight: "700", color: "#B45309" },
  calBurnUnitTxtActive: { color: "white" },
  calBurnKcal: { fontSize: 36, fontWeight: "800", color: "#EA580C", marginBottom: 2 },
  calBurnSub: { fontSize: 13, color: "#B45309", marginBottom: 6 },
  calBurnNote: { fontSize: 11, color: "#D97706", fontStyle: "italic" },

  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#000",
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

  // Water
  waterProgressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  waterDrank: { fontSize: 20, fontWeight: "800", color: "#1D4ED8" },
  overGoalText: { fontSize: 14, color: "#10B981" },
  waterGoalText: { fontSize: 13, color: "#9CA3AF" },
  barBgBlue: {
    width: "100%",
    height: 8,
    backgroundColor: "#DBEAFE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 4,
  },
  barFillBlue: { height: "100%", backgroundColor: "#3B82F6", borderRadius: 99 },
  percentText: {
    fontSize: 12,
    color: "#93C5FD",
    fontWeight: "600",
    marginBottom: 14,
    textAlign: "right",
  },
  cupsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 6,
  },
  cupsHint: {
    fontSize: 11,
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 14,
  },
  quickRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  quickBtn: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  quickBtnText: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  mythBanner: {
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#3B82F6",
  },
  mythText: {
    fontSize: 13,
    color: "#1D4ED8",
    lineHeight: 19,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 16,
  },
  calcToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
  },
  calcToggleText: { fontSize: 13, color: "#2563EB", fontWeight: "600" },
  calcBox: {
    marginTop: 14,
    backgroundColor: "#F8FAFF",
    borderRadius: 14,
    padding: 14,
  },
  calcLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  calcRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  calcInput: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: "#333",
  },
  calcBtn: {
    backgroundColor: "#3B82F6",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  calcBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  calcHint: { fontSize: 11, color: "#9CA3AF" },

  // Smoking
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

  // Fasting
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

  // Tasks
  tasksHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  tasksProgress: { fontSize: 13, color: "#7C3AED", fontWeight: "700" },
  addTaskBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 12,
  },
  addTaskBtnText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  addTaskForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  taskInput: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  priorityRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  priorityChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
  },
  priorityChipText: { fontSize: 12, fontWeight: "700" },
  deadlineInput: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  saveTaskBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveTaskBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  tasksEmpty: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 20,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  taskRowDone: { opacity: 0.5 },
  taskCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#A855F7",
    alignItems: "center",
    justifyContent: "center",
  },
  taskCheckDone: { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  taskText: { fontSize: 14, fontWeight: "600", color: "#1F2937" },
  taskTextDone: { textDecorationLine: "line-through", color: "#9CA3AF" },
  taskMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  taskMetaText: { fontSize: 11, color: "#9CA3AF" },
  taskDeadline: { fontSize: 11, color: "#9CA3AF" },

  // Language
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

  // Finance
  financeOverview: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  financeStatRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  financeStat: { flex: 1, alignItems: "center" },
  financeStatValue: { fontSize: 20, fontWeight: "800", color: "#1F2937" },
  financeStatLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 2 },
  financeBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  financeBarFill: { height: "100%", borderRadius: 99 },
  financeBarLabel: { fontSize: 11, color: "#9CA3AF" },
  financeSavingsCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  financeSavingsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  financeSavingsTitle: { fontSize: 14, fontWeight: "700", color: "#6D28D9" },
  financeSavingsAmount: { fontSize: 13, fontWeight: "700", color: "#6D28D9" },
  financeMonthsToGoal: {
    fontSize: 12,
    color: "#7C3AED",
    marginTop: 6,
    marginBottom: 10,
  },
  addSavingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  addSavingsBtnText: { fontSize: 12, color: "#6D28D9", fontWeight: "600" },
  addSavingsForm: { flexDirection: "row", gap: 8, marginTop: 10 },
  savingsInput: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  savingsSaveBtn: {
    backgroundColor: "#6D28D9",
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  savingsSaveBtnText: { color: "white", fontWeight: "700", fontSize: 13 },
  addExpenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  addExpenseBtnText: { fontSize: 13, color: "#EF4444", fontWeight: "600" },
  addExpenseForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  expenseFormRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  expenseInput: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  catChipText: { fontSize: 11, fontWeight: "600" },
  expenseSaveBtn: {
    backgroundColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  expenseSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  expenseList: { borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 12 },
  expenseListTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  expenseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F9FAFB",
  },
  expenseCatDot: { width: 10, height: 10, borderRadius: 5 },
  expenseLabel: { fontSize: 13, fontWeight: "600", color: "#1F2937" },
  expenseCat: { fontSize: 11, color: "#9CA3AF" },
  expenseAmount: { fontSize: 14, fontWeight: "700", color: "#1F2937" },

  // Countable
  circlesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F3F4F6",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  circleFilled: { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  countDisplay: {
    textAlign: "center",
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 8,
  },
  countCurrent: { fontSize: 32, fontWeight: "800", color: "#7C3AED" },
  countTarget: { fontSize: 20, fontWeight: "700", color: "#9CA3AF" },
  countUnit: { fontSize: 14, color: "#9CA3AF" },
  doneBadge: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 14,
  },
  doneBadgeText: { fontSize: 14, color: "#059669", fontWeight: "700" },
  countBtns: { flexDirection: "row", gap: 10, marginTop: 14 },
  countBtn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  countBtnMinus: {
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  countBtnTextMinus: {
    fontSize: 26,
    color: "#6B7280",
    fontWeight: "300",
    lineHeight: 30,
  },
  countBtnPlus: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#7C3AED",
    alignItems: "center",
    justifyContent: "center",
  },
  countBtnTextPlus: { fontSize: 16, color: "white", fontWeight: "700" },

  // Duration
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

  // Simple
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

const ft = StyleSheet.create({
  // ── Header row ──
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    alignItems: "center",
    justifyContent: "center",
  },
  currencyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  currencyBtnText: { fontSize: 13, fontWeight: "700", color: "#7C3AED" },

  // ── Budget edit panel ──
  editPanel: {
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  editPanelTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#5B21B6",
    marginBottom: 10,
  },
  editRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  editLabel: { fontSize: 11, color: "#7C3AED", fontWeight: "600", marginBottom: 5 },
  editInput: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  editSaveBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  editSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },

  // ── Currency dropdown ──
  currencyDropdown: {
    backgroundColor: "white",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
    marginBottom: 14,
    overflow: "hidden",
    elevation: 4,
  },
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F3FF",
  },
  currencyOptionActive: { backgroundColor: "#F5F3FF" },
  currencyOptionText: { fontSize: 14, color: "#374151", fontWeight: "500" },

  // ── Daily hero card ──
  dailyCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    alignItems: "center",
  },
  dailyLabel: {
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
    marginBottom: 2,
    letterSpacing: 0.3,
  },
  dailyAmount: {
    fontSize: 44,
    fontWeight: "800",
    color: "white",
    marginBottom: 6,
  },
  dailyChip: {
    fontSize: 12,
    color: "rgba(255,255,255,0.9)",
    fontWeight: "600",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },

  // ── Set budget prompt ──
  setBudgetPrompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    borderStyle: "dashed",
  },
  setBudgetText: { fontSize: 14, color: "#7C3AED", fontWeight: "600", flex: 1 },

  // ── Stats row ──
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  statVal: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  statLbl: { fontSize: 10, color: "#9CA3AF", marginTop: 2, fontWeight: "600" },

  // ── Progress bar ──
  barBg: {
    height: 7,
    backgroundColor: "#F3F4F6",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 5,
  },
  barFill: { height: "100%", borderRadius: 99 },
  barLabel: { fontSize: 11, color: "#9CA3AF" },

  // ── Goal progress card ──
  goalProgressCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  goalBarBg: {
    height: 12,
    backgroundColor: "#EDE9FE",
    borderRadius: 99,
    overflow: "hidden",
  },
  goalBarFill: {
    height: "100%",
    borderRadius: 99,
  },
  feasibleOk: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#D1FAE5",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  feasibleOkText: { fontSize: 12, color: "#065F46", fontWeight: "700", flex: 1 },
  feasibleWarn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  feasibleWarnText: { fontSize: 12, color: "#92400E", fontWeight: "600", flex: 1 },

  // ── Plans toggle button ──
  plansToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "white",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  plansToggleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
  },
  plansToggleTitle: { fontSize: 14, fontWeight: "800", color: "#5B21B6" },
  plansToggleSub:   { fontSize: 11, color: "#7C3AED", marginTop: 1 },

  // ── Plan option cards ──
  planOptionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 2,
    padding: 14,
    marginBottom: 8,
  },
  planOptionEmoji: { fontSize: 20 },
  planOptionLabel: {
    fontSize: 16,
    fontWeight: "800",
  },
  planOptionSave: {
    fontSize: 13,
    color: "#4B5563",
    marginBottom: 2,
  },
  planOptionDaily: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
  },
  planTimeline: {
    alignItems: "center",
    borderRadius: 12,
    padding: 10,
    minWidth: 72,
  },
  planMonths: {
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 28,
  },
  planMonthsLabel: {
    fontSize: 10,
    color: "#9CA3AF",
    fontWeight: "700",
    marginBottom: 2,
  },
  planVs: {
    fontSize: 10,
    fontWeight: "700",
    marginBottom: 2,
  },
  planReachDate: {
    fontSize: 9,
    color: "#9CA3AF",
    textAlign: "center",
  },
  activeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeBadgeText: { fontSize: 10, color: "white", fontWeight: "700" },

  // Deadline feedback
  deadlineWarning: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  deadlineWarningText: { flex: 1, fontSize: 12, color: "#92400E", lineHeight: 18 },
  deadlineOk: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  deadlineOkText: { fontSize: 11, color: "#10B981", fontWeight: "600" },
  deadlineMiss: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  deadlineMissText: { fontSize: 11, color: "#EF4444", fontWeight: "600" },

  // ── Savings plan card (legacy, keep for planTitle etc.) ──
  planCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  planTitle: { fontSize: 15, fontWeight: "800", color: "#5B21B6", marginBottom: 2 },
  planSub:   { fontSize: 11, color: "#7C3AED", marginBottom: 2 },
  planNeeded:{ fontSize: 13, fontWeight: "700", color: "#7C3AED" },
  planGoalAmt:{ fontSize: 20, fontWeight: "800", color: "#6D28D9" },
  planGoalOf: { fontSize: 11, color: "#A78BFA" },
  commitRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    backgroundColor: "white",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  commitLabel: { fontSize: 11, color: "#7C3AED", fontWeight: "600" },
  commitAmt:   { fontSize: 16, fontWeight: "800", color: "#5B21B6" },
  adjustBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  adjustBtnText: { fontSize: 12, color: "#7C3AED", fontWeight: "700" },
  savingsEditTap: {
    alignItems: "flex-end",
    padding: 4,
  },
  savingsEditBox: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  addSavingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  addSavingsBtnText: { fontSize: 12, color: "#6D28D9", fontWeight: "600" },
  addSavingsForm: { flexDirection: "row", gap: 8 },

  // ── Savings goal card ──
  savingsCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  savingsTitle: { fontSize: 14, fontWeight: "700", color: "#5B21B6" },
  savingsEta: { fontSize: 11, color: "#7C3AED", marginTop: 2 },
  savingsAmt: { fontSize: 13, fontWeight: "700", color: "#6D28D9" },
  addSavingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 10,
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  addSavingsBtnText: { fontSize: 12, color: "#6D28D9", fontWeight: "600" },
  addSavingsForm: { flexDirection: "row", gap: 8, marginTop: 10 },

  // ── Add expense button ──
  addExpenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    alignSelf: "flex-start",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  addExpenseBtnText: { fontSize: 13, color: "#EF4444", fontWeight: "600" },

  // ── Add expense form ──
  addExpenseForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  catChipText: { fontSize: 12, fontWeight: "600" },
  expenseSaveBtn: {
    backgroundColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  expenseSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },

  // ── Expense cards ──
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 8,
  },
  dateHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    marginTop: 8,
  },
  datePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F9FAFB",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  dateHeader: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
    letterSpacing: 0.3,
  },
  dateDayTotal: {
    fontSize: 12,
    fontWeight: "800",
    color: "#EF4444",
  },
  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "white",
    borderRadius: 16,
    paddingVertical: 12,
    paddingRight: 14,
    paddingLeft: 0,
    marginBottom: 8,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    overflow: "hidden",
  },
  expenseStripe: {
    width: 4,
    alignSelf: "stretch",
    borderRadius: 2,
    marginRight: 10,
  },
  expenseCatBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  expenseCardLabel: { fontSize: 14, fontWeight: "700", color: "#1F2937", marginBottom: 4 },
  expenseCatTag: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  expenseCatTagText: { fontSize: 10, fontWeight: "700" },
  expenseCardAmt: { fontSize: 15, fontWeight: "800" },
});
