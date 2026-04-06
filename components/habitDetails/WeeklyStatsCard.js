import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useLanguage } from "../../context/LanguageContext";

export function WeeklyStatsCard({ habit }) {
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
    shadowColor: "#6D28D9",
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
