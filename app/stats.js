import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Rect, Svg, Text as SvgText } from "react-native-svg";
import { useHabits } from "../context/HabitContext";
import { useLanguage } from "../context/LanguageContext";
import { useFontFamily } from "../constants/fonts";

const { width: SW } = Dimensions.get("window");
const CARD_PADDING = 20;
const CHART_W = SW - CARD_PADDING * 4;

// ── Heatmap color by completion ratio ─────────────────────────
function heatColor(pct) {
  if (pct === null) return "#F3F4F6";
  if (pct === 0)    return "#FEE2E2";
  if (pct < 0.5)   return "#FDE68A";
  if (pct < 0.75)  return "#86EFAC";
  if (pct < 1)     return "#34D399";
  return "#059669";
}

// ── Parse calendarLog from AsyncStorage ───────────────────────
async function loadCalendarLog() {
  try {
    const raw = await AsyncStorage.getItem("calendarLog");
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

// ── Collect total completions from all habit_log_* keys ───────
async function loadTotalCompletions() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const logKeys = allKeys.filter((k) => k.startsWith("habit_log_"));
    if (!logKeys.length) return 0;
    const pairs = await AsyncStorage.multiGet(logKeys);
    return pairs.reduce((sum, [, v]) => {
      return sum + (v ? JSON.parse(v).length : 0);
    }, 0);
  } catch { return 0; }
}

// ── Monthly completion % for current year ─────────────────────
function getMonthlyData(calendarLog, year) {
  const months = Array(12).fill(null).map(() => ({ done: 0, total: 0 }));
  for (const [dateStr, data] of Object.entries(calendarLog)) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) continue;
    if (d.getFullYear() !== year) continue;
    const m = d.getMonth();
    months[m].done  += data.done  ?? 0;
    months[m].total += data.total ?? 0;
  }
  return months.map((m) => (m.total > 0 ? Math.round((m.done / m.total) * 100) : null));
}

// ── Last 90 days heatmap ───────────────────────────────────────
function getHeatmapData(calendarLog) {
  const today = new Date();
  const days = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toDateString();
    const entry = calendarLog[key];
    const pct = entry && entry.total > 0 ? entry.done / entry.total : null;
    days.push(pct);
  }
  return days;
}

// ── Best month index + pct ─────────────────────────────────────
function getBestMonth(monthlyData) {
  let best = { idx: -1, pct: 0 };
  monthlyData.forEach((pct, i) => {
    if (pct !== null && pct > best.pct) best = { idx: i, pct };
  });
  return best;
}

// ── Completions by day of week (0=Sun … 6=Sat) ─────────────────
function getDayOfWeekData(calendarLog) {
  const counts = Array(7).fill(0);
  for (const [dateStr, data] of Object.entries(calendarLog)) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) continue;
    counts[d.getDay()] += data.done ?? 0;
  }
  return counts;
}

// ═══════════════════════════════════════════════════════════════
export default function Stats() {
  const { habits }    = useHabits();
  const { t }         = useLanguage();
  const { bold, semi } = useFontFamily();

  const [monthlyData,    setMonthlyData]    = useState(Array(12).fill(null));
  const [totalDone,      setTotalDone]      = useState(0);
  const [heatmapData,    setHeatmapData]    = useState(Array(90).fill(null));
  const [dowData,        setDowData]        = useState(Array(7).fill(0));
  const [statsLoading,   setStatsLoading]   = useState(true);

  useFocusEffect(
    useCallback(() => {
      setStatsLoading(true);
      (async () => {
        const log  = await loadCalendarLog();
        const year = new Date().getFullYear();
        setMonthlyData(getMonthlyData(log, year));
        setTotalDone(await loadTotalCompletions());
        setHeatmapData(getHeatmapData(log));
        setDowData(getDayOfWeekData(log));
        setStatsLoading(false);
      })();
    }, [])
  );

  const bestStreak = habits.length
    ? Math.max(...habits.map((h) => h.streak ?? 0))
    : 0;

  const months   = t("stats_month_short");
  const bestMonth = getBestMonth(monthlyData);
  const bestMonthLabel = bestMonth.idx >= 0
    ? `${months[bestMonth.idx]} ${bestMonth.pct}%`
    : "—";

  const handleShare = async () => {
    const msg = t("share_stats_msg")
      .replace(/{{streak}}/g, String(bestStreak))
      .replace(/{{total}}/g,  String(totalDone))
      .replace(/{{month}}/g,  bestMonthLabel);
    try {
      await Share.share({ message: msg });
    } catch (_) {}
  };

  // Sort habits by streak desc for leaderboard
  const leaderboard = [...habits]
    .sort((a, b) => (b.streak ?? 0) - (a.streak ?? 0))
    .slice(0, 5);

  // ── Monthly bar chart ──────────────────────────────────────
  const barW    = Math.floor(CHART_W / 12) - 4;
  const chartH  = 140;
  const maxPct  = Math.max(...monthlyData.filter((v) => v !== null), 1);

  const currentMonth = new Date().getMonth();

  // ── Heatmap grid ──────────────────────────────────────────
  const CELL   = 11;
  const GAP    = 2;
  const COLS   = Math.ceil(90 / 7);
  const heatW  = COLS * (CELL + GAP);
  const heatH  = 7  * (CELL + GAP);

  if (statsLoading) {
    return (
      <View style={[styles.screen, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  const hasAnyData = totalDone > 0 || habits.length > 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backArrow}>‹</Text>
        </TouchableOpacity>
        <Text style={[styles.pageTitle, { fontFamily: bold }]}>{t("stats_title")}</Text>
        <TouchableOpacity onPress={handleShare} style={styles.shareBtn} disabled={!hasAnyData}>
          <Ionicons name="share-social-outline" size={22} color={hasAnyData ? "#7C3AED" : "#D1D5DB"} />
        </TouchableOpacity>
      </View>

      {!hasAnyData && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateEmoji}>📊</Text>
          <Text style={[styles.emptyStateTitle, { fontFamily: bold }]}>{t("stats_no_data_yet")}</Text>
          <Text style={styles.emptyStateHint}>{t("stats_empty_hint")}</Text>
        </View>
      )}

      {/* ── Monthly chart card ─────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("stats_this_year")} {new Date().getFullYear()}</Text>
        <Text style={styles.cardSub}>{t("stats_year_chart_subtitle")}</Text>

        {monthlyData.every((v) => v === null) ? (
          <Text style={styles.empty}>{t("stats_no_data_yet")}</Text>
        ) : (
          <>
            <Svg width={CHART_W} height={chartH + 24} style={styles.svg}>
              {monthlyData.map((pct, i) => {
                const barH = pct !== null ? Math.max(Math.round((pct / maxPct) * (chartH - 20)), 4) : 0;
                const x    = i * (barW + 4);
                const y    = chartH - barH;
                const isNow = i === currentMonth;
                const fill  = pct === null ? "#EDE9FE"
                  : isNow    ? "#7C3AED"
                  : "#A78BFA";
                return (
                  <Rect
                    key={i}
                    x={x} y={y}
                    width={barW} height={Math.max(barH, 2)}
                    rx={3} fill={fill}
                  />
                );
              })}
              {/* Percentage label on hover-equivalent: show for best month */}
              {bestMonth.idx >= 0 && (() => {
                const i    = bestMonth.idx;
                const barH = Math.max(Math.round((bestMonth.pct / maxPct) * (chartH - 20)), 4);
                const x    = i * (barW + 4) + barW / 2;
                const y    = chartH - barH - 4;
                return (
                  <SvgText
                    x={x} y={y}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#7C3AED"
                    fontWeight="bold"
                  >
                    {bestMonth.pct}%
                  </SvgText>
                );
              })()}
            </Svg>

            {/* Month labels */}
            <View style={styles.monthLabels}>
              {months.map((m, i) => (
                <Text
                  key={i}
                  style={[
                    styles.monthLabel,
                    i === currentMonth && styles.monthLabelActive,
                  ]}
                >
                  {m}
                </Text>
              ))}
            </View>
          </>
        )}
      </View>

      {/* ── All-time summary ───────────────────────────── */}
      <Text style={[styles.sectionTitle, { fontFamily: semi }]}>{t("stats_summary")}</Text>
      <View style={styles.summaryRow}>
        <SummaryCard
          gradient={["#f5d6ff", "#e0b3ff"]}
          icon="✅"
          value={String(totalDone)}
          label={t("stats_total_completions")}
        />
        <SummaryCard
          gradient={["#ffdede", "#ffb3b3"]}
          icon="🔥"
          value={`${bestStreak}`}
          label={t("stats_best_streak")}
          sub={t("stats_days")}
        />
        <SummaryCard
          gradient={["#f6e7c7", "#ffd180"]}
          icon="🏆"
          value={bestMonthLabel}
          label={t("stats_best_month")}
        />
      </View>

      {/* ── Leaderboard ────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("stats_leaderboard")}</Text>
        {leaderboard.length === 0 ? (
          <Text style={styles.empty}>{t("stats_leaderboard_empty")}</Text>
        ) : (
          leaderboard.map((h, i) => (
            <View key={h.id ?? h.name} style={styles.leaderRow}>
              <Text style={styles.leaderRank}>
                {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
              </Text>
              <Text style={styles.leaderEmoji}>{h.emoji}</Text>
              <Text style={styles.leaderName} numberOfLines={1}>
                {h.nameKey ? t(h.nameKey) : h.name}
              </Text>
              <Text style={styles.leaderStreak}>{h.streak ?? 0} 🔥</Text>
            </View>
          ))
        )}
      </View>

      {/* ── Heatmap ────────────────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("stats_heatmap")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Svg width={heatW} height={heatH} style={{ marginTop: 8 }}>
            {heatmapData.map((pct, dayIdx) => {
              const col = Math.floor(dayIdx / 7);
              const row = dayIdx % 7;
              const x   = col * (CELL + GAP);
              const y   = row * (CELL + GAP);
              return (
                <Rect
                  key={dayIdx}
                  x={x} y={y}
                  width={CELL} height={CELL}
                  rx={2}
                  fill={heatColor(pct)}
                />
              );
            })}
          </Svg>
        </ScrollView>
        {/* Legend */}
        <View style={styles.legendRow}>
          <Text style={styles.legendLabel}>{t("stats_heatmap_less")}</Text>
          {["#F3F4F6","#FDE68A","#86EFAC","#34D399","#059669"].map((c) => (
            <View key={c} style={[styles.legendDot, { backgroundColor: c }]} />
          ))}
          <Text style={styles.legendLabel}>{t("stats_heatmap_more")}</Text>
        </View>
      </View>

      {/* ── Day-of-Week chart ─────────────────────────── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("stats_dow_title")}</Text>
        <Text style={styles.cardSub}>{t("stats_dow_subtitle")}</Text>
        {dowData.every((v) => v === 0) ? (
          <Text style={styles.empty}>{t("stats_no_data_yet")}</Text>
        ) : (() => {
          const dowLabels = t("stats_dow_labels");
          const maxDow = Math.max(...dowData, 1);
          return (
            <View style={{ gap: 6, marginTop: 4 }}>
              {dowData.map((count, i) => {
                const pct = count / maxDow;
                const isBest = count === maxDow && count > 0;
                return (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ width: 30, fontSize: 11, color: isBest ? "#7C3AED" : "#999", fontWeight: isBest ? "700" : "400" }}>
                      {dowLabels[i]}
                    </Text>
                    <View style={{ flex: 1, height: 10, backgroundColor: "#EDE9FE", borderRadius: 5 }}>
                      <View style={{ height: 10, width: `${pct * 100}%`, backgroundColor: isBest ? "#7C3AED" : "#A78BFA", borderRadius: 5 }} />
                    </View>
                    <Text style={{ width: 24, fontSize: 11, color: "#666", textAlign: "right" }}>{count}</Text>
                  </View>
                );
              })}
            </View>
          );
        })()}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

// ── Summary Card ──────────────────────────────────────────────
function SummaryCard({ gradient, icon, value, label, sub }) {
  return (
    <LinearGradient colors={gradient} style={styles.summaryCard}>
      <Text style={styles.summaryIcon}>{icon}</Text>
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? <Text style={styles.summarySub}>{sub}</Text> : null}
      <Text style={styles.summaryLabel}>{label}</Text>
    </LinearGradient>
  );
}

// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#faf5ff",
  },
  content: {
    paddingHorizontal: CARD_PADDING,
    paddingTop: 56,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
  },
  shareBtn: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "flex-end",
  },
  backArrow: {
    fontSize: 30,
    color: "#7C3AED",
    lineHeight: 34,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F1235",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 48,
    gap: 10,
  },
  emptyStateEmoji: { fontSize: 48 },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F1235",
    textAlign: "center",
  },
  emptyStateHint: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F1235",
    marginBottom: 2,
  },
  cardSub: {
    fontSize: 12,
    color: "#888",
    marginBottom: 14,
  },
  svg: {
    alignSelf: "flex-start",
  },
  monthLabels: {
    flexDirection: "row",
    marginTop: 6,
  },
  monthLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 8,
    color: "#999",
  },
  monthLabelActive: {
    color: "#7C3AED",
    fontWeight: "700",
  },
  empty: {
    color: "#aaa",
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F1235",
    marginBottom: 10,
    marginTop: 4,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
  },
  summaryIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F1235",
  },
  summarySub: {
    fontSize: 10,
    color: "#666",
  },
  summaryLabel: {
    fontSize: 10,
    color: "#555",
    textAlign: "center",
    marginTop: 2,
  },
  leaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F0FF",
    gap: 8,
  },
  leaderRank: {
    fontSize: 18,
    width: 30,
    textAlign: "center",
  },
  leaderEmoji: {
    fontSize: 20,
  },
  leaderName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#1F1235",
  },
  leaderStreak: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7C3AED",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    justifyContent: "flex-end",
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 10,
    color: "#999",
    marginHorizontal: 2,
  },
});
