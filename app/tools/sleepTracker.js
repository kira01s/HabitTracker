import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const STORAGE_KEY = "sleepData";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_CHART_HOURS = 10;

const QUALITY_OPTIONS = [
  { value: 1, emoji: "😫", label: "Terrible" },
  { value: 2, emoji: "😔", label: "Poor" },
  { value: 3, emoji: "😐", label: "OK" },
  { value: 4, emoji: "😊", label: "Good" },
  { value: 5, emoji: "😴", label: "Great" },
];

const HOUR_OPTIONS = Array.from({ length: 13 }, (_, i) => i + 3); // 3h - 15h

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
function getTodayKey() {
  return new Date().toISOString().split("T")[0];
}

function getLast7Days() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split("T")[0];
  });
}

function calcStreak(entries) {
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().split("T")[0];
    if (entries[key]) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function calcAverage(entries) {
  const values = Object.values(entries)
    .map((e) => e.hours)
    .filter(Boolean);
  if (!values.length) return null;
  return (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1);
}

function getRecommendation(hours, quality) {
  if (!hours) return null;
  if (hours < 6) {
    return {
      emoji: "⚠️",
      color: "#EF4444",
      title: "Too little sleep",
      text: "You're sleeping under 6 hours. Chronic sleep deprivation affects mood, focus, and metabolism. Try going to bed 30 min earlier tonight.",
    };
  }
  if (hours > 9) {
    return {
      emoji: "💤",
      color: "#F59E0B",
      title: "Oversleeping",
      text: "Sleeping over 9 hours can leave you feeling groggy. Try keeping a consistent wake-up time — even on weekends.",
    };
  }
  if (quality <= 2) {
    return {
      emoji: "🌙",
      color: "#8B5CF6",
      title: "Poor sleep quality",
      text: "You're getting the hours but not the rest. Try avoiding screens 1 hour before bed, keeping your room cool (18°C), and limiting caffeine after 2pm.",
    };
  }
  if (hours >= 7 && hours <= 9 && quality >= 4) {
    return {
      emoji: "✨",
      color: "#10B981",
      title: "Well rested!",
      text: "You're hitting the sweet spot. Good sleep supports hormone balance, memory consolidation, and muscle recovery. Keep it up!",
    };
  }
  return {
    emoji: "👍",
    color: "#3B82F6",
    title: "Decent sleep",
    text: "Not bad! Aim for 7–9 hours with consistent bed and wake times to improve your sleep quality over time.",
  };
}

// ─────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────
function TimePickerRow({ label, hour, minute, onHourChange, onMinuteChange }) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = [0, 15, 30, 45];

  return (
    <View style={tp.row}>
      <Text style={tp.label}>{label}</Text>
      <View style={tp.pickers}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={tp.scroll}
        >
          {hours.map((h) => (
            <TouchableOpacity
              key={h}
              style={[tp.chip, hour === h && tp.chipActive]}
              onPress={() => onHourChange(h)}
            >
              <Text style={[tp.chipText, hour === h && tp.chipTextActive]}>
                {String(h).padStart(2, "0")}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={tp.minRow}>
          {minutes.map((m) => (
            <TouchableOpacity
              key={m}
              style={[tp.minChip, minute === m && tp.minChipActive]}
              onPress={() => onMinuteChange(m)}
            >
              <Text style={[tp.minText, minute === m && tp.minTextActive]}>
                :{String(m).padStart(2, "0")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const tp = StyleSheet.create({
  row: { marginBottom: 18 },
  label: { fontSize: 14, fontWeight: "700", color: "#374151", marginBottom: 8 },
  pickers: { gap: 8 },
  scroll: { gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
  },
  chipActive: { backgroundColor: "#6D28D9" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#6B7280" },
  chipTextActive: { color: "#fff" },
  minRow: { flexDirection: "row", gap: 8 },
  minChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    flex: 1,
    alignItems: "center",
  },
  minChipActive: { backgroundColor: "#6D28D9" },
  minText: { fontSize: 13, fontWeight: "600", color: "#6B7280" },
  minTextActive: { color: "#fff" },
});

function WeekChart({ entries }) {
  const days = getLast7Days();

  return (
    <View style={chart.container}>
      {days.map((dateKey, i) => {
        const entry = entries[dateKey];
        const hours = entry?.hours || 0;
        const barHeight = hours
          ? Math.max((hours / MAX_CHART_HOURS) * 80, 6)
          : 4;
        const isToday = dateKey === getTodayKey();
        const dayLabel = DAYS[new Date(dateKey + "T12:00:00").getDay()];

        return (
          <View key={i} style={chart.col}>
            {hours > 0 && <Text style={chart.hoursLabel}>{hours}h</Text>}
            <View style={chart.barTrack}>
              <View
                style={[
                  chart.bar,
                  {
                    height: barHeight,
                    backgroundColor: isToday
                      ? "#6D28D9"
                      : hours >= 7
                        ? "#A78BFA"
                        : hours > 0
                          ? "#F9A8D4"
                          : "#E5E7EB",
                  },
                ]}
              />
            </View>
            <Text style={[chart.dayLabel, isToday && chart.dayLabelToday]}>
              {dayLabel}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const chart = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingTop: 24,
    paddingBottom: 4,
  },
  col: { alignItems: "center", flex: 1 },
  barTrack: {
    height: 80,
    justifyContent: "flex-end",
    width: "60%",
  },
  bar: { width: "100%", borderRadius: 6 },
  hoursLabel: { fontSize: 10, color: "#6B7280", marginBottom: 3 },
  dayLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 6, fontWeight: "500" },
  dayLabelToday: { color: "#6D28D9", fontWeight: "700" },
});

// ─────────────────────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────────────────────
export default function SleepTracker() {
  const router = useRouter();

  // All historical entries: { "2024-01-15": { hours, quality, bedHour, bedMin, wakeHour, wakeMin } }
  const [entries, setEntries] = useState({});

  // Today's form state
  const [bedHour, setBedHour] = useState(23);
  const [bedMin, setBedMin] = useState(0);
  const [wakeHour, setWakeHour] = useState(7);
  const [wakeMin, setWakeMin] = useState(0);
  const [quality, setQuality] = useState(null);
  const [savedToday, setSavedToday] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (!stored) return;
      const data = JSON.parse(stored);
      setEntries(data);

      const todayEntry = data[getTodayKey()];
      if (todayEntry) {
        setBedHour(todayEntry.bedHour ?? 23);
        setBedMin(todayEntry.bedMin ?? 0);
        setWakeHour(todayEntry.wakeHour ?? 7);
        setWakeMin(todayEntry.wakeMin ?? 0);
        setQuality(todayEntry.quality ?? null);
        setSavedToday(true);
      }
    } catch (e) {
      console.log("Error loading sleep data:", e);
    }
  };

  const calcHoursFromTimes = () => {
    const bedTotal = bedHour * 60 + bedMin;
    const wakeTotal = wakeHour * 60 + wakeMin;
    let diff = wakeTotal - bedTotal;
    if (diff < 0) diff += 24 * 60;
    return parseFloat((diff / 60).toFixed(1));
  };

  const saveToday = async () => {
    if (!quality) return;
    const hours = calcHoursFromTimes();
    const todayKey = getTodayKey();
    const newEntries = {
      ...entries,
      [todayKey]: { hours, quality, bedHour, bedMin, wakeHour, wakeMin },
    };
    setEntries(newEntries);
    setSavedToday(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newEntries));
    } catch (e) {
      console.log("Error saving sleep:", e);
    }
  };

  const todayEntry = entries[getTodayKey()];
  const streak = calcStreak(entries);
  const average = calcAverage(entries);
  const hoursPreview = calcHoursFromTimes();
  const recommendation = todayEntry
    ? getRecommendation(todayEntry.hours, todayEntry.quality)
    : null;

  return (
    <LinearGradient
      colors={["#1E1B4B", "#312E81", "#4C1D95"]}
      style={styles.gradient}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Back button */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color="#A78BFA" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>🌙 Sleep Tracker</Text>
        <Text style={styles.subtitle}>Log last night's sleep</Text>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{streak}</Text>
            <Text style={styles.statLabel}>day streak</Text>
          </View>
          <View style={[styles.statCard, styles.statCardMid]}>
            <Text style={styles.statValue}>{average ?? "—"}</Text>
            <Text style={styles.statLabel}>avg hours</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {todayEntry
                ? (QUALITY_OPTIONS.find((q) => q.value === todayEntry.quality)
                    ?.emoji ?? "—")
                : "—"}
            </Text>
            <Text style={styles.statLabel}>last night</Text>
          </View>
        </View>

        {/* Weekly chart */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>This week</Text>
          <WeekChart entries={entries} />
          <View style={styles.chartLegend}>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: "#6D28D9" }]}
              />
              <Text style={styles.legendText}>Today</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: "#A78BFA" }]}
              />
              <Text style={styles.legendText}>7h+</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: "#F9A8D4" }]}
              />
              <Text style={styles.legendText}>Under 7h</Text>
            </View>
          </View>
        </View>

        {/* Log form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {savedToday ? "✅ Logged today" : "Log last night"}
          </Text>

          {/* Bedtime */}
          <TimePickerRow
            label="🛏  Bedtime"
            hour={bedHour}
            minute={bedMin}
            onHourChange={setBedHour}
            onMinuteChange={setBedMin}
          />

          {/* Wake time */}
          <TimePickerRow
            label="⏰  Wake up"
            hour={wakeHour}
            minute={wakeMin}
            onHourChange={setWakeHour}
            onMinuteChange={setWakeMin}
          />

          {/* Hours preview */}
          <View style={styles.hoursPreview}>
            <Text style={styles.hoursPreviewText}>
              That's{" "}
              <Text style={styles.hoursPreviewBold}>{hoursPreview}h</Text> of
              sleep
            </Text>
          </View>

          {/* Quality rating */}
          <Text style={styles.qualityLabel}>How did you feel waking up?</Text>
          <View style={styles.qualityRow}>
            {QUALITY_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.qualityBtn,
                  quality === opt.value && styles.qualityBtnActive,
                ]}
                onPress={() => setQuality(opt.value)}
              >
                <Text style={styles.qualityEmoji}>{opt.emoji}</Text>
                <Text
                  style={[
                    styles.qualityText,
                    quality === opt.value && styles.qualityTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, !quality && styles.saveBtnDisabled]}
            onPress={saveToday}
            disabled={!quality}
          >
            <LinearGradient
              colors={quality ? ["#7C3AED", "#6D28D9"] : ["#4B5563", "#4B5563"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.saveBtnGradient}
            >
              <Text style={styles.saveBtnText}>
                {savedToday ? "Update log" : "Save sleep log"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Recommendation */}
        {recommendation && (
          <View
            style={[styles.recCard, { borderLeftColor: recommendation.color }]}
          >
            <Text style={styles.recEmoji}>{recommendation.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.recTitle, { color: recommendation.color }]}>
                {recommendation.title}
              </Text>
              <Text style={styles.recText}>{recommendation.text}</Text>
            </View>
          </View>
        )}

        {/* Sleep tips */}
        <View style={styles.tipsCard}>
          <Text style={styles.tipsTitle}>💡 Sleep hygiene tips</Text>
          {[
            { icon: "📵", tip: "No screens 1 hour before bed" },
            { icon: "🌡️", tip: "Keep your room at 18–20°C" },
            { icon: "☕", tip: "No caffeine after 2pm" },
            { icon: "⏰", tip: "Same wake-up time every day — even weekends" },
            { icon: "🌒", tip: "Keep the room dark and quiet" },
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

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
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
    color: "#A78BFA",
    fontWeight: "600",
    marginLeft: 2,
  },

  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#F5F3FF",
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#A78BFA",
    alignSelf: "flex-start",
    marginBottom: 24,
  },

  statsRow: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.2)",
  },
  statCardMid: {
    backgroundColor: "rgba(109,40,217,0.3)",
    borderColor: "rgba(167,139,250,0.4)",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#F5F3FF",
  },
  statLabel: {
    fontSize: 11,
    color: "#A78BFA",
    marginTop: 2,
    fontWeight: "500",
  },

  card: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.15)",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#E9D5FF",
    marginBottom: 12,
  },

  chartLegend: {
    flexDirection: "row",
    gap: 16,
    marginTop: 12,
    justifyContent: "center",
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: "#A78BFA" },

  hoursPreview: {
    backgroundColor: "rgba(109,40,217,0.25)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 18,
    alignItems: "center",
  },
  hoursPreviewText: { fontSize: 14, color: "#DDD6FE" },
  hoursPreviewBold: { fontWeight: "800", fontSize: 18, color: "#A78BFA" },

  qualityLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#E9D5FF",
    marginBottom: 10,
  },
  qualityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 6,
  },
  qualityBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.15)",
  },
  qualityBtnActive: {
    backgroundColor: "rgba(109,40,217,0.4)",
    borderColor: "#7C3AED",
  },
  qualityEmoji: { fontSize: 20, marginBottom: 4 },
  qualityText: { fontSize: 10, color: "#9CA3AF", fontWeight: "500" },
  qualityTextActive: { color: "#E9D5FF" },

  saveBtn: { borderRadius: 16, overflow: "hidden" },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnGradient: {
    paddingVertical: 15,
    alignItems: "center",
    borderRadius: 16,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },

  recCard: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderLeftWidth: 4,
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.1)",
  },
  recEmoji: { fontSize: 28, marginTop: 2 },
  recTitle: { fontSize: 15, fontWeight: "700", marginBottom: 6 },
  recText: { fontSize: 13, color: "#C4B5FD", lineHeight: 20 },

  tipsCard: {
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 20,
    padding: 18,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.1)",
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#E9D5FF",
    marginBottom: 14,
  },
  tipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  tipIcon: { fontSize: 18, width: 28 },
  tipText: { fontSize: 13, color: "#C4B5FD", lineHeight: 19, flex: 1 },
});
