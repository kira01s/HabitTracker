import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { G, Rect, Svg, Text as SvgText } from "react-native-svg";

export function MonthlyProgressChart({ habit }) {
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
