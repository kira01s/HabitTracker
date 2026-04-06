import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
    Animated,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const STORAGE_KEY = "smokingData";
const TODAY = new Date().toDateString();

// ─────────────────────────────────────────────────────────────
// Single cigarette button — tap = +1, hold = undo
// ─────────────────────────────────────────────────────────────
function CigaretteButton({ smoked, onAdd, onUndo }) {
  const scale = useRef(new Animated.Value(1)).current;
  const { t } = useLanguage();

  const pulse = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.85,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1.1,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  return (
    <View style={cig.wrapper}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <TouchableOpacity
          style={cig.btn}
          onPress={() => {
            pulse();
            onAdd();
          }}
          activeOpacity={0.8}
        >
          <Text style={cig.icon}>🚬</Text>
          <Text style={cig.addText}>{"+ " + t("add")}</Text>
        </TouchableOpacity>
      </Animated.View>

      <View style={cig.countBox}>
        <Text style={cig.count}>{smoked}</Text>
        <Text style={cig.countLabel}>{t("today")}</Text>
      </View>

      <TouchableOpacity
        style={cig.undoBtn}
        onPress={onUndo}
        disabled={smoked === 0}
        activeOpacity={0.7}
      >
        <Ionicons
          name="arrow-undo"
          size={18}
          color={smoked === 0 ? "#D1D5DB" : "#6B7280"}
        />
        <Text style={[cig.undoText, smoked === 0 && { color: "#D1D5DB" }]}>
          {t("undo")}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const cig = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 8,
  },
  btn: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#FEF2F2",
    borderWidth: 2,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#EF4444",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  icon: { fontSize: 30, marginBottom: 4 },
  addText: { fontSize: 12, color: "#EF4444", fontWeight: "700" },
  countBox: { alignItems: "center" },
  count: { fontSize: 52, fontWeight: "800", color: "#1F2937" },
  countLabel: { fontSize: 13, color: "#9CA3AF", fontWeight: "500" },
  undoBtn: {
    width: 64,
    alignItems: "center",
    gap: 4,
  },
  undoText: { fontSize: 12, color: "#6B7280", fontWeight: "600" },
});

// ─────────────────────────────────────────────────────────────
// Week history row
// ─────────────────────────────────────────────────────────────
function WeekRow({ history }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    const label = d.toLocaleDateString("en", { weekday: "short" });
    const count = history[key] ?? null;
    const isToday = key === TODAY;
    return { key, label, count, isToday };
  });

  const maxCount = Math.max(...days.map((d) => d.count || 0), 1);

  return (
    <View style={wk.container}>
      {days.map((day, i) => {
        const barH = day.count ? Math.max((day.count / maxCount) * 60, 6) : 4;
        return (
          <View key={i} style={wk.col}>
            {day.count !== null && (
              <Text style={wk.countLabel}>{day.count}</Text>
            )}
            <View style={wk.barTrack}>
              <View
                style={[
                  wk.bar,
                  {
                    height: barH,
                    backgroundColor: day.isToday
                      ? "#EF4444"
                      : day.count === 0
                        ? "#34D399"
                        : day.count !== null
                          ? "#FCA5A5"
                          : "#E5E7EB",
                  },
                ]}
              />
            </View>
            <Text style={[wk.dayLabel, day.isToday && wk.dayToday]}>
              {day.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const wk = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 16,
    paddingBottom: 4,
  },
  col: { alignItems: "center", flex: 1 },
  barTrack: { height: 60, justifyContent: "flex-end", width: "55%" },
  bar: { width: "100%", borderRadius: 4 },
  countLabel: { fontSize: 10, color: "#6B7280", marginBottom: 3 },
  dayLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 6, fontWeight: "500" },
  dayToday: { color: "#EF4444", fontWeight: "700" },
});

// ─────────────────────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────────────────────
export default function QuitSmoking() {
  const router = useRouter();
  const { t } = useLanguage();
  const { addCigarette, habits } = useHabits();

  const [todayCount, setTodayCount] = useState(0);
  // history: { "Mon Jan 01 2024": 5, ... }
  const [history, setHistory] = useState({});

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (!stored) return;
      const data = JSON.parse(stored);
      setHistory(data);
      setTodayCount(data[TODAY] ?? 0);
    } catch (e) {
      console.log("Error loading smoking data:", e);
    }
  };

  const saveData = async (newHistory) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));
    } catch (e) {
      console.log("Error saving smoking data:", e);
    }
  };

  const handleAdd = async () => {
    const newCount = todayCount + 1;
    setTodayCount(newCount);
    const newHistory = { ...history, [TODAY]: newCount };
    setHistory(newHistory);
    await saveData(newHistory);

    // Sincronizăm cu HabitContext
    const smokingHabit = habits.find((h) =>
      h.name?.toLowerCase().includes("smok"),
    );
    if (smokingHabit) {
      await addCigarette(smokingHabit.id ?? smokingHabit.name);
    }
  };

  const handleUndo = async () => {
    if (todayCount === 0) return;
    const newCount = todayCount - 1;
    setTodayCount(newCount);
    const newHistory = { ...history, [TODAY]: newCount };
    setHistory(newHistory);
    await saveData(newHistory);
  };

  // Stats
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toDateString();
  });
  const weekTotal = weekDays.reduce((sum, k) => sum + (history[k] || 0), 0);
  const smokeFreeToday = todayCount === 0;
  const smokingHabit = habits.find((h) =>
    h.name?.toLowerCase().includes("smok"),
  );
  const targetPerDay = parseInt(smokingHabit?.params?.cigarettesPerDay || 0);

  const statusColor =
    todayCount === 0
      ? "#10B981"
      : todayCount <= targetPerDay / 2
        ? "#F59E0B"
        : "#EF4444";
  const statusText =
    todayCount === 0
      ? t("smoke_free")
      : todayCount <= (targetPerDay / 2 || 5)
        ? t("qs_doing_well")
        : t("qs_above_target");

  return (
    <LinearGradient
      colors={["#FEF2F2", "#FFF7ED", "#ECFDF5"]}
      style={styles.gradient}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Back */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color="#EF4444" />
          <Text style={styles.backText}>{t("back")}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{"🚭 " + t("qs_title")}</Text>

        {/* Status badge */}
        <View style={[styles.statusBadge, { borderColor: statusColor }]}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>
            {statusText}
          </Text>
        </View>

        {/* Main counter */}
        <View style={styles.counterCard}>
          <Text style={styles.counterTitle}>{t("cigarettes_today")}</Text>
          <CigaretteButton
            smoked={todayCount}
            onAdd={handleAdd}
            onUndo={handleUndo}
          />
          {targetPerDay > 0 && (
            <View style={styles.targetRow}>
              <Text style={styles.targetText}>
                {t("target_max").replace("{{n}}", targetPerDay)}
              </Text>
              <View
                style={[
                  styles.targetBadge,
                  {
                    backgroundColor:
                      todayCount <= targetPerDay ? "#D1FAE5" : "#FEE2E2",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.targetBadgeText,
                    {
                      color: todayCount <= targetPerDay ? "#059669" : "#EF4444",
                    },
                  ]}
                >
                  {todayCount <= targetPerDay ? t("on_track") : t("over_target")}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Week chart */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("this_week")}</Text>
          <WeekRow history={history} />
          <View style={styles.weekStats}>
            <View style={styles.weekStat}>
              <Text style={styles.weekStatValue}>{weekTotal}</Text>
              <Text style={styles.weekStatLabel}>{t("qs_total_this_week")}</Text>
            </View>
            <View style={styles.weekStat}>
              <Text style={styles.weekStatValue}>
                {Math.round(weekTotal / 7)}
              </Text>
              <Text style={styles.weekStatLabel}>{t("qs_avg_per_day")}</Text>
            </View>
            <View style={styles.weekStat}>
              <Text style={styles.weekStatValue}>
                {
                  weekDays.filter((k) => (history[k] ?? -1) === 0 && k <= TODAY)
                    .length
                }
              </Text>
              <Text style={styles.weekStatLabel}>{t("qs_smoke_free_days")}</Text>
            </View>
          </View>
        </View>

        {/* Tips */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t("qs_crave_title")}</Text>
          {[
            {
              icon: "💧",
              tip: t("qs_tip1"),
            },
            { icon: "🚶", tip: t("qs_tip2") },
            { icon: "🫁", tip: t("qs_tip3") },
            { icon: "🍬", tip: t("qs_tip4") },
          ].map((item, i) => (
            <View key={i} style={styles.tipRow}>
              <Text style={styles.tipIcon}>{item.icon}</Text>
              <Text style={styles.tipText}>{item.tip}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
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
    color: "#EF4444",
    fontWeight: "600",
    marginLeft: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1F2937",
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 20,
    alignSelf: "flex-start",
    backgroundColor: "white",
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: "700" },
  counterCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#EF4444",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  counterTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 20,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  targetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  targetText: { fontSize: 13, color: "#6B7280", fontWeight: "500" },
  targetBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  targetBadgeText: { fontSize: 12, fontWeight: "700" },
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  weekStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  weekStat: { alignItems: "center", flex: 1 },
  weekStatValue: { fontSize: 22, fontWeight: "800", color: "#1F2937" },
  weekStatLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
    textAlign: "center",
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
    marginTop: 4,
  },
  tipIcon: { fontSize: 18, width: 28 },
  tipText: { fontSize: 13, color: "#6B7280", lineHeight: 19, flex: 1 },
});
