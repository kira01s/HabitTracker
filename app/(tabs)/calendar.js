import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useHabits } from "../../context/HabitContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 48) / 7);

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

// ─── Status colors ────────────────────────────────────────────
const STATUS_COLOR = {
  done: "#22C55E",
  partial: "#FCD34D",
  empty: "#EDE9FE",
  future: "#F3F4F6",
};

export default function Calendar() {
  const { habits } = useHabits();
  const [calendarLog, setCalendarLog] = useState({});
  const [displayDate, setDisplayDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem("calendarLog")
      .then((val) => {
        if (val) setCalendarLog(JSON.parse(val));
      })
      .catch(() => {});
  }, []);

  const todayStr = new Date().toDateString();
  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();

  // First day the user had any activity — days before this show as grey, not missed
  const firstActiveDate = (() => {
    const keys = Object.keys(calendarLog);
    if (!keys.length) return new Date(); // no history yet → only today onwards
    const dates = keys.map((k) => new Date(k)).sort((a, b) => a - b);
    return dates[0];
  })();

  // First weekday of month, Monday-based (Mon=0 … Sun=6)
  const rawFirst = new Date(year, month, 1).getDay();
  const offset = rawFirst === 0 ? 6 : rawFirst - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Build flat cell array: null = padding, number = day
  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const getDayStatus = (day) => {
    const d = new Date(year, month, day);
    const key = d.toDateString();
    const isToday = key === todayStr;
    const isFuture = d > new Date();

    if (isFuture && !isToday) return "future";
    // Before user's first active day → grey (not missed)
    if (d < firstActiveDate && !isToday) return "future";
    const entry = calendarLog[key];
    if (!entry || entry.total === 0) return "empty";
    if (entry.done >= entry.total) return "done";
    if (entry.done > 0) return "partial";
    return "empty";
  };

  // Streak: count consecutive "done" days ending at today
  const computeStreak = () => {
    let streak = 0;
    const d = new Date();
    while (true) {
      if (d < firstActiveDate) break; // don't count days before user started
      const key = d.toDateString();
      const entry = calendarLog[key];
      if (!entry || entry.total === 0 || entry.done < entry.total) break;
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  };
  const streak = computeStreak();

  const prevMonth = () => setDisplayDate(new Date(year, month - 1, 1));
  const nextMonth = () => setDisplayDate(new Date(year, month + 1, 1));

  const handleDayPress = (day) => {
    setSelectedDay((prev) => (prev === day ? null : day));
  };

  // Detail for selected day
  const selectedKey = selectedDay
    ? new Date(year, month, selectedDay).toDateString()
    : null;
  const selectedEntry = selectedKey ? calendarLog[selectedKey] : null;

  return (
    <LinearGradient
      colors={["#f0e6ff", "#fde8f0", "#fef3d0"]}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={prevMonth}
            style={styles.navBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.navArrow}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {MONTH_NAMES[month]} {year}
          </Text>
          <TouchableOpacity
            onPress={nextMonth}
            style={styles.navBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.navArrow}>›</Text>
          </TouchableOpacity>
        </View>

        {/* ── Streak pill ── */}
        <View style={styles.streakPill}>
          <Text style={styles.streakTxt}>🔥 {streak} day streak</Text>
        </View>

        {/* ── Calendar card ── */}
        <View style={styles.calCard}>
          {/* Weekday labels */}
          <View style={styles.weekRow}>
            {DAY_LABELS.map((d, i) => (
              <Text key={i} style={[styles.weekLabel, { width: CELL_SIZE }]}>
                {d}
              </Text>
            ))}
          </View>

          {/* Day grid */}
          <View style={styles.grid}>
            {cells.map((day, i) => {
              if (!day)
                return (
                  <View
                    key={`pad-${i}`}
                    style={{ width: CELL_SIZE, height: CELL_SIZE }}
                  />
                );

              const status = getDayStatus(day);
              const dayKey = new Date(year, month, day).toDateString();
              const isToday = dayKey === todayStr;
              const isSel = selectedDay === day;

              return (
                <TouchableOpacity
                  key={day}
                  onPress={() => handleDayPress(day)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.dayCell,
                      {
                        width: CELL_SIZE,
                        height: CELL_SIZE,
                        backgroundColor: STATUS_COLOR[status],
                      },
                      isToday && styles.todayRing,
                      isSel && styles.selectedRing,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        status === "done" && styles.dayNumDone,
                        status === "partial" && styles.dayNumPartial,
                        isToday && styles.dayNumToday,
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Selected day detail ── */}
        {selectedDay && (
          <View style={styles.detailCard}>
            {selectedEntry && selectedEntry.total > 0 ? (
              <>
                <Text style={styles.detailTitle}>
                  {new Date(year, month, selectedDay).toLocaleDateString("en", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </Text>
                <View style={styles.detailRow}>
                  <View
                    style={[
                      styles.detailDot,
                      {
                        backgroundColor:
                          selectedEntry.done >= selectedEntry.total
                            ? "#22C55E"
                            : "#FCD34D",
                      },
                    ]}
                  />
                  <Text style={styles.detailTxt}>
                    {selectedEntry.done} of {selectedEntry.total} habit
                    {selectedEntry.total !== 1 ? "s" : ""} completed
                  </Text>
                </View>
                {selectedEntry.done >= selectedEntry.total && (
                  <Text style={styles.detailBadge}>Perfect day 🎉</Text>
                )}
              </>
            ) : (
              <>
                <Text style={styles.detailTitle}>
                  {new Date(year, month, selectedDay).toLocaleDateString("en", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                  })}
                </Text>
                <Text style={styles.detailEmpty}>
                  No habits logged this day
                </Text>
              </>
            )}
          </View>
        )}

        {/* ── Legend ── */}
        <View style={styles.legend}>
          {[
            { color: "#22C55E", label: "All done" },
            { color: "#FCD34D", label: "Partial" },
            { color: "#EDE9FE", label: "No data" },
          ].map(({ color, label }) => (
            <View key={label} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <Text style={styles.legendLabel}>{label}</Text>
            </View>
          ))}
        </View>

        {/* ── Month summary ── */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>This month</Text>
          <View style={styles.summaryRow}>
            {(() => {
              let allDone = 0,
                partial = 0;
              for (let d = 1; d <= daysInMonth; d++) {
                const s = getDayStatus(d);
                if (s === "done") allDone++;
                if (s === "partial") partial++;
              }
              const today = new Date();
              const pastDays =
                year < today.getFullYear() || month < today.getMonth()
                  ? daysInMonth
                  : today.getDate();
              return (
                <>
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryNum}>{allDone}</Text>
                    <Text style={styles.summaryLbl}>Perfect days</Text>
                  </View>
                  <View style={styles.summaryDiv} />
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryNum}>{partial}</Text>
                    <Text style={styles.summaryLbl}>Partial days</Text>
                  </View>
                  <View style={styles.summaryDiv} />
                  <View style={styles.summaryItem}>
                    <Text style={styles.summaryNum}>
                      {Math.max(0, pastDays - allDone - partial)}
                    </Text>
                    <Text style={styles.summaryLbl}>Missed days</Text>
                  </View>
                </>
              );
            })()}
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { alignItems: "center", paddingTop: 64, paddingBottom: 20 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "92%",
    marginBottom: 14,
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#A78BFA",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  navArrow: {
    fontSize: 22,
    color: "#7C3AED",
    fontWeight: "700",
    lineHeight: 26,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1C1028",
    letterSpacing: -0.4,
  },

  // Streak
  streakPill: {
    backgroundColor: "white",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 99,
    marginBottom: 16,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  streakTxt: { fontSize: 14, fontWeight: "700", color: "#7C3AED" },

  // Calendar card
  calCard: {
    width: "92%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  weekRow: { flexDirection: "row", marginBottom: 10 },
  weekLabel: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    borderRadius: CELL_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    margin: 1,
  },
  todayRing: { borderWidth: 2.5, borderColor: "#7C3AED" },
  selectedRing: { borderWidth: 2.5, borderColor: "#C084FC" },
  dayNum: { fontSize: 13, fontWeight: "500", color: "#6B7280" },
  dayNumDone: { color: "white", fontWeight: "700" },
  dayNumPartial: { color: "#78350F", fontWeight: "700" },
  dayNumToday: { color: "#7C3AED", fontWeight: "800" },

  // Detail card
  detailCard: {
    width: "92%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  detailTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1C1028",
    marginBottom: 10,
  },
  detailRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  detailDot: { width: 10, height: 10, borderRadius: 5 },
  detailTxt: { fontSize: 14, color: "#374151", fontWeight: "500" },
  detailBadge: {
    marginTop: 8,
    fontSize: 13,
    color: "#15803D",
    fontWeight: "600",
  },
  detailEmpty: { fontSize: 14, color: "#9CA3AF", fontWeight: "500" },

  // Legend
  legend: { flexDirection: "row", gap: 20, marginBottom: 16 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 12, color: "#6B7280", fontWeight: "500" },

  // Summary
  summaryCard: {
    width: "92%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#9B72CF",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 14,
  },
  summaryRow: { flexDirection: "row", alignItems: "center" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryNum: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1C1028",
    letterSpacing: -0.5,
  },
  summaryLbl: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "500",
    marginTop: 2,
    textAlign: "center",
  },
  summaryDiv: { width: 1, height: 36, backgroundColor: "#E5E7EB" },
});
