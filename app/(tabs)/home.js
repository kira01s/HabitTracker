import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { C, T, S, R, cardBase } from "../../constants/ds";
import { useFontFamily } from "../../constants/fonts";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SvgXml } from "react-native-svg";
import ConfettiCannon from "react-native-confetti-cannon";

import * as Haptics from "expo-haptics";
import { getTodayMoods, saveMood } from "../../utils/moodStorage";

import { useAuth } from "../../context/authcontext";
import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { usePremium } from "../../context/PremiumContext";
import { getLevelInfo, useGamification } from "../../components/home/useGamification";
import { useMood } from "../../components/home/useMood";
import { getWeekDates, useWeeklyChallenge } from "../../components/home/useWeeklyChallenge";
import { ReorderModal } from "../../components/home/ReorderModal";
import { habits as ALL_HABITS } from "../../data/habits";
import { checkAndSaveAchievements } from "../../utils/achievements";
import { maybeShowRatingPrompt } from "../../utils/ratingPrompt";
import {
  getCalorieAdjustment,
  getCyclePhase,
  getMoodInfo,
  getPhaseAdvice,
} from "../../utils/cycleCalculations";

// ─── Constants ───────────────────────────────────────────────
const TODAY = new Date().toDateString();
const DELETE_WIDTH = 80;
const LEVEL_XP = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5500];
const RANKS = [
  "Beginner",
  "Explorer",
  "Challenger",
  "Warrior",
  "Hero",
  "Champion",
  "Legend",
  "Master",
  "Elite",
  "Legend+",
];
const RANK_KEYS = [
  "rank_beginner",
  "rank_explorer",
  "rank_challenger",
  "rank_warrior",
  "rank_hero",
  "rank_champion",
  "rank_legend",
  "rank_master",
  "rank_elite",
  "rank_legend_plus",
];
const MOOD_TIP_KEYS = {
  1: ["home_tip_1_0", "home_tip_1_1", "home_tip_1_2", "home_tip_1_3"],
  2: ["home_tip_2_0", "home_tip_2_1", "home_tip_2_2", "home_tip_2_3"],
  3: ["home_tip_3_0", "home_tip_3_1", "home_tip_3_2", "home_tip_3_3"],
  4: ["home_tip_4_0", "home_tip_4_1", "home_tip_4_2", "home_tip_4_3"],
  5: ["home_tip_5_0", "home_tip_5_1", "home_tip_5_2", "home_tip_5_3"],
};
const ENCOURAGE_KEYS = [
  "home_encourage_0",
  "home_encourage_1",
  "home_encourage_2",
  "home_encourage_3",
  "home_encourage_4",
  "home_encourage_5",
  "home_encourage_6",
  "home_encourage_7",
];
const MOODS = ["😫", "😔", "😐", "😊", "🤩"];
const MOOD_COLORS = ["#FDA4AF", "#FCD34D", "#93C5FD", "#86EFAC", "#C4B5FD"];

// ─── Helpers ─────────────────────────────────────────────────
function getISOWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function getHabitDisplayName(habit, t) {
  const def = ALL_HABITS.find((a) => a.name === habit.name);
  return def?.nameKey ? t(def.nameKey) : habit.name;
}

// getLevelInfo + useGamification extracted to components/home/useGamification.js

// useMood extracted to components/home/useMood.js

// getWeekDates + useWeeklyChallenge extracted to components/home/useWeeklyChallenge.js

// ─── useWaterGoal ────────────────────────────────────────────
function useWaterGoal(fallback = 2000) {
  const [waterGoal, setWaterGoal] = useState(fallback);
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem("waterGoal")
        .then((val) => { if (val) setWaterGoal(Number(val)); })
        .catch(() => {});
    }, []),
  );
  return waterGoal;
}

// ─── CircularProgress ────────────────────────────────────────
function CircularProgress({ value, total, size = 96 }) {
  const r = (size - 14) / 2;
  const circ = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(value / total, 1) : 0;
  const off = circ * (1 - pct);
  const cx = size / 2;
  const cy = size / 2;
  const xml = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="rgba(255,255,255,0.18)" stroke-width="9" fill="none"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="white" stroke-width="9" fill="none"
      stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"
      stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"/>
    <text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em"
      fill="white" font-size="22" font-weight="bold">${Math.round(pct * 100)}%</text>
  </svg>`;
  return <SvgXml xml={xml} />;
}

// ─── HeaderCard ──────────────────────────────────────────────
function HeaderCard({
  userName,
  habits,
  completedToday,
  xp,
  level,
  rank,
  xpProgress,
  xpToNext,
  streak,
  freezeCount,
  onAddHabit,
  onPressRank,
}) {
  const { t, language } = useLanguage();
  const { bold, semi } = useFontFamily();
  const total = habits.length;
  const remaining = total - completedToday;
  const pct = total > 0 ? Math.round((completedToday / total) * 100) : 0;
  const leftText = (() => {
    if (total === 0) return t("home_no_habits_yet");
    if (remaining === 0) return t("home_all_done");
    const n = remaining;
    const mod10 = n % 10;
    const mod100 = n % 100;
    const isFew = mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20);
    if (mod10 === 1 && mod100 !== 11) return t("home_habit_left");
    if (isFew) return t("home_habits_left_few", { n });
    return t("home_habits_left", { n });
  })();

  const locale = language === "ru" ? "ru-RU" : language === "ro" ? "ro-RO" : "en-US";
  const dateStr = new Date().toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const translatedRank = RANK_KEYS[RANKS.indexOf(rank)] ? t(RANK_KEYS[RANKS.indexOf(rank)]) : rank;

  return (
    <LinearGradient
      colors={["#6D28D9", "#8B5CF6", "#A78BFA"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={hd.card}
    >
      {/* Top row: greeting + date */}
      <View style={hd.topRow}>
        <View>
          <Text style={[hd.greeting, { fontFamily: bold }]}>{t("home_greeting", { name: userName })}</Text>
          <Text style={[hd.date, { fontFamily: semi }]}>{dateStr}</Text>
        </View>
        <TouchableOpacity
          style={hd.rankBadge}
          onPress={onPressRank}
          activeOpacity={0.75}
        >
          <Text style={hd.rankTxt}>🏅 {translatedRank}</Text>
        </TouchableOpacity>
      </View>

      <View style={hd.progressRow}>
        <CircularProgress value={completedToday} total={total || 1} size={96} />
        <View style={hd.progressInfo}>
          <Text style={[hd.leftText, { fontFamily: bold }]}>{leftText}</Text>
          <View style={hd.bar}>
            <View style={[hd.barFill, { width: `${pct}%` }]} />
          </View>
          <View style={hd.stats}>
            <Text style={hd.stat}>🔥 {streak}</Text>
            <Text style={hd.sep}>·</Text>
            <Text style={hd.stat}>⭐ {xp} XP</Text>
            <Text style={hd.sep}>·</Text>
            <Text style={hd.stat}>Lv.{level}</Text>
            {freezeCount > 0 && (
              <>
                <Text style={hd.sep}>·</Text>
                <Text style={hd.stat}>🛡️ {freezeCount}</Text>
              </>
            )}
          </View>
        </View>
      </View>

      {/* XP progress toward next level */}
      <View style={hd.xpSection}>
        <View style={hd.xpLabelRow}>
          <Text style={hd.xpLabel}>
            {t("home_level_label", { level, next: level + 1 })}
          </Text>
          <Text style={hd.xpLabel}>{t("home_xp_to_go", { xp: xpToNext })}</Text>
        </View>
        <View style={hd.xpBarBg}>
          <View style={[hd.xpBarFill, { width: `${Math.round(xpProgress * 100)}%` }]} />
        </View>
      </View>

      <TouchableOpacity
        onPress={onAddHabit}
        activeOpacity={0.82}
        style={hd.addWrap}
      >
        <View style={hd.addBtn}>
          <Ionicons name="add" size={18} color="white" />
          <Text style={[hd.addTxt, { fontFamily: bold }]}>{t("home_add_habit")}</Text>
        </View>
      </TouchableOpacity>
    </LinearGradient>
  );
}

const hd = StyleSheet.create({
  card: {
    width: "92%",
    borderRadius: 28,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 7 },
    elevation: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  greeting: {
    fontSize: 22,
    color: "white",
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  date: {
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    fontWeight: "500",
    marginTop: 3,
    letterSpacing: 0.2,
  },
  rankBadge: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  rankTxt: {
    fontSize: 11,
    color: "white",
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    gap: 18,
  },
  progressInfo: { flex: 1 },
  leftText: {
    fontSize: 15,
    color: "white",
    fontWeight: "700",
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  bar: {
    height: 6,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 10,
  },
  barFill: { height: "100%", backgroundColor: "white", borderRadius: 99 },
  stats: { flexDirection: "row", alignItems: "center", gap: 6 },
  stat: { fontSize: 12, color: "rgba(255,255,255,0.82)", fontWeight: "600" },
  sep: { fontSize: 11, color: "rgba(255,255,255,0.35)" },
  xpSection: {
    marginBottom: 14,
  },
  xpLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  xpLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.6)",
    fontWeight: "600",
  },
  xpBarBg: {
    height: 5,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 99,
    overflow: "hidden",
  },
  xpBarFill: {
    height: "100%",
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 99,
  },
  addWrap: { borderRadius: 14, overflow: "hidden" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 13,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  addTxt: { color: "white", fontWeight: "700", fontSize: 15 },
});

// ─── MoodPicker ──────────────────────────────────────────────
function MoodPicker({ mood, onSelectMood, userName, moodCount, todayEmojis = [], isPremiumUser }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const limitReached = !isPremiumUser && moodCount >= 5;
  const MOOD_LABELS_T = [
    t("home_mood_awful"),
    t("home_mood_bad"),
    t("home_mood_okay"),
    t("home_mood_good"),
    t("home_mood_amazing"),
  ];
  return (
    <View style={[md.card, { backgroundColor: theme.card }]}>
      <Text style={[md.title, { color: theme.text }]}>
        {t("home_how_feeling", { name: userName })}
      </Text>

      {/* PROGRESS BAR */}
      <View style={{ marginBottom: 12 }}>
        <View style={md.progressBg}>
          <View
            style={{
              width: `${Math.min(moodCount * 20, 100)}%`,
              height: "100%",
              backgroundColor: moodCount >= 5 ? "#22C55E" : "#7C3AED",
              borderRadius: 10,
            }}
          />
        </View>
        <Text style={md.progressText}>
          {moodCount === 0
            ? t("home_no_checkins")
            : t("home_checkins_today", { n: moodCount })}
        </Text>
      </View>

      {limitReached ? (
        <View style={{ alignItems: "center", paddingVertical: 8 }}>
          <View style={{ flexDirection: "row", gap: 4, flexWrap: "wrap", justifyContent: "center" }}>
            {todayEmojis.map((e, i) => (
              <Text key={i} style={{ fontSize: 26 }}>{e}</Text>
            ))}
          </View>
        </View>
      ) : (
        <View style={md.row}>
          {MOODS.map((emoji, i) => {
            const selected = mood === i + 1;
            const color = MOOD_COLORS[i];
            return (
              <TouchableOpacity
                key={i}
                style={[
                  md.btn,
                  selected && {
                    backgroundColor: color + "33",
                    borderColor: color,
                    borderWidth: 2,
                  },
                ]}
                onPress={() => onSelectMood(i + 1)}
                activeOpacity={0.7}
              >
                <Text
                  style={[md.emoji, selected && { transform: [{ scale: 1.2 }] }]}
                >
                  {emoji}
                </Text>
                {selected && (
                  <Text
                    style={[md.label, { color: i === 1 ? "#92400E" : "#5B21B6" }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {MOOD_LABELS_T[i]}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* INSIGHTS LINK */}
      <TouchableOpacity onPress={() => router.push("/mood-insights")}>
        <Text style={md.link}>{t("home_view_mood_insights")}</Text>
      </TouchableOpacity>
    </View>
  );
}

const md = StyleSheet.create({
  card: {
    width: "92%",
    backgroundColor: "white",
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  title: {
    fontSize: 14,
    fontWeight: "500",
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 14,
  },
  namePart: { fontWeight: "700", color: "#7C3AED" },
  progressBg: {
    height: 6,
    backgroundColor: "#EEE",
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 4,
  },
  progressText: {
    textAlign: "center",
    fontSize: 11,
    color: "#9CA3AF",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 4,
  },
  btn: {
    width: 52,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#F5F3FF",
    borderWidth: 2,
    borderColor: "transparent",
  },
  emoji: { fontSize: 26 },
  label: { fontSize: 8, fontWeight: "700", marginTop: 4, textAlign: "center", width: "100%" },
  link: {
    textAlign: "center",
    marginTop: 10,
    color: "#7C3AED",
    fontSize: 13,
    fontWeight: "600",
  },
});

// ─── CyclePhaseCard ──────────────────────────────────────────
function CyclePhaseCard() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [phase, setPhase] = useState(null);
  const [calories, setCalories] = useState(null); // { maintenance, loss, gain }
  const [adjustment, setAdjustment] = useState(0);
  const [showCal, setShowCal] = useState(true);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const raw = await AsyncStorage.getItem("cycleData");
          if (!raw) { setPhase(null); return; }
          const { date } = JSON.parse(raw);
          const p = getCyclePhase(date);
          setPhase(p);
          const adj = getCalorieAdjustment(p);
          setAdjustment(adj);
          const goalRaw = await AsyncStorage.getItem("calorieGoal");
          if (goalRaw) {
            const { maintenance, loss, gain } = JSON.parse(goalRaw);
            if (maintenance) setCalories({ maintenance, loss, gain });
          }
          const calPref = await AsyncStorage.getItem("cycleCalVisible");
          if (calPref !== null) setShowCal(calPref === "true");
        } catch (_) {}
      })();
    }, []),
  );

  const toggleShowCal = async () => {
    const next = !showCal;
    setShowCal(next);
    await AsyncStorage.setItem("cycleCalVisible", String(next)).catch(() => {});
  };

  if (!phase) return null;

  const mood = getMoodInfo(phase);
  const advice = t(getPhaseAdvice(phase));
  const adjColor = adjustment > 0 ? "#D97706" : adjustment < 0 ? "#059669" : "#6B7280";

  return (
    <View style={[cp.card, { borderLeftColor: mood.color, backgroundColor: theme.card }]}>
      <View style={cp.top}>
        <View style={[cp.iconBox, { backgroundColor: mood.color + "22" }]}>
          <Text style={cp.iconEmoji}>{mood.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={cp.label}>{t("home_cycle_phase")}</Text>
          <Text style={cp.phase}>{t("cycle_phase_suffix")} {t("phase_" + phase.toLowerCase())}</Text>
        </View>
        <View style={[cp.adjBadge, { backgroundColor: adjColor + "18" }]}>
          <Text style={[cp.adjTxt, { color: adjColor }]}>
            {adjustment !== 0 ? `${adjustment > 0 ? "+" : ""}${adjustment} kcal` : "= kcal"}
          </Text>
        </View>
      </View>
      <Text style={cp.advice}>{advice}</Text>
      {calories !== null && (
        <View style={cp.calRow}>
          <TouchableOpacity
            style={cp.calToggleRow}
            onPress={toggleShowCal}
            activeOpacity={0.7}
          >
            <Text style={[cp.calAdjNote, { color: adjColor }]}>
              {adjustment !== 0
                ? t("home_kcal_adjusted", { adj: `${adjustment > 0 ? "+" : ""}${adjustment}` })
                : t("home_no_kcal_change")}
            </Text>
            <Ionicons name={showCal ? "chevron-up" : "chevron-down"} size={14} color="#9CA3AF" />
          </TouchableOpacity>
          {showCal && (
            <View style={cp.calChips}>
              <View style={[cp.calChip, { borderTopColor: "#7C3AED" }]}>
                <Text style={cp.calChipLabel}>{t("home_maintain")}</Text>
                <Text style={[cp.calChipVal, { color: "#7C3AED" }]}>{calories.maintenance + adjustment}</Text>
                <Text style={cp.calChipUnit}>kcal</Text>
              </View>
              <View style={[cp.calChip, { borderTopColor: "#EC4899" }]}>
                <Text style={cp.calChipLabel}>{t("home_loss")}</Text>
                <Text style={[cp.calChipVal, { color: "#EC4899" }]}>{calories.loss + adjustment}</Text>
                <Text style={cp.calChipUnit}>kcal</Text>
              </View>
              <View style={[cp.calChip, { borderTopColor: "#F59E0B" }]}>
                <Text style={cp.calChipLabel}>{t("home_gain")}</Text>
                <Text style={[cp.calChipVal, { color: "#D97706" }]}>{calories.gain + adjustment}</Text>
                <Text style={cp.calChipUnit}>kcal</Text>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const cp = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: "#EC4899",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  iconBox: {
    width: 42, height: 42, borderRadius: 13,
    alignItems: "center", justifyContent: "center",
  },
  iconEmoji: { fontSize: 22 },
  label: {
    fontSize: 10, fontWeight: "700", color: "#EC4899",
    letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 2,
  },
  phase: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  adjBadge: {
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 10,
  },
  adjTxt: { fontSize: 13, fontWeight: "700" },
  advice: { fontSize: 13, color: "#6B7280", lineHeight: 19, marginBottom: 8 },
  calRow: {
    backgroundColor: "#F9FAFB", borderRadius: 12,
    padding: 10, gap: 8,
  },
  calToggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 6 },
  calAdjNote: { fontSize: 11, fontWeight: "700", textAlign: "center" },
  calChips: { flexDirection: "row", gap: 6 },
  calChip: {
    flex: 1, backgroundColor: "white", borderRadius: 10,
    borderTopWidth: 3, padding: 8, alignItems: "center",
    shadowColor: "#6D28D9", shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  calChipLabel: { fontSize: 10, color: "#9CA3AF", fontWeight: "600", marginBottom: 2 },
  calChipVal: { fontSize: 15, fontWeight: "800" },
  calChipUnit: { fontSize: 9, color: "#9CA3AF", fontWeight: "500" },
});

// ─── WeeklySummaryCard ───────────────────────────────────────
function WeeklySummaryCard() {
  const { habits } = useHabits();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [weekLogs, setWeekLogs] = useState({});

  const weekDates = (() => {
    const d = new Date();
    const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
    const mon = new Date(d);
    mon.setDate(d.getDate() + diff);
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(mon);
      day.setDate(mon.getDate() + i);
      return day.toDateString();
    });
  })();

  const DAY_LABELS = t("setup_week_days");
  const todayStr = new Date().toDateString();

  useFocusEffect(
    useCallback(() => {
      if (habits.length === 0) return;
      (async () => {
        try {
          const keys = habits.map(h => `habit_log_${h.id ?? h.name}`);
          const results = await AsyncStorage.multiGet(keys);
          const logs = {};
          results.forEach(([, val], i) => {
            const hk = habits[i].id ?? habits[i].name;
            const stored = val ? JSON.parse(val) : [];
            const today = new Date().toDateString();
            logs[hk] = habits[i].lastCompletedDate === today && !stored.includes(today)
              ? [...stored, today]
              : stored;
          });
          setWeekLogs(logs);
        } catch (_) {}
      })();
    }, [habits]),
  );

  if (habits.length === 0) return null;

  // Per-day: how many habits were completed
  const activeDays = weekDates.filter(date =>
    habits.some(h => (weekLogs[h.id ?? h.name] || []).includes(date))
  ).length;

  const shown = habits.slice(0, 5);

  return (
    <View style={[ws.card, { backgroundColor: theme.card, shadowColor: theme.cardShadow }]}>
      {/* Header */}
      <View style={ws.topRow}>
        <Text style={[ws.title, { color: theme.text }]}>{t("home_weekly_summary")}</Text>
        <Text style={ws.sub}>{t("home_active_days", { n: activeDays })}</Text>
      </View>

      {/* Day labels */}
      <View style={ws.gridRow}>
        <View style={ws.emojiCell} />
        {DAY_LABELS.map((d, i) => (
          <View key={i} style={ws.cell}>
            <Text style={[ws.dayLbl, { color: weekDates[i] === todayStr ? C.primary : theme.textMuted }]}>{d}</Text>
          </View>
        ))}
      </View>

      {/* Heatmap rows */}
      {shown.map((habit) => {
        const log = weekLogs[habit.id ?? habit.name] || [];
        return (
          <View key={habit.id ?? habit.name} style={ws.gridRow}>
            <View style={ws.emojiCell}>
              <Text style={ws.emoji}>{habit.emoji}</Text>
            </View>
            {weekDates.map((date, di) => {
              const done = log.includes(date);
              const isToday = date === todayStr;
              return (
                <View key={di} style={ws.cell}>
                  <View style={[
                    ws.square,
                    { backgroundColor: theme.border },
                    done && ws.squareDone,
                    isToday && !done && ws.squareToday,
                  ]} />
                </View>
              );
            })}
          </View>
        );
      })}

      {habits.length > 5 && (
        <Text style={[ws.more, { color: theme.textMuted }]}>+{habits.length - 5}</Text>
      )}
    </View>
  );
}

const ws = StyleSheet.create({
  card: {
    width: "96%",
    ...cardBase,
    paddingVertical: S.sm,
    marginBottom: S.md,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: { ...T.sectionTitle, fontSize: 13 },
  sub:   { ...T.bodySmall, color: C.primaryLight, fontWeight: "700" },
  gridRow:   { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  emojiCell: { width: 26, alignItems: "center" },
  emoji:     { fontSize: 13 },
  cell:      { flex: 1, alignItems: "center" },
  dayLbl:    { fontSize: 9, fontWeight: "700" },
  square: {
    width: 18, height: 18,
    borderRadius: 4,
  },
  squareDone:  { backgroundColor: C.primary },
  squareToday: { borderWidth: 1.5, borderColor: C.primaryLight },
  more: { fontSize: 10, color: C.textMuted, textAlign: "right", marginTop: 2 },
});

// ─── TipCard ─────────────────────────────────────────────────
function TipCard({ tip }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[tc.card, { backgroundColor: theme.card }]}>
      <View style={tc.iconWrap}>
        <Text style={tc.icon}>💡</Text>
      </View>
      <Text style={[tc.title, { color: theme.text }]}>{t("home_daily_tip")}</Text>
      <Text style={[tc.text, { color: theme.textSub }]}>
        {tip ?? t("home_tip_placeholder")}
      </Text>
    </View>
  );
}

const tc = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 22,
    padding: 16,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    justifyContent: "flex-start",
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FEF9C3",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  icon: { fontSize: 18 },
  title: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
    letterSpacing: 0.4,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  text: { fontSize: 13, color: "#374151", fontWeight: "500", lineHeight: 19 },
});

// ─── LevelsModal ─────────────────────────────────────────────
function LevelsModal({ visible, onClose, currentLevel }) {
  const { t } = useLanguage();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={lv.backdrop} onPress={onClose} />
      <View style={lv.sheet}>
        <View style={lv.handle} />
        <Text style={lv.title}>{t("home_level_roadmap")}</Text>
        <ScrollView showsVerticalScrollIndicator={false}>
          {RANKS.map((rankName, i) => {
            const lvl = i + 1;
            const xpNeeded = LEVEL_XP[i] || 0;
            const xpNext = LEVEL_XP[i + 1];
            const unlocked = currentLevel >= lvl;
            const isCurrent = currentLevel === lvl;
            return (
              <View key={i} style={[lv.row, isCurrent && lv.rowCurrent]}>
                <View style={[lv.badge, unlocked && lv.badgeUnlocked]}>
                  <Text style={[lv.badgeNum, unlocked && lv.badgeNumUnlocked]}>
                    {lvl}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[lv.rankName, isCurrent && lv.rankNameCurrent]}>
                    {t(RANK_KEYS[i])}
                  </Text>
                  <Text style={lv.xpRange}>
                    {xpNeeded} XP{xpNext ? ` → ${xpNext} XP` : t("home_max_level")}
                  </Text>
                </View>
                {isCurrent && (
                  <View style={lv.youTag}>
                    <Text style={lv.youTxt}>{t("home_you")}</Text>
                  </View>
                )}
                {unlocked && !isCurrent && <Text style={lv.check}>✓</Text>}
              </View>
            );
          })}
          <View style={{ height: 20 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const lv = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "72%",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 0,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1F2937",
    letterSpacing: -0.4,
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  rowCurrent: {
    backgroundColor: "#F5F0FF",
    marginHorizontal: -20,
    paddingHorizontal: 20,
    borderRadius: 0,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeUnlocked: { backgroundColor: "#7C3AED" },
  badgeNum: { fontSize: 14, fontWeight: "800", color: "#9CA3AF" },
  badgeNumUnlocked: { color: "#fff" },
  rankName: { fontSize: 15, fontWeight: "700", color: "#6B7280" },
  rankNameCurrent: { color: "#6D28D9" },
  xpRange: { fontSize: 11, color: "#9CA3AF", fontWeight: "500", marginTop: 1 },
  youTag: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  youTxt: {
    fontSize: 10,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.5,
  },
  check: { fontSize: 16, color: "#10B981", fontWeight: "700" },
});

// ─── WeeklyChallengeCard ─────────────────────────────────────
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

const WC_CAT_COLORS = {
  health:       ["#10B981", "#059669"],
  personal:     ["#7C3AED", "#6D28D9"],
  productivity: ["#D97706", "#B45309"],
};

function WeeklyChallengeCard({ challengeDates = [], selectedChallenges = [], onMarkToday, allDoneToday }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const weekDays = getWeekDates();
  const doneSet = new Set(challengeDates);
  const validChallenges = selectedChallenges.filter(ch => ch && ch.id);
  const hasAny = validChallenges.length > 0;
  const accent = hasAny ? (WC_CAT_COLORS[validChallenges[0].cat] || WC_CAT_COLORS.personal)[0] : "#7C3AED";

  return (
    <TouchableOpacity
      style={[wk.card, { backgroundColor: theme.card, borderTopColor: accent }]}
      onPress={() => router.push("/weeklyChallenge")}
      activeOpacity={0.85}
    >
      <View style={wk.body}>
        {/* Header row */}
        <View style={wk.headerRow}>
          <View style={[wk.iconWrap, { backgroundColor: accent + "18" }]}>
            <Text style={wk.icon}>🏆</Text>
          </View>
          <Text style={[wk.sectionLabel, { color: accent }]}>
            {t("home_weekly_challenge").replace("\n", " ")}
          </Text>
        </View>

        {hasAny ? (
          <View style={wk.challengesList}>
            {validChallenges.map((ch) => {
              const color = (WC_CAT_COLORS[ch.cat] || WC_CAT_COLORS.personal)[0];
              return (
                <View key={ch.id} style={wk.challengeItem}>
                  <View style={[wk.emojiWrap, { backgroundColor: color + "22" }]}>
                    <Text style={wk.challengeEmoji}>{ch.emoji}</Text>
                  </View>
                  <Text style={[wk.challengeName, { color: theme.text }]} numberOfLines={2}>{ch.title}</Text>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={wk.emptyHint}>{t("wc_tap_to_choose")}</Text>
        )}

        {/* 7 day dots */}
        <View style={wk.dots}>
          {weekDays.map((d, i) => {
            const active = doneSet.has(d);
            const isToday = d === new Date().toISOString().split("T")[0];
            return (
              <View key={i} style={wk.dotCol}>
                <View style={[
                  wk.dot,
                  active && [{ backgroundColor: accent, borderColor: accent }],
                  isToday && !active && [wk.dotToday, { borderColor: accent }],
                ]} />
                <Text style={[wk.dotLabel, active && { color: accent, fontWeight: "700" }]}>
                  {DAY_LETTERS[i]}
                </Text>
              </View>
            );
          })}
        </View>

        {hasAny && (
          <TouchableOpacity
            style={[wk.markBtn, { backgroundColor: accent }, allDoneToday && wk.markBtnDone]}
            onPress={(e) => { e.stopPropagation?.(); onMarkToday?.(); }}
            activeOpacity={0.75}
          >
            <Text style={[wk.markBtnTxt, allDoneToday && wk.markBtnTxtDone]}>
              {allDoneToday ? t("wc_done_today") : t("wc_mark_done")}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const wk = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 18,
    borderTopWidth: 4,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.09,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  body: { padding: 13 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 10,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 14 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    flex: 1,
  },
  challengesList: { gap: 7, marginBottom: 12 },
  challengeItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  emojiWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  challengeEmoji: { fontSize: 16 },
  challengeName: { fontSize: 12, fontWeight: "600", flex: 1, lineHeight: 16 },
  emptyHint: { fontSize: 11, color: "#9CA3AF", marginBottom: 12, lineHeight: 16 },
  dots: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  dotCol: { alignItems: "center", gap: 3 },
  dot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dotToday: { backgroundColor: "transparent" },
  dotLabel: { fontSize: 8, color: "#D1D5DB", fontWeight: "700" },
  markBtn: { borderRadius: 10, paddingVertical: 7, alignItems: "center" },
  markBtnDone: { backgroundColor: "#D1FAE5" },
  markBtnTxt: { fontSize: 11, fontWeight: "700", color: "#fff" },
  markBtnTxtDone: { color: "#065F46" },
});

// ─── SwipeableCard ───────────────────────────────────────────
function SwipeableCard({ habitId, habitName, onDelete, children }) {
  const { t } = useLanguage();
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);

  const closeCard = () => {
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    isOpen.current = false;
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dy) < 15,
      onPanResponderMove: (_, g) => {
        if (g.dx < 0) translateX.setValue(Math.max(g.dx, -DELETE_WIDTH));
        else if (isOpen.current)
          translateX.setValue(Math.min(g.dx - DELETE_WIDTH, 0));
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx < -40) {
          Animated.spring(translateX, {
            toValue: -DELETE_WIDTH,
            useNativeDriver: true,
          }).start();
          isOpen.current = true;
        } else closeCard();
      },
    }),
  ).current;

  const confirmDelete = () => {
    closeCard();
    setTimeout(() => {
      Alert.alert(
        t("delete_habit_title"),
        t("delete_habit_confirm", { name: habitName }),
        [
          { text: t("cancel"), style: "cancel" },
          {
            text: t("delete"),
            style: "destructive",
            onPress: () => onDelete(habitId),
          },
        ],
      );
    }, 150);
  };

  return (
    <View style={sw.wrapper}>
      <View style={sw.deleteArea}>
        <TouchableOpacity
          style={sw.deleteBtn}
          onPress={confirmDelete}
          activeOpacity={0.7}
        >
          <Ionicons name="trash-outline" size={20} color="#DC2626" />
          <Text style={sw.deleteText}>{t("delete")}</Text>
        </TouchableOpacity>
      </View>
      <Animated.View
        style={[sw.card, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const sw = StyleSheet.create({
  wrapper: { width: "92%", marginBottom: 6 },
  deleteArea: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: DELETE_WIDTH,
    backgroundColor: "#FEE2E2",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  deleteText: { fontSize: 11, color: "#DC2626", fontWeight: "600" },
  card: { width: "100%" },
});

// NoteModal extracted to components/home/NoteModal.js

// ReorderRow + ReorderModal extracted to components/home/ReorderModal.js

// ─── usePulse ────────────────────────────────────────────────
function usePulse(toValue = 0.94) {
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue, duration: 50, useNativeDriver: true }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 80,
        useNativeDriver: true,
      }),
    ]).start();
  };
  return { scale, pulse };
}

// ─── Shared card pieces ──────────────────────────────────────
function EmojiBox({ emoji }) {
  const { theme } = useTheme();
  return (
    <View style={[cd.emojiWrap, { backgroundColor: theme.accentLight }]}>
      <Text style={cd.emoji}>{emoji || "⭐"}</Text>
    </View>
  );
}

function DoneBadge() {
  const { t } = useLanguage();
  return (
    <View style={cd.doneBadge}>
      <Text style={cd.doneTxt}>{t("home_done_badge")}</Text>
    </View>
  );
}

function XpBadge({ amount = 10, done }) {
  return (
    <View style={[cd.xpBadge, done && cd.xpBadgeDone]}>
      <Text style={[cd.xpTxt, done && cd.xpTxtDone]}>+{amount} XP</Text>
    </View>
  );
}

function CheckBtn({ done, onPress, onUndo, scale: outerScale, disabled }) {
  const prevDoneRef = useRef(done);
  const innerScale  = useRef(new Animated.Value(1)).current;
  const ringScale   = useRef(new Animated.Value(0.8)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!prevDoneRef.current && done) {
      // Spring pop on the button
      Animated.sequence([
        Animated.spring(innerScale, {
          toValue: 1.45,
          useNativeDriver: true,
          tension: 280,
          friction: 6,
        }),
        Animated.spring(innerScale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 200,
          friction: 10,
        }),
      ]).start();

      // Expanding ring burst
      ringOpacity.setValue(0.75);
      ringScale.setValue(0.85);
      Animated.parallel([
        Animated.timing(ringScale, {
          toValue: 2.4,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(ringOpacity, {
          toValue: 0,
          duration: 450,
          useNativeDriver: true,
        }),
      ]).start();
    }
    prevDoneRef.current = done;
  }, [done]);

  return (
    <View style={cd.checkWrap}>
      {/* Ring burst */}
      <Animated.View
        style={[
          cd.ring,
          { transform: [{ scale: ringScale }], opacity: ringOpacity },
        ]}
        pointerEvents="none"
      />
      {/* Button */}
      <Animated.View
        style={{
          transform: [
            { scale: outerScale || 1 },
            { scale: innerScale },
          ],
        }}
      >
        <TouchableOpacity
          style={[cd.checkBtn, done && cd.checkDone, disabled && cd.checkDisabled]}
          onPress={disabled ? undefined : done ? onUndo : onPress}
          activeOpacity={disabled ? 1 : 0.7}
          disabled={disabled}
        >
          <Ionicons
            name={disabled ? "ban-outline" : "checkmark"}
            size={14}
            color={disabled ? "#D1D5DB" : done ? "white" : "#DDD6FE"}
          />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const cd = StyleSheet.create({
  emojiWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F5F3FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  emoji: { fontSize: 19 },
  name: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1F2937",
    letterSpacing: -0.2,
  },
  streak: { fontSize: 11, color: "#7C3AED", marginTop: 1, fontWeight: "500" },
  editTxt: { fontSize: 12, color: "#C4B5FD", fontWeight: "600" },
  doneBadge: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  doneTxt: { fontSize: 10, color: "#15803D", fontWeight: "700" },
  xpBadge: {
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  xpBadgeDone: { backgroundColor: "#EDE9FE", borderColor: "#C4B5FD" },
  xpTxt: { fontSize: 10, color: "#7C3AED", fontWeight: "700" },
  xpTxtDone: { color: "#6D28D9" },
  checkWrap: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#7C3AED",
  },
  checkBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F3FF",
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    alignItems: "center",
    justifyContent: "center",
  },
  checkDone: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  checkDisabled: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
  base: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: "#C084FC",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  headerRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 10 },
});

const finCard = StyleSheet.create({
  dailyBand: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 10,
  },
  dailyLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
  },
  dailyAmount: {
    fontSize: 18,
    fontWeight: "800",
    color: "white",
  },
  savingsRow: {
    marginTop: 10,
  },
  savingsLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
    marginBottom: 4,
  },
  savingsPct: {
    fontSize: 11,
    color: "#7C3AED",
    fontWeight: "700",
    textAlign: "right",
    marginBottom: 3,
  },
  savingsBarBg: {
    height: 6,
    backgroundColor: "#EDE9FE",
    borderRadius: 99,
    overflow: "hidden",
  },
  savingsBarFill: {
    height: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 99,
  },
});

// ─── WaterCard ───────────────────────────────────────────────
function WaterCard({ habit, index, onAddWater, onComplete, onUncomplete, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const completed = habit.lastCompletedDate === TODAY;
  const drank = habit.waterDate === TODAY ? habit.waterTodayMl || 0 : 0;
  const goal = useWaterGoal(parseInt(habit.params?.dailyGoal || 2000));
  const progress = Math.min(drank / goal, 1);
  const { scale, pulse } = usePulse();
  const { scale: checkScale, pulse: checkPulse } = usePulse(0.88);
  return (
    <View style={[cd.base, { backgroundColor: theme.card }]}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onEdit(habit, index)}
        style={cd.headerRow}
      >
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          <Text style={cd.streak}>
            {habit.streak ? t("home_day_streak", { n: habit.streak }) : t("home_start_streak")}
          </Text>
          {habit.goalDays ? (
            <Text style={{ fontSize: 10, color: "#9CA3AF", marginTop: 1 }}>
              {Math.max(habit.goalDays - (habit.daysLeft ?? habit.goalDays), 0)}/{habit.goalDays} {t("stats_days")}
            </Text>
          ) : null}
        </View>
        <XpBadge amount={10} done={completed} />
      </TouchableOpacity>
      <View style={wt.barBg}>
        <View style={[wt.barFill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={wt.metaRow}>
        <Text style={wt.metaTxt}>{drank} ml</Text>
        <Text style={wt.metaTxt}>{t("home_goal_ml", { n: goal })}</Text>
      </View>
      <View style={wt.actionRow}>
        <Animated.View style={[{ flex: 1 }, { transform: [{ scale }] }]}>
          <TouchableOpacity
            style={wt.btn}
            onPress={() => { pulse(); onAddWater(index, 250); }}
            activeOpacity={0.85}
          >
            <Text style={wt.btnTxt}>{t("home_add_cup")}</Text>
          </TouchableOpacity>
        </Animated.View>
        <CheckBtn
          done={completed}
          scale={checkScale}
          onPress={() => { if (!completed) { checkPulse(); onComplete(index); } }}
          onUndo={() => onUncomplete(index)}
        />
      </View>
    </View>
  );
}

const wt = StyleSheet.create({
  barBg: {
    height: 6,
    backgroundColor: "#EFF6FF",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  barFill: { height: "100%", borderRadius: 99, backgroundColor: "#38BDF8" },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  metaTxt: { fontSize: 12, color: "#9CA3AF", fontWeight: "500" },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  btn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    padding: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  btnTxt: { fontSize: 14, fontWeight: "700", color: "#2563EB" },
});

// ─── SugarCard ───────────────────────────────────────────────
const SUGAR_MAX_DOTS = 10;

function SugarCard({ habit, index, onComplete, onAddSweet, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const completed = habit.lastCompletedDate === TODAY;
  const count = habit.sweetDate === TODAY ? habit.sweetCountToday || 0 : 0;
  const { scale, pulse } = usePulse();

  const filledDots = Math.min(count, SUGAR_MAX_DOTS);
  const extra = count > SUGAR_MAX_DOTS ? count - SUGAR_MAX_DOTS : 0;

  return (
    <TouchableOpacity activeOpacity={0.8} onPress={() => onEdit(habit, index)} style={[cd.base, { backgroundColor: theme.card }]}>
      <View style={cd.headerRow}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          <Text style={cd.streak}>{t("home_day_streak", { n: habit.streak || 0 })}</Text>
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>

      <View style={sg.dotsSection}>
        <Text style={sg.dotsLabel}>{t("today")}</Text>
        <View style={sg.dotsRow}>
          {Array.from({ length: SUGAR_MAX_DOTS }, (_, i) => (
            <View key={i} style={[sg.dot, i < filledDots && sg.dotFilled]} />
          ))}
          {extra > 0 && <Text style={sg.extra}>+{extra}</Text>}
        </View>
        <Text style={sg.dotsCount}>
          {count === 0
            ? t("home_none_today")
            : count === 1
              ? t("home_sweets_eaten_one", { n: count })
              : t("home_sweets_eaten", { n: count })}
        </Text>
      </View>

      <View style={sg.actionRow}>
        <Animated.View style={[{ flex: 1 }, { transform: [{ scale }] }]}>
          <TouchableOpacity
            style={sg.addBtn}
            onPress={(e) => {
              e.stopPropagation?.();
              pulse();
              onAddSweet(index);
            }}
            activeOpacity={0.85}
          >
            <Text style={sg.addTxt}>{t("home_add_sweet")}</Text>
          </TouchableOpacity>
        </Animated.View>
        <CheckBtn done={completed} onPress={(e) => { e.stopPropagation?.(); onComplete(index); }} />
      </View>
    </TouchableOpacity>
  );
}

const sg = StyleSheet.create({
  dotsSection: {
    backgroundColor: "#FDF2F8",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  dotsLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  dotsRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 6 },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#F3D0E7",
    borderWidth: 1.5,
    borderColor: "#FBCFE8",
  },
  dotFilled: { backgroundColor: "#EC4899", borderColor: "#DB2777" },
  extra: {
    fontSize: 12,
    color: "#BE185D",
    fontWeight: "700",
    alignSelf: "center",
  },
  dotsCount: { fontSize: 12, color: "#BE185D", fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  addBtn: {
    flex: 1,
    backgroundColor: "#FDF2F8",
    borderWidth: 1,
    borderColor: "#F9A8D4",
    padding: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  addTxt: { fontSize: 14, fontWeight: "700", color: "#BE185D" },
});

// ─── SmokingCard ─────────────────────────────────────────────
function SmokingCard({ habit, index, onComplete, onUncomplete, onAddCigarette, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const completed = habit.lastCompletedDate === TODAY;
  const count = habit.cigarettesDate === TODAY ? habit.cigarettesToday || 0 : 0;
  const limit = parseInt(habit.params?.cigarettesPerDay || 0);
  const hasLimit = limit > 0;
  const atLimit   = hasLimit && count === limit;
  const exceeded  = hasLimit && count > limit;
  const excess    = exceeded ? count - limit : 0;
  const { scale, pulse } = usePulse();

  return (
    <View style={[cd.base, { backgroundColor: theme.card }]}>
      <TouchableOpacity activeOpacity={0.85} onPress={() => onEdit(habit, index)} style={cd.headerRow}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          <Text style={cd.streak}>{t("home_smoke_free_days", { n: habit.streak || 0 })}</Text>
          {habit.goalDays ? (
            <Text style={{ fontSize: 10, color: "#9CA3AF", marginTop: 1 }}>
              {Math.max(habit.goalDays - (habit.daysLeft ?? habit.goalDays), 0)}/{habit.goalDays} {t("stats_days")}
            </Text>
          ) : null}
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </TouchableOpacity>

      <View style={[
        cnt.section,
        hasLimit && count > 0 && !exceeded && !atLimit && cnt.sectionWithin,
        atLimit && cnt.sectionWithin,
        exceeded && cnt.sectionExceeded,
      ]}>
        <View style={cnt.metaRow}>
          <Text style={[
            cnt.unitLabel,
            hasLimit && count > 0 && !exceeded && { color: "#059669" },
            exceeded && { color: "#DC2626" },
          ]}>
            {t("cigarette")}
          </Text>
          <Text style={[
            cnt.countLabel,
            hasLimit && count > 0 && !exceeded && { color: "#10B981" },
            exceeded && { color: "#DC2626" },
          ]}>
            {hasLimit ? `${count} / ${limit}` : count}
            {exceeded ? `  (+${excess})` : ""}
          </Text>
        </View>
        <View style={cnt.dotsRow}>
          {count === 0 ? (
            <Text style={cnt.emptyHint}>{t("home_smoke_free_today")}</Text>
          ) : (
            Array.from({ length: Math.min(count, 20) }, (_, i) => (
              <View
                key={i}
                style={[
                  cnt.cigBox,
                  hasLimit && i < limit && cnt.cigBoxWithin,
                  hasLimit && i >= limit && cnt.cigBoxExceeded,
                  !hasLimit && cnt.cigBoxWithin,
                ]}
              >
                <Text style={cnt.cigEmoji}>🚬</Text>
              </View>
            ))
          )}
          {count > 20 && <Text style={cnt.overflow}>+{count - 20}</Text>}
        </View>
      </View>

      {exceeded && !completed && (
        <Text style={smc.limitWarn}>{t("smoke_limit_exceeded_warn")}</Text>
      )}
      <View style={smc.actionRow}>
        {completed ? (
          <View style={[cnt.addBtn, cnt.addBtnDone, { flex: 1 }]}>
            <Text style={cnt.addTxtDone}>{t("done_today")}</Text>
          </View>
        ) : (
          <Animated.View style={[{ flex: 1 }, { transform: [{ scale }] }]}>
            <TouchableOpacity
              style={smc.addBtn}
              onPress={() => { pulse(); onAddCigarette(index); }}
              activeOpacity={0.85}
            >
              <Text style={smc.addTxt}>{t("home_add_cigarette")}</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
        <CheckBtn
          done={completed}
          disabled={exceeded && !completed}
          onPress={() => { if (!completed && !exceeded) onComplete(index); }}
          onUndo={() => onUncomplete(index)}
        />
      </View>
    </View>
  );
}

const smc = StyleSheet.create({
  actionRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  addBtn: {
    flex: 1,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    padding: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  addTxt: { fontSize: 14, fontWeight: "700", color: "#7C3AED" },
  limitWarn: {
    fontSize: 11,
    color: "#DC2626",
    fontWeight: "600",
    marginBottom: 8,
    textAlign: "center",
  },
});

// ─── ScheduleTag ─────────────────────────────────────────────
const DAY_FULL = {
  Sun: "Sunday",
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
};
const TODAY_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
  new Date().getDay()
];

function ScheduleTag({ habit }) {
  const { t, language } = useLanguage();
  const scheduleDays = habit.params?.scheduleDays;
  if (!scheduleDays || scheduleDays.length === 0) return null;
  const isActiveDay = scheduleDays.includes(TODAY_ABBR);

  const locale = language === "ru" ? "ru-RU" : language === "ro" ? "ro-RO" : "en-US";
  const rawDayName = new Date().toLocaleDateString(locale, { weekday: "long" });
  const todayDisplay = rawDayName.charAt(0).toUpperCase() + rawDayName.slice(1);

  const isGym = habit.name?.toLowerCase().includes("gym");
  const gymNotes = habit.params?.gymNotes || {};
  const todayNote = gymNotes[TODAY_ABBR];

  let label;
  if (isGym && isActiveDay && todayNote) {
    label = t("home_schedule_gym", { day: todayDisplay, note: todayNote });
  } else if (isActiveDay) {
    label = t("home_schedule_active", { day: todayDisplay });
  } else {
    label = t("home_schedule_rest", { day: todayDisplay });
  }

  return (
    <View style={[sched.tag, isActiveDay ? sched.tagActive : sched.tagRest]}>
      <Text style={[sched.txt, isActiveDay ? sched.txtActive : sched.txtRest]}>
        {label}
      </Text>
    </View>
  );
}
const sched = StyleSheet.create({
  tag: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 4,
    alignSelf: "flex-start",
  },
  tagActive: { backgroundColor: "#F5F0FF" },
  tagRest: { backgroundColor: "#F3F4F6" },
  txt: { fontSize: 11, fontWeight: "600" },
  txtActive: { color: "#7C3AED" },
  txtRest: { color: "#9CA3AF" },
});


// ─── HabitCard ───────────────────────────────────────────────
function HabitCard({ habit, index, onComplete, onUncomplete, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { bold } = useFontFamily();
  const completed = habit.lastCompletedDate === TODAY;
  const { scale, pulse } = usePulse(0.88);

  const [monthCount, setMonthCount] = useState(0);
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const key = `habit_log_${habit.id ?? habit.name}`;
          const raw = await AsyncStorage.getItem(key);
          const log = raw ? JSON.parse(raw) : [];
          const count = log.filter((d) => {
            const date = new Date(d);
            return (
              date.getMonth() === now.getMonth() &&
              date.getFullYear() === now.getFullYear()
            );
          }).length;
          setMonthCount(count);
        } catch (_) {}
      })();
    }, [habit.id, habit.name, habit.lastCompletedDate])
  );

  // Use log count (monthCount) as source of truth — daysLeft can be stale on old habits
  const doneGoalDays = habit.goalDays ? monthCount : null;
  const progressPct = habit.goalDays
    ? Math.min((monthCount / habit.goalDays) * 100, 100)
    : Math.min((monthCount / daysInMonth) * 100, 100);

  return (
    <View style={[cd.base, { backgroundColor: theme.card, flexDirection: "row", alignItems: "center" }]}>
      {/* Left: tappable info area → opens details */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onEdit(habit, index)}
        style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
      >
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text, fontFamily: bold }]}>{getHabitDisplayName(habit, t)}</Text>
          {getGoalSummary(habit) ? (
            <Text style={{ fontSize: 11, color: "#9CA3AF", marginTop: 1 }}>
              {getGoalSummary(habit)}
            </Text>
          ) : null}
          <Text style={cd.streak}>
            {habit.streak
              ? t("home_day_streak", { n: habit.streak })
              : t("home_start_streak")}
          </Text>
          <ScheduleTag habit={habit} />
          {/* Progress bar */}
          <View style={{ height: 3, backgroundColor: "#EDE9FE", borderRadius: 2, marginTop: 6 }}>
            <View style={{ height: 3, width: `${progressPct}%`, backgroundColor: "#7C3AED", borderRadius: 2 }} />
          </View>
          <Text style={{ fontSize: 10, color: "#9CA3AF", marginTop: 2 }}>
            {habit.goalDays
              ? `${doneGoalDays}/${habit.goalDays} ${t("stats_days")}`
              : `${monthCount}/${daysInMonth} ${t("stats_days")}`}
          </Text>
        </View>
      </TouchableOpacity>
      {/* Right: check button — separate from info touchable to avoid nesting issues */}
      <View style={{ alignItems: "center", gap: 6, paddingLeft: 8 }}>
        <XpBadge amount={10} done={completed} />
        <CheckBtn
          done={completed}
          scale={scale}
          onPress={() => {
            if (completed) return;
            pulse();
            onComplete(index);
          }}
          onUndo={() => onUncomplete(index)}
        />
      </View>
    </View>
  );
}

// ─── Helpers ─────────────────────────────────────────────────
const isWater = (h) => h.name?.toLowerCase().includes("water");
const isSugar = (h) =>
  h.name?.toLowerCase().includes("sugar") ||
  h.name?.toLowerCase().includes("sweet");
const isSmoking = (h) => h.name?.toLowerCase().includes("smok");
const isStepsHabit = (h) => {
  const def = ALL_HABITS.find((a) => a.name === h.name);
  return !!def?.params?.find((p) => p.key === "steps");
};
const isFinance = (h) =>
  h.name?.toLowerCase().includes("financ") ||
  h.name?.toLowerCase().includes("budget") ||
  h.name?.toLowerCase().includes("money") ||
  h.name?.toLowerCase().includes("saving");

// ─── FinanceCard ─────────────────────────────────────────────
function FinanceCard({ habit, index, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [dailyAllowance, setDailyAllowance] = useState(null);
  const [savingsProgress, setSavingsProgress] = useState(null);
  const [currency, setCurrency] = useState("RON");

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const stored = await AsyncStorage.getItem(`finance_${habit.name}`);
          if (!stored) return;
          const data = JSON.parse(stored);
          if (data.currency) setCurrency(data.currency);
          const expenses = data.expenses || [];
          const savings = data.savings || 0;
          const monthlyBudget = parseFloat(habit?.params?.monthlyBudget || 0);
          const monthlySavings = parseFloat(habit?.params?.monthlySavings || 0);
          const savingsGoal = parseFloat(habit?.params?.savingsGoal || 0);

          const now = new Date();
          const daysInMonth = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0,
          ).getDate();
          const remainingDays = Math.max(daysInMonth - now.getDate() + 1, 1);
          const monthExpenses = expenses.filter((e) => {
            const d = new Date(e.date);
            return (
              d.getMonth() === now.getMonth() &&
              d.getFullYear() === now.getFullYear()
            );
          });
          const totalSpent = monthExpenses.reduce(
            (sum, e) => sum + e.amount,
            0,
          );
          const spendableBudget = monthlyBudget - monthlySavings;
          const budgetRemaining = spendableBudget - totalSpent;
          const stillToSave = Math.max(monthlySavings - savings, 0);
          const actuallySpendable = budgetRemaining - stillToSave;
          const allowance = actuallySpendable / remainingDays;
          setDailyAllowance(spendableBudget > 0 ? allowance : null);
          setSavingsProgress(
            savingsGoal > 0 ? Math.min(savings / savingsGoal, 1) : null,
          );
        } catch (e) {}
      })();
    }, [habit.name]),
  );

  const currSymbols = {
    RON: "RON",
    EUR: "€",
    USD: "$",
    GBP: "£",
    MDL: "MDL",
    UAH: "₴",
  };
  const sym = currSymbols[currency] || currency;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onEdit(habit, index)}
      style={[cd.base, { backgroundColor: theme.card }]}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          <Text style={cd.streak}>
            {habit.streak
              ? t("home_day_streak", { n: habit.streak })
              : t("home_start_streak")}
          </Text>
        </View>
      </View>
      {dailyAllowance !== null && (
        <LinearGradient
          colors={
            dailyAllowance >= 0
              ? ["#10B981", "#059669"]
              : ["#EF4444", "#DC2626"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={finCard.dailyBand}
        >
          <Text style={finCard.dailyLabel}>
            {dailyAllowance >= 0 ? t("home_spend_today") : t("home_over_budget")}
          </Text>
          <Text style={finCard.dailyAmount}>
            {dailyAllowance >= 0
              ? `${sym} ${dailyAllowance.toFixed(0)}`
              : `- ${sym} ${Math.abs(dailyAllowance).toFixed(0)}`}
          </Text>
        </LinearGradient>
      )}
      {savingsProgress !== null && (
        <View style={finCard.savingsRow}>
          <Text style={finCard.savingsLabel}>{t("home_savings_goal")}</Text>
          <Text style={finCard.savingsPct}>
            {Math.round(savingsProgress * 100)}%
          </Text>
          <View style={finCard.savingsBarBg}>
            <View
              style={[
                finCard.savingsBarFill,
                { width: `${savingsProgress * 100}%` },
              ]}
            />
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
}

const parseGoalText = (text = "") => {
  const m = text.match(/^(\d+)\s*(.*)/);
  return m
    ? { count: parseInt(m[1]), unit: m[2].trim() }
    : { count: null, unit: "" };
};

const DAILY_PARAMS = [
  { key: "mealsPerDay",  unit: "meals",  isLimit: false },
  { key: "timesPerDay",  unit: "times",  isLimit: false },
  { key: "maxCups",      unit: "cups",   isLimit: true  },
  { key: "maxDrinks",    unit: "drinks", isLimit: true  },
  { key: "maxMinutes",   unit: "min",    isLimit: true  },
];

const getTrackerType = (h) =>
  ALL_HABITS.find((a) => a.name === h.name)?.trackerType || null;

// Returns "10.000 steps", "5 km", "30 min", etc. for display in cards
const getGoalSummary = (h) => {
  const def = ALL_HABITS.find((a) => a.name === h.name);
  if (!def) return h.params?.goal || null;
  const SKIP = new Set(["days", "duration", "goal", "targetDate"]);
  const firstParam = def.params?.find((p) => !SKIP.has(p.key));
  if (!firstParam) {
    // fallback to duration
    const durParam = def.params?.find((p) => p.key === "duration");
    if (durParam && h.params?.duration) {
      const n = Number(h.params.duration).toLocaleString("ro-RO");
      return `${n} ${durParam.unit || "min"}`;
    }
    return h.params?.goal || null;
  }
  const val = h.params?.[firstParam.key];
  if (!val) return null;
  const n = Number(val).toLocaleString("ro-RO");
  return `${n} ${firstParam.unit || ""}`.trim();
};

const isFasting = (h) => getTrackerType(h) === "fasting";
const isLanguage = (h) => getTrackerType(h) === "language";
const isSleep = (h) => getTrackerType(h) === "sleep";

const getCountGoalInfo = (h) => {
  if (h.params?.countGoal && !isNaN(+h.params.countGoal))
    return { count: +h.params.countGoal, unit: "", isLimit: false };
  const parsed = parseGoalText(h.params?.goal || "");
  if (parsed.count !== null) return { ...parsed, isLimit: false };
  for (const p of DAILY_PARAMS) {
    const val = h.params?.[p.key];
    if (val && !isNaN(+val) && +val > 0)
      return { count: +val, unit: p.unit, isLimit: p.isLimit || false };
  }
  return { count: null, unit: "", isLimit: false };
};

const getCountGoal = (h) => getCountGoalInfo(h).count;
const isCountable = (h) =>
  !isWater(h) &&
  !isSugar(h) &&
  !isSmoking(h) &&
  !isFinance(h) &&
  !isFasting(h) &&
  !isLanguage(h) &&
  !isSleep(h) &&
  getCountGoal(h) !== null;

// ─── CountCard ───────────────────────────────────────────────
function CountCard({ habit, index, onComplete, onUncomplete, onAddCount, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const completed = habit.lastCompletedDate === TODAY;
  const { count: goal, unit, isLimit } = getCountGoalInfo(habit);
  const count = habit.countDate === TODAY ? habit.countToday || 0 : 0;
  const atLimit   = isLimit && count === goal;
  const exceeded  = isLimit && count > goal;
  const goalReached = !isLimit && count >= goal;
  const excess = exceeded ? count - goal : 0;
  const { scale, pulse } = usePulse();

  const singularKeyMap = { meals: "unit_meal", times: "unit_time", cups: "unit_cup", drinks: "unit_time", min: "unit_time" };
  const pluralKeyMap   = { meals: "unit_meals", times: "unit_times", cups: "unit_cups", drinks: "unit_times", min: "unit_times" };
  const addLabel  = t(singularKeyMap[unit] || "unit_time");
  const unitLabel = t(pluralKeyMap[unit] || "unit_times");

  return (
    <View style={[cd.base, { backgroundColor: theme.card }]}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onEdit(habit, index)}
        style={cd.headerRow}
      >
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          <Text style={cd.streak}>
            {habit.streak ? t("home_day_streak", { n: habit.streak }) : t("home_start_streak")}
          </Text>
          {habit.goalDays ? (
            <Text style={{ fontSize: 10, color: "#9CA3AF", marginTop: 1 }}>
              {Math.max(habit.goalDays - (habit.daysLeft ?? habit.goalDays), 0)}/{habit.goalDays} {t("stats_days")}
            </Text>
          ) : null}
          <ScheduleTag habit={habit} />
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </TouchableOpacity>

      <View style={[cnt.section, exceeded && cnt.sectionExceeded, (atLimit || (isLimit && count > 0 && !exceeded)) && cnt.sectionWithin]}>
        <View style={cnt.metaRow}>
          <Text style={[cnt.unitLabel, exceeded && { color: "#DC2626" }, (atLimit || (isLimit && count > 0 && !exceeded)) && { color: "#059669" }]}>{unitLabel}</Text>
          <Text style={[cnt.countLabel, exceeded && { color: "#DC2626" }, (atLimit || (isLimit && count > 0 && !exceeded)) && { color: "#10B981" }]}>
            {count} / {goal}
            {exceeded ? `  (+${excess})` : ""}
          </Text>
        </View>
        <View style={cnt.dotsRow}>
          {count === 0 ? (
            <Text style={cnt.emptyHint}>{t("home_no_entries_yet")}</Text>
          ) : (
            Array.from({ length: Math.min(count, 20) }, (_, i) => (
              <View
                key={i}
                style={[
                  cnt.dotFilled,
                  isLimit && i < goal && cnt.dotWithin,
                  isLimit && i >= goal && cnt.dotExceeded,
                ]}
              />
            ))
          )}
          {count > 20 && <Text style={cnt.overflow}>+{count - 20}</Text>}
        </View>
      </View>

      <View style={cnt.actionRow}>
        {completed ? (
          <View style={[cnt.addBtn, cnt.addBtnDone, { flex: 1 }]}>
            <Text style={cnt.addTxtDone}>{t("done_today")}</Text>
          </View>
        ) : (
          <Animated.View style={[{ flex: 1 }, { transform: [{ scale }] }]}>
            <TouchableOpacity
              style={[cnt.addBtn, goalReached && cnt.addBtnDone, exceeded && cnt.addBtnExceeded]}
              onPress={() => { pulse(); onAddCount(index); }}
              activeOpacity={0.85}
            >
              <Text style={[cnt.addTxt, goalReached && cnt.addTxtDone, exceeded && cnt.addTxtExceeded]}>
                {goalReached ? t("home_add_more") : t("home_add_one", { unit: addLabel })}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        )}
        <CheckBtn
          done={completed}
          onPress={() => { if (!completed) onComplete(index); }}
          onUndo={() => onUncomplete(index)}
        />
      </View>
    </View>
  );
}

const cnt = StyleSheet.create({
  section: {
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  unitLabel: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  countLabel: { fontSize: 13, fontWeight: "700", color: "#7C3AED" },
  dotsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
  },
  dotFilled: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#7C3AED",
    borderWidth: 1.5,
    borderColor: "#6D28D9",
  },
  cigBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
  },
  cigBoxWithin: { backgroundColor: "#D1FAE5" },
  cigBoxExceeded: { backgroundColor: "#FEE2E2" },
  cigEmoji: { fontSize: 16 },
  emptyHint: { fontSize: 12, color: "#C4B5FD", fontStyle: "italic" },
  overflow: {
    fontSize: 12,
    color: "#7C3AED",
    fontWeight: "700",
    marginLeft: 2,
  },
  actionRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  addBtn: {
    flex: 1,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    padding: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  addBtnDone: { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" },
  addTxt: { fontSize: 14, fontWeight: "700", color: "#7C3AED" },
  addTxtDone: { color: "#15803D", fontWeight: "700" },
  sectionWithin:   { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" },
  sectionExceeded: { backgroundColor: "#F5F3FF", borderColor: "#DDD6FE" },
  dotWithin:   { backgroundColor: "#10B981", borderColor: "#059669" },
  dotExceeded: { backgroundColor: "#DC2626", borderColor: "#B91C1C" },
  addBtnExceeded: { backgroundColor: "#F5F3FF", borderColor: "#DDD6FE" },
  addTxtExceeded: { color: "#DC2626" },
});

// ─── FastingCard ──────────────────────────────────────────────
function FastingCard({ habit, index, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const completed = habit.lastCompletedDate === TODAY;
  const [fastingStart, setFastingStart] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const FASTING_KEY = `fasting_${habit.name}`;
  const targetHours = parseFloat(habit.params?.fastingHours || 16);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const stored = await AsyncStorage.getItem(FASTING_KEY);
        if (stored) {
          const data = JSON.parse(stored);
          if (data.date === TODAY && data.start) {
            setFastingStart(data.start);
            setElapsed(Date.now() - data.start);
          } else {
            setFastingStart(null);
            setElapsed(0);
          }
        }
      })();
    }, []),
  );

  useEffect(() => {
    if (!fastingStart) return;
    const iv = setInterval(() => setElapsed(Date.now() - fastingStart), 1000);
    return () => clearInterval(iv);
  }, [fastingStart]);

  const toggleFasting = async () => {
    if (fastingStart) {
      await AsyncStorage.removeItem(FASTING_KEY);
      setFastingStart(null);
      setElapsed(0);
    } else {
      const start = Date.now();
      setFastingStart(start);
      setElapsed(0);
      await AsyncStorage.setItem(
        FASTING_KEY,
        JSON.stringify({ start, date: TODAY }),
      );
    }
  };

  const fmt = (ms) => {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  };

  const progress = Math.min(elapsed / (targetHours * 3600000), 1);
  const isActive = !!fastingStart;

  return (
    <TouchableOpacity
      activeOpacity={0.95}
      onPress={() => onEdit(habit, index)}
      style={[cd.base, { backgroundColor: theme.card }]}
    >
      <View style={cd.headerRow}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          <Text style={cd.streak}>
            {habit.streak
              ? t("home_day_streak", { n: habit.streak })
              : t("home_start_streak")}
          </Text>
          <ScheduleTag habit={habit} />
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>

      <View style={fast.section}>
        {isActive ? (
          <>
            <Text style={fast.elapsed}>{fmt(elapsed)}</Text>
            <Text style={fast.goal}>{t("home_fasting_goal", { n: targetHours })}</Text>
            <View style={fast.barBg}>
              <View style={[fast.barFill, { width: `${progress * 100}%` }]} />
            </View>
          </>
        ) : (
          <Text style={fast.idle}>{t("home_not_fasting")}</Text>
        )}
      </View>

      <TouchableOpacity
        style={[fast.btn, isActive && fast.btnStop]}
        onPress={(e) => {
          e.stopPropagation?.();
          toggleFasting();
        }}
      >
        <Text style={fast.btnTxt}>
          {isActive ? t("home_stop_fasting") : t("home_start_fasting")}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const fast = StyleSheet.create({
  section: {
    backgroundColor: "#FFF7ED",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    alignItems: "center",
  },
  elapsed: { fontSize: 28, fontWeight: "800", color: "#EA580C" },
  goal: { fontSize: 12, color: "#9CA3AF", marginTop: 2, marginBottom: 10 },
  barBg: {
    width: "100%",
    height: 6,
    backgroundColor: "#FED7AA",
    borderRadius: 99,
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: "#F97316", borderRadius: 99 },
  idle: { fontSize: 13, color: "#9CA3AF", fontStyle: "italic" },
  btn: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1.5,
    borderColor: "#FED7AA",
    padding: 13,
    borderRadius: 14,
    alignItems: "center",
  },
  btnStop: { backgroundColor: "#FEF2F2", borderColor: "#FECACA" },
  btnTxt: { fontSize: 14, fontWeight: "700", color: "#EA580C" },
});

// ─── LanguageHabitCard ────────────────────────────────────────
function LanguageHabitCard({ habit, index, onComplete, onUncomplete, onEdit }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const completed = habit.lastCompletedDate === TODAY;
  const { scale, pulse } = usePulse(0.88);
  const lang = habit.params?.languageName;
  const minutes = habit.params?.minutes;

  return (
    <View style={[cd.base, { backgroundColor: theme.card, flexDirection: "row", alignItems: "center" }]}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onEdit(habit, index)}
        style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
      >
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{getHabitDisplayName(habit, t)}</Text>
          {lang ? (
            <Text style={{ fontSize: 13, color: "#7C3AED", fontWeight: "600", marginTop: 1 }}>
              🗣 {lang}{minutes ? `  ·  ${minutes} min/day` : ""}
            </Text>
          ) : minutes ? (
            <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 1 }}>{minutes} min/day</Text>
          ) : null}
          <Text style={cd.streak}>
            {habit.streak ? t("home_day_streak", { n: habit.streak }) : t("home_start_streak")}
          </Text>
          {habit.goalDays ? (
            <Text style={{ fontSize: 10, color: "#9CA3AF", marginTop: 1 }}>
              {Math.max(habit.goalDays - (habit.daysLeft ?? habit.goalDays), 0)}/{habit.goalDays} {t("stats_days")}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
      <View style={{ alignItems: "center", gap: 6, paddingLeft: 8 }}>
        <XpBadge amount={10} done={completed} />
        <CheckBtn
          done={completed}
          scale={scale}
          onPress={() => { if (!completed) { pulse(); onComplete(index); } }}
          onUndo={() => onUncomplete(index)}
        />
      </View>
    </View>
  );
}

// ─── StreakMilestoneToast ─────────────────────────────────────
function StreakMilestoneToast({ visible, streak, emoji }) {
  const { t } = useLanguage();
  const scale = useRef(new Animated.Value(0.7)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 120, friction: 7 }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.7, duration: 200, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  if (!visible) return null;
  return (
    <Animated.View style={[st.wrap, { transform: [{ scale }], opacity }]} pointerEvents="none">
      <Text style={st.emoji}>{emoji}</Text>
      <View>
        <Text style={st.label}>{t("home_streak_milestone")}</Text>
        <Text style={st.value}>🔥 {streak} {t("home_streak_days")}</Text>
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: "38%",
    alignSelf: "center",
    backgroundColor: "#1F2937",
    borderRadius: 24,
    paddingVertical: 18,
    paddingHorizontal: 28,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 16,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.3)",
    zIndex: 999,
  },
  emoji: { fontSize: 40 },
  label: { fontSize: 11, color: "#A78BFA", fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  value: { fontSize: 22, color: "white", fontWeight: "800", marginTop: 2 },
});

// ─── UndoSnackbar ─────────────────────────────────────────────
function UndoSnackbar({ visible, habitName, onUndo }) {
  const { t } = useLanguage();
  const translateY = useRef(new Animated.Value(-160)).current;
  const [msgKey, setMsgKey] = useState(ENCOURAGE_KEYS[0]);

  useEffect(() => {
    if (visible)
      setMsgKey(ENCOURAGE_KEYS[Math.floor(Math.random() * ENCOURAGE_KEYS.length)]);
    Animated.spring(translateY, {
      toValue: visible ? 0 : -160,
      useNativeDriver: true,
      tension: 70,
      friction: 11,
    }).start();
  }, [visible]);

  return (
    <Animated.View
      style={[sn.bar, { transform: [{ translateY }] }]}
      pointerEvents={visible ? "auto" : "none"}
    >
      <View style={sn.content}>
        <View style={sn.topRow}>
          <Ionicons name="checkmark-circle" size={22} color="#4ADE80" />
          <Text style={sn.habitName} numberOfLines={1}>
            {habitName ?? ""} ✓
          </Text>
          <TouchableOpacity
            onPress={onUndo}
            style={sn.undoBtn}
            activeOpacity={0.7}
          >
            <Text style={sn.undoTxt}>{t("home_undo")}</Text>
          </TouchableOpacity>
        </View>
        <Text style={sn.encourage}>{t(msgKey)}</Text>
      </View>
    </Animated.View>
  );
}

const sn = StyleSheet.create({
  bar: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 16,
    zIndex: 999,
    backgroundColor: "#2D1B4E",
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 18,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.4,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 20,
    borderWidth: 1,
    borderColor: "rgba(168,85,247,0.3)",
  },
  content: { width: "100%" },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
  },
  habitName: { flex: 1, color: "white", fontSize: 14, fontWeight: "700" },
  encourage: {
    color: "#C4B5FD",
    fontSize: 13,
    fontWeight: "500",
    paddingLeft: 32,
  },
  undoBtn: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  undoTxt: { color: "white", fontSize: 13, fontWeight: "700" },
});

// ─── Main Screen ─────────────────────────────────────────────
export default function Home() {
  const {
    habits: allHabits,
    loading,
    completeHabit,
    uncompleteHabit,
    addCigarette,
    addWaterCup,
    addHabitCount,
    removeHabit,
    importHabits,
    updateHabit,
    archiveHabit,
    continueHabitForDays,
    resetHabitChallenge,
  } = useHabits();

  // Active habits shown in the list — finished/expired/archived handled separately
  const habits = allHabits.filter(h => !h.status || h.status === undefined);

  // Habits awaiting user decision (finished challenge or expired period)
  const pendingReviewHabits = allHabits.filter(
    h => h.status === "finished" || h.status === "expired"
  );
  const [reviewIndex, setReviewIndex] = useState(0);
  const [challengeModal, setChallengeModal] = useState(false);
  const [challengeStep, setChallengeStep] = useState("decision"); // "decision" | "days"
  const [challengeDaysInput, setChallengeDaysInput] = useState("");

  // Show modal when there are pending habits to review
  useEffect(() => {
    if (pendingReviewHabits.length > 0) {
      setReviewIndex(0);
      setChallengeModal(true);
    }
  }, [pendingReviewHabits.length]);
  const { t } = useLanguage();
  const { bold, semi } = useFontFamily();
  const { user } = useAuth();
  const { isDark, theme } = useTheme();
  const { isPremium } = usePremium();
  const {
    xp,
    level,
    rank,
    progress: xpProgress,
    xpToNext,
    addXP,
    removeXP,
  } = useGamification();
  const { mood, setMood } = useMood();
  const [tipText, setTipText] = useState(null);
  const [undoState, setUndoState] = useState(null);
  const [moodCount, setMoodCount] = useState(0);
  const [todayMoodEmojis, setTodayMoodEmojis] = useState([]);
  const [achieveToast, setAchieveToast] = useState(null);
  const [streakToast, setStreakToast] = useState(null);

  // ── Celebration modal (all habits done) ──
  const [celebrateModal, setCelebrateModal] = useState(false);
  const [celebrateDays, setCelebrateDays] = useState(0);
  const fireScale = useRef(new Animated.Value(0)).current;
  const fireBounceY = useRef(new Animated.Value(0)).current;
  const fireBounceScale = useRef(new Animated.Value(1)).current;
  const fireShadowScale = useRef(new Animated.Value(1)).current;
  const fireBounceLoop = useRef(null);
  const confettiRefL = useRef(null);
  const confettiRefR = useRef(null);

  const shootConfetti = () => {
    try { confettiRefL.current?.start(); } catch (_) {}
    try { confettiRefR.current?.start(); } catch (_) {}
  };

  const firePop = () => {
    fireScale.setValue(0);
    Animated.spring(fireScale, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }).start();
    // start looping bounce
    if (fireBounceLoop.current) fireBounceLoop.current.stop();
    fireBounceY.setValue(0);
    fireBounceScale.setValue(1);
    fireShadowScale.setValue(1);
    fireBounceLoop.current = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(fireBounceY, { toValue: -22, duration: 900, useNativeDriver: true }),
          Animated.timing(fireBounceScale, { toValue: 1.08, duration: 900, useNativeDriver: true }),
          Animated.timing(fireShadowScale, { toValue: 0.7, duration: 900, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(fireBounceY, { toValue: 0, duration: 900, useNativeDriver: true }),
          Animated.timing(fireBounceScale, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(fireShadowScale, { toValue: 1, duration: 900, useNativeDriver: true }),
        ]),
      ]),
    );
    fireBounceLoop.current.start();
  };

  // ── XP float animation ──
  const xpFloatY = useRef(new Animated.Value(0)).current;
  const xpFloatOpacity = useRef(new Animated.Value(0)).current;
  const [xpFloatVisible, setXpFloatVisible] = useState(false);
  const [xpFloatAmt, setXpFloatAmt] = useState(10);
  const triggerXpFloat = (amt = 10) => {
    setXpFloatAmt(amt);
    setXpFloatVisible(true);
    xpFloatY.setValue(0);
    xpFloatOpacity.setValue(1);
    Animated.parallel([
      Animated.timing(xpFloatY, { toValue: -70, duration: 900, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(400),
        Animated.timing(xpFloatOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
    ]).start(() => setXpFloatVisible(false));
  };

  // stop bounce loop when modal closes
  useEffect(() => {
    if (!celebrateModal && fireBounceLoop.current) {
      fireBounceLoop.current.stop();
      fireBounceLoop.current = null;
    }
  }, [celebrateModal]);

  // ── Streak Freeze ──
  const [freezeModal, setFreezeModal] = useState(false);
  const [freezeHabit, setFreezeHabit] = useState(null);
  const [freezeCount, setFreezeCount] = useState(0);
  const triggerAchievementCheck = async (latestXp, overrideHabits) => {
    const { newlyEarned } = await checkAndSaveAchievements({
      habits: overrideHabits ?? habits,
      xp: latestXp ?? xp,
      userStreak,
    });
    if (newlyEarned.length > 0) {
      setAchieveToast(newlyEarned[0]);
      setTimeout(() => setAchieveToast(null), 3500);
    }
  };

  const loadMoodProgress = () => {
    getTodayMoods().then((moods) => {
      setMoodCount(moods.length);
      setTodayMoodEmojis(moods.map(m => m.emoji));
      if (moods.length === 0) setMood(null);
    });
  };

  // Reload mood count every time screen comes into focus
  useFocusEffect(useCallback(loadMoodProgress, []));

  // ── Streak Freeze check on focus ──
  useFocusEffect(useCallback(() => {
    const checkFreeze = async () => {
      try {
        const today = new Date().toDateString();
        const shown = await AsyncStorage.getItem("freezeModalShownDate");
        if (shown === today) return; // already shown today

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toDateString();

        const stored = await AsyncStorage.getItem("streakFreezes");
        const count = stored ? parseInt(stored) : 0;
        setFreezeCount(count);

        // Award 1 freeze per week (max 2 stored)
        const weekKey = `lastFreezeAwardWeek`;
        const lastWeek = await AsyncStorage.getItem(weekKey);
        const nowWeek = `${new Date().getFullYear()}-W${getISOWeek(new Date())}`;
        if (lastWeek !== nowWeek && count < 2) {
          const newCount = count + 1;
          await AsyncStorage.setItem("streakFreezes", String(newCount));
          await AsyncStorage.setItem(weekKey, nowWeek);
          setFreezeCount(newCount);
        }

        // Find a habit with streak ≥ 7 that was last completed the day before yesterday
        const dayBefore = new Date();
        dayBefore.setDate(dayBefore.getDate() - 2);
        const dayBeforeStr = dayBefore.toDateString();

        const candidate = habits.find(
          (h) => (h.streak ?? 0) >= 7 && h.lastCompletedDate === dayBeforeStr,
        );
        if (candidate) {
          await AsyncStorage.setItem("freezeModalShownDate", today);
          setFreezeHabit(candidate);
          setFreezeModal(true);
        }
      } catch (e) {}
    };
    checkFreeze();
  }, [habits]));

  // Rating prompt — shown once after 7 days
  useEffect(() => { maybeShowRatingPrompt(); }, []);

  // Restore tip on mount if mood already set from storage
  useEffect(() => {
    if (mood !== null && tipText === null) {
      const keys = MOOD_TIP_KEYS[mood];
      setTipText(t(keys[Math.floor(Math.random() * keys.length)]));
    }
  }, [mood]);

  const completedToday = habits.filter(
    (h) => h.lastCompletedDate === TODAY,
  ).length;
  const {
    thisWeekDone,
    target: weekTarget,
    doneDates: challengeDates,
    markStreakToday,
    markChallengeToday,
    userStreak,
    selectedChallenge,
    selectedChallenges,
    allDoneToday,
    reload: reloadWeeklyChallenge,
  } = useWeeklyChallenge();

  // Refresh weekly challenge data each time this screen gains focus
  useFocusEffect(useCallback(() => { reloadWeeklyChallenge(); }, [reloadWeeklyChallenge]));
  const [showLevels, setShowLevels] = useState(false);
  const [showReorder, setShowReorder] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");

  const handleSaveOrder = async (newOrder) => {
    setShowReorder(false);
    await importHabits(newOrder);
  };

  const rawName = user?.displayName || (user?.guest ? t("continue_guest") : (user?.email?.split("@")[0] ?? "Friend"));
  const userName = rawName.charAt(0).toUpperCase() + rawName.slice(1);

  const handleSelectMood = async (v) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); // ← NEW

    setMood(v);

    await saveMood(MOODS[v - 1], v, user?.uid, isPremium);
    loadMoodProgress(); // ← NEW — refresh check-in count

    const keys = MOOD_TIP_KEYS[v];
    setTipText(t(keys[Math.floor(Math.random() * keys.length)]));
  };

  const showUndo = (id, name, xpEarned = 10) => {
    setUndoState((prev) => {
      if (prev?.timeout) clearTimeout(prev.timeout);
      const timeout = setTimeout(() => setUndoState(null), 10000);
      return { id, name, xpEarned, timeout };
    });
  };

  const handleUndo = async () => {
    if (!undoState) return;
    clearTimeout(undoState.timeout);
    await uncompleteHabit(undoState.id);
    await removeXP(undoState.xpEarned ?? 10);
    setUndoState(null);
  };


  const checkStreakMilestone = (newStreak) => {
    const MILESTONES = [7, 14, 30, 50, 100];
    if (MILESTONES.includes(newStreak)) {
      const emoji = newStreak >= 100 ? "🏆" : newStreak >= 50 ? "💎" : newStreak >= 30 ? "🔥" : "⭐";
      setStreakToast({ streak: newStreak, emoji });
      setTimeout(() => setStreakToast(null), 4000);
    }
  };

  const doComplete = async (index) => {
    const h = habits[index];
    if (!h || h.lastCompletedDate === TODAY) return;
    const id = h?.id ?? index;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await completeHabit(id);
    let newXp = await addXP(10);
    let xpEarned = 10;
    const prevStreak = userStreak;
    markStreakToday();
    const isAllDone = completedToday + 1 === habits.length && habits.length > 0;
    if (isAllDone) {
      newXp = await addXP(50);
      xpEarned = 60;
      markChallengeToday();
      const newStreak = prevStreak + 1;
      setCelebrateDays(newStreak);
      if (newStreak >= 5) {
        firePop();
        setCelebrateModal(true);
      } else {
        shootConfetti();
      }
    } else {
      triggerXpFloat(10);
      checkStreakMilestone(prevStreak + 1);
    }
    showUndo(id, getHabitDisplayName(h, t), xpEarned);
    // Pass habits with this habit patched to "completed today" so perfect_day check works
    const patchedHabits = habits.map((habit, i) =>
      (habit.id ?? i) === id ? { ...habit, lastCompletedDate: TODAY } : habit,
    );
    triggerAchievementCheck(newXp, patchedHabits);
  };

  const handleComplete = (index) => {
    const h = habits[index];
    if (!h || h.lastCompletedDate === TODAY) return;
    // Steps habits: confirm if goal not auto-confirmed yet
    if (isStepsHabit(h)) {
      Alert.alert(
        t("steps_confirm_title"),
        t("steps_confirm_msg"),
        [
          { text: t("steps_confirm_no"), style: "cancel" },
          { text: t("steps_confirm_yes"), onPress: () => doComplete(index) },
        ],
      );
      return;
    }
    doComplete(index);
  };

  const handleUncomplete = async (index) => {
    const h = habits[index];
    if (!h || h.lastCompletedDate !== TODAY) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await uncompleteHabit(h?.id ?? index);
    await removeXP(10);
  };

  const handleAddCount = async (index) => {
    const h = habits[index];
    if (!h) return;
    const id = h?.id ?? index;
    const wasComplete = h.lastCompletedDate === TODAY;
    const prevCount = h.countDate === TODAY ? h.countToday || 0 : 0;
    const goal = getCountGoal(h) ?? 1;
    await addHabitCount(id);
    if (!wasComplete && prevCount + 1 >= goal) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      let newXp = await addXP(10);
      let xpEarned = 10;
      markStreakToday();
      const patchedHabits = habits.map((habit, i) =>
        (habit.id ?? i) === id ? { ...habit, lastCompletedDate: TODAY } : habit,
      );
      const isAllDone = completedToday + 1 === habits.length && habits.length > 0;
      if (isAllDone) {
        newXp = await addXP(50);
        xpEarned = 60;
        markChallengeToday();
        const newStreak = userStreak + 1;
        setCelebrateDays(newStreak);
        if (newStreak >= 5) {
          firePop();
          setCelebrateModal(true);
        } else {
          shootConfetti();
        }
      } else {
        triggerXpFloat(10);
      }
      showUndo(id, getHabitDisplayName(h, t), xpEarned);
      triggerAchievementCheck(newXp, patchedHabits);
    }
  };

  const handleAddWater = async (index, amount) => {
    const h = habits[index];
    if (!h) return;
    const today = new Date().toDateString();
    const currentMl = h.waterDate === today ? h.waterTodayMl || 0 : 0;
    const newMl = currentMl + amount;
    const goal = parseInt(h.params?.dailyGoal || 2000);
    const willComplete = newMl >= goal && h.lastCompletedDate !== today;
    await addWaterCup(h?.id ?? index, amount);
    if (willComplete) {
      const wid = h?.id ?? index;
      let newXp = await addXP(10);
      let xpEarned = 10;
      markStreakToday();
      const patchedHabits = habits.map((habit, i) =>
        (habit.id ?? i) === wid ? { ...habit, lastCompletedDate: TODAY } : habit,
      );
      const isAllDone = completedToday + 1 === habits.length && habits.length > 0;
      if (isAllDone) {
        newXp = await addXP(50);
        xpEarned = 60;
        markChallengeToday();
        const newStreak = userStreak + 1;
        setCelebrateDays(newStreak);
        if (newStreak >= 5) {
          firePop();
          setCelebrateModal(true);
        } else {
          shootConfetti();
        }
      } else {
        triggerXpFloat(10);
      }
      showUndo(wid, getHabitDisplayName(h, t), xpEarned);
      triggerAchievementCheck(newXp, patchedHabits);
    }
  };

  const handleAddCigarette = async (index) => {
    const h = habits[index];
    if (h) await addCigarette(h?.id ?? index);
  };
  const handleEdit = (habit, index) =>
    router.push({
      pathname: "/habitDetails",
      params: { habitName: habit.name, habitIndex: String(index) },
    });
  const handleDelete = async (id) => removeHabit(id);

  const handleUseFreeze = async () => {
    if (!freezeHabit || freezeCount <= 0) return;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();
    await updateHabit(freezeHabit.id ?? freezeHabit.name, { lastCompletedDate: yesterdayStr });
    const newCount = freezeCount - 1;
    await AsyncStorage.setItem("streakFreezes", String(newCount));
    setFreezeCount(newCount);
    setFreezeModal(false);
    setFreezeHabit(null);
  };

  const getInnerCard = (habit, index) => {
    if (isFinance(habit))
      return <FinanceCard habit={habit} index={index} onEdit={handleEdit} />;
    if (isWater(habit))
      return (
        <WaterCard
          habit={habit}
          index={index}
          onAddWater={handleAddWater}
          onComplete={handleComplete}
          onUncomplete={handleUncomplete}
          onEdit={handleEdit}
        />
      );
    if (isSmoking(habit))
      return (
        <SmokingCard
          habit={habit}
          index={index}
          onComplete={handleComplete}
          onUncomplete={handleUncomplete}
          onAddCigarette={handleAddCigarette}
          onEdit={handleEdit}
        />
      );
    if (isFasting(habit))
      return <FastingCard habit={habit} index={index} onEdit={handleEdit} />;
    if (isLanguage(habit))
      return (
        <LanguageHabitCard
          habit={habit}
          index={index}
          onComplete={handleComplete}
          onUncomplete={handleUncomplete}
          onEdit={handleEdit}
        />
      );
    if (isCountable(habit))
      return (
        <CountCard
          habit={habit}
          index={index}
          onComplete={handleComplete}
          onUncomplete={handleUncomplete}
          onAddCount={handleAddCount}
          onEdit={handleEdit}
        />
      );
    return (
      <HabitCard
        habit={habit}
        index={index}
        onComplete={handleComplete}
        onUncomplete={handleUncomplete}
        onEdit={handleEdit}
      />
    );
  };

  // ── Category filter ──────────────────────────────────────────
  const habitCategories = ["All", ...Array.from(new Set(
    habits.map(h => {
      const def = ALL_HABITS.find(a => a.name === h.name);
      return def?.category ?? h.category ?? null;
    }).filter(Boolean)
  ))];
  const filteredHabits = activeCategory === "All"
    ? habits
    : habits.filter((h, _) => {
        const def = ALL_HABITS.find(a => a.name === h.name);
        return (def?.category ?? h.category) === activeCategory;
      });

  const renderCard = (habit, index) => (
    <SwipeableCard
      key={habit.name + index}
      habitId={habit.id ?? index}
      habitName={getHabitDisplayName(habit, t)}
      onDelete={handleDelete}
    >
      {getInnerCard(habit, index)}
    </SwipeableCard>
  );

  if (loading) {
    return (
      <LinearGradient
        colors={isDark ? [theme.bg, theme.bg2, theme.bg3] : ["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
        style={styles.loadingContainer}
      >
        <ActivityIndicator size="large" color="#7C3AED" />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={isDark ? [theme.bg, theme.bg2, theme.bg3] : ["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <LevelsModal
        visible={showLevels}
        onClose={() => setShowLevels(false)}
        currentLevel={level}
      />
      <ReorderModal
        habits={habits}
        visible={showReorder}
        onClose={() => setShowReorder(false)}
        onSave={handleSaveOrder}
      />

      {/* ── Streak Freeze Modal ── */}
      <Modal visible={freezeModal} transparent animationType="fade" onRequestClose={() => setFreezeModal(false)}>
        <View style={styles.overlayBg}>
          <View style={[styles.celebrateCard, { backgroundColor: isDark ? "#1E1B33" : "#FFFFFF" }]}>
            <Text style={styles.freezeIcon}>🛡️</Text>
            <Text style={[styles.celebrateTitle, { color: theme.text, fontFamily: bold }]}>
              {t("freeze_title")}
            </Text>
            <Text style={[styles.celebrateSubtitle, { color: theme.textMuted }]}>
              {t("freeze_desc", { name: getHabitDisplayName(freezeHabit || {}, t), n: freezeHabit?.streak ?? 0 })}
            </Text>
            <Text style={[styles.freezeCountTxt, { color: theme.textMuted }]}>
              🛡️ × {freezeCount} {t("freeze_available")}
            </Text>
            {freezeCount > 0 ? (
              <TouchableOpacity style={styles.celebrateBtn} onPress={handleUseFreeze} activeOpacity={0.8}>
                <Text style={[styles.celebrateBtnTxt, { fontFamily: bold }]}>{t("freeze_use")}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={[styles.freezeCountTxt, { color: "#F87171", marginTop: 8 }]}>{t("freeze_empty")}</Text>
            )}
            <TouchableOpacity onPress={() => setFreezeModal(false)} style={{ marginTop: 12 }}>
              <Text style={{ color: theme.textMuted, fontSize: 14 }}>{t("freeze_skip")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Challenge Finished / Expired Modal ── */}
      {(() => {
        const h = pendingReviewHabits[reviewIndex];
        if (!h) return null;
        const isSuccess = h.status === "finished";
        const goalDays = h.goalDays ?? 0;
        const completedDays = goalDays - (h.daysLeft ?? 0);
        const advanceOrClose = () => {
          setChallengeStep("decision");
          setChallengeDaysInput("");
          if (reviewIndex + 1 < pendingReviewHabits.length) {
            setReviewIndex(i => i + 1);
          } else {
            setChallengeModal(false);
          }
        };
        return (
          <Modal visible={challengeModal} transparent animationType="slide" onRequestClose={() => setChallengeModal(false)}>
            <KeyboardAvoidingView
              style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }}
              behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
              <View style={{
                backgroundColor: "#fff",
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                paddingHorizontal: 28,
                paddingTop: 12,
                paddingBottom: 40,
                alignItems: "center",
              }}>
                {/* Drag handle */}
                <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", marginBottom: 20 }} />

                <Text style={{ fontSize: 44, marginBottom: 8 }}>
                  {isSuccess ? "🏆" : "⏰"}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: "600", color: isSuccess ? "#7C3AED" : "#D97706", letterSpacing: 1, textTransform: "uppercase", marginBottom: 12 }}>
                  {t("chall_finished_title")}
                </Text>
                <Text style={{ fontSize: 32, marginBottom: 4 }}>{h.emoji}</Text>
                <Text style={{ fontSize: 22, fontWeight: "800", color: "#1F2937", textAlign: "center", marginBottom: 8 }}>
                  {getHabitDisplayName(h, t)}
                </Text>
                <Text style={{ fontSize: 14, color: "#6B7280", textAlign: "center", marginBottom: 28, lineHeight: 20 }}>
                  {isSuccess
                    ? t("chall_finished_success", { n: goalDays })
                    : t("chall_finished_expired", { n: goalDays })}
                </Text>

                {/* Buton principal */}
                {isSuccess ? (
                  challengeStep === "days" ? (
                    <View style={{ width: "100%", marginBottom: 8 }}>
                      <Text style={{ color: "#6B7280", fontSize: 14, marginBottom: 10, textAlign: "center" }}>
                        {t("chall_continue_how_many")}
                      </Text>
                      <TextInput
                        style={{
                          borderWidth: 1.5,
                          borderColor: "#7C3AED",
                          borderRadius: 14,
                          paddingHorizontal: 16,
                          paddingVertical: 12,
                          fontSize: 26,
                          fontWeight: "700",
                          textAlign: "center",
                          color: "#1F2937",
                          backgroundColor: "#F5F3FF",
                          marginBottom: 12,
                          width: "100%",
                        }}
                        keyboardType="number-pad"
                        maxLength={3}
                        placeholder="30"
                        placeholderTextColor="#C4B5FD"
                        value={challengeDaysInput}
                        onChangeText={setChallengeDaysInput}
                        autoFocus
                      />
                      <TouchableOpacity
                        style={{ backgroundColor: "#10B981", borderRadius: 16, paddingVertical: 15, alignItems: "center", marginBottom: 10, width: "100%" }}
                        activeOpacity={0.8}
                        onPress={() => {
                          const days = parseInt(challengeDaysInput);
                          if (!days || days < 1) return;
                          continueHabitForDays(h.id ?? h.name, days);
                          advanceOrClose();
                        }}
                      >
                        <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>
                          {t("chall_continue_confirm")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity activeOpacity={0.7} onPress={() => { setChallengeStep("decision"); setChallengeDaysInput(""); }}>
                        <Text style={{ color: "#9CA3AF", fontSize: 14, textAlign: "center" }}>{t("back")}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={{ backgroundColor: "#10B981", borderRadius: 16, paddingVertical: 15, alignItems: "center", marginBottom: 10, width: "100%" }}
                      activeOpacity={0.8}
                      onPress={() => { setChallengeStep("days"); setChallengeDaysInput(""); }}
                    >
                      <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>{t("chall_finished_continue")}</Text>
                    </TouchableOpacity>
                  )
                ) : (
                  <TouchableOpacity
                    style={{ backgroundColor: "#F59E0B", borderRadius: 16, paddingVertical: 15, alignItems: "center", marginBottom: 10, width: "100%" }}
                    activeOpacity={0.8}
                    onPress={() => { resetHabitChallenge(h.id ?? h.name); advanceOrClose(); }}
                  >
                    <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>{t("chall_finished_restart")}</Text>
                  </TouchableOpacity>
                )}

                {/* Buton arhivare — discret, secundar */}
                <TouchableOpacity
                  style={{ backgroundColor: "#F3F4F6", borderRadius: 16, paddingVertical: 15, alignItems: "center", width: "100%" }}
                  activeOpacity={0.8}
                  onPress={() => { archiveHabit(h.id ?? h.name); advanceOrClose(); }}
                >
                  <Text style={{ color: "#6B7280", fontSize: 15, fontWeight: "600" }}>
                    {t("chall_finished_archive")}
                  </Text>
                </TouchableOpacity>

                {pendingReviewHabits.length > 1 && (
                  <Text style={{ color: "#9CA3AF", fontSize: 12, marginTop: 16 }}>
                    {reviewIndex + 1} / {pendingReviewHabits.length}
                  </Text>
                )}
              </View>
            </KeyboardAvoidingView>
          </Modal>
        );
      })()}

      {/* ── All-done Fire Celebration Modal ── */}
      <Modal visible={celebrateModal} transparent animationType="fade" onRequestClose={() => setCelebrateModal(false)}>
        <Pressable style={styles.celebrateOverlay} onPress={() => setCelebrateModal(false)}>
          <View style={styles.celebrateContent}>
            {/* 3D fire stack */}
            <Animated.View style={{ transform: [{ scale: fireScale }, { translateY: fireBounceY }, { scale: fireBounceScale }], alignItems: "center" }}>
              {/* glow ring behind fire */}
              <View style={styles.fireGlow} />
              {/* shadow fire below */}
              <Text style={styles.fireShadowEmoji}>🔥</Text>
              {/* main fire */}
              <Text style={styles.fireMainEmoji}>🔥</Text>
            </Animated.View>

            {/* ground shadow shrinks as fire rises */}
            <Animated.View style={[styles.fireGroundShadow, { transform: [{ scaleX: fireShadowScale }] }]} />

            <Text style={[styles.celebrateTitle, { fontFamily: bold }]}>
              {t("celebrate_title")}
            </Text>
            <Text style={[styles.celebrateDays, { fontFamily: bold }]}>
              {celebrateDays} {celebrateDays === 1 ? t("celebrate_day") : t("celebrate_days")}
            </Text>
            <Text style={styles.celebrateSubtitle}>
              {t("celebrate_subtitle")}
            </Text>
            <TouchableOpacity style={styles.celebrateBtn} onPress={() => setCelebrateModal(false)} activeOpacity={0.8}>
              <Text style={[styles.celebrateBtnTxt, { fontFamily: bold }]}>{t("celebrate_cta")}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <HeaderCard
          userName={userName}
          habits={habits}
          completedToday={completedToday}
          xp={xp}
          level={level}
          rank={rank}
          xpProgress={xpProgress}
          xpToNext={xpToNext}
          streak={userStreak}
          freezeCount={freezeCount}
          onAddHabit={() => router.push("/(tabs)/habits")}
          onPressRank={() => setShowLevels(true)}
        />

        {/* MoodPicker now receives moodCount prop */}
        <MoodPicker
          mood={mood}
          onSelectMood={handleSelectMood}
          userName={userName}
          moodCount={moodCount}
          todayEmojis={todayMoodEmojis}
          isPremiumUser={isPremium}
        />

        {/* Cycle phase info — visible only when cycle tracker is connected */}
        <CyclePhaseCard />

        <WeeklySummaryCard />

        {habits.length > 0 ? (
          <>
            <View style={styles.sectionRow}>
              <Text style={[styles.section, { fontFamily: semi }]}>{t("habits_section")}</Text>
              {habits.length > 1 && (
                <TouchableOpacity
                  style={styles.reorderBtn}
                  onPress={() => setShowReorder(true)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="reorder-three-outline" size={18} color="#7C3AED" />
                  <Text style={styles.reorderBtnTxt}>{t("home_reorder")}</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Category chips — only show if more than 1 category */}
            {habitCategories.length > 2 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 8 }}
                contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}
              >
                {habitCategories.map(cat => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setActiveCategory(cat)}
                    style={[
                      styles.catChip,
                      activeCategory === cat && styles.catChipActive,
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.catChipTxt,
                      activeCategory === cat && styles.catChipTxtActive,
                    ]}>
                      {cat === "All" ? t("home_cat_all") : t(`cat_${cat.toLowerCase().replace(/ /g, "_")}`) || cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {filteredHabits.map((habit, _) => {
              const realIndex = habits.indexOf(habit);
              return renderCard(habit, realIndex);
            })}
          </>
        ) : (
          <View style={styles.empty}>
            <Image
              source={require("../../assets/images/character_excited.png")}
              style={styles.emptyImage}
              resizeMode="contain"
            />
            <Text style={[styles.emptyTitle, { fontFamily: bold }]}>{t("no_habits_title")}</Text>
            <Text style={[styles.emptySubtitle, { fontFamily: semi }]}>{t("no_habits_subtitle")}</Text>

            <View style={styles.emptyFeatures}>
              <View style={styles.emptyFeatureChip}>
                <Text style={styles.emptyFeatureEmoji}>🔥</Text>
                <Text style={styles.emptyFeatureText}>{t("home_feat_streaks")}</Text>
              </View>
              <View style={styles.emptyFeatureChip}>
                <Text style={styles.emptyFeatureEmoji}>📊</Text>
                <Text style={styles.emptyFeatureText}>{t("home_feat_progress")}</Text>
              </View>
              <View style={styles.emptyFeatureChip}>
                <Text style={styles.emptyFeatureEmoji}>😊</Text>
                <Text style={styles.emptyFeatureText}>{t("home_feat_moods")}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => router.push("/(tabs)/habits")}
              activeOpacity={0.85}
            >
              <Text style={[styles.emptyBtnText, { fontFamily: bold }]}>{t("add_first_habit")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 2-column grid: Weekly Challenge + Tip */}
        <View style={styles.grid}>
          <WeeklyChallengeCard
            challengeDates={challengeDates}
            selectedChallenges={(selectedChallenges || []).filter(ch => ch && ch.id)}
            onMarkToday={async () => {
              await markChallengeToday();
              setCelebrateDays(challengeDates.length + 1);
              firePop();
              setCelebrateModal(true);
            }}
            allDoneToday={allDoneToday}
          />
          <TipCard tip={tipText} />
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>
      <UndoSnackbar
        visible={undoState !== null}
        habitName={undoState?.name}
        onUndo={handleUndo}
      />
      <StreakMilestoneToast
        visible={streakToast !== null}
        streak={streakToast?.streak}
        emoji={streakToast?.emoji}
      />
      {achieveToast && (
        <View style={styles.achieveToast} pointerEvents="none">
          <Text style={styles.achieveToastEmoji}>{achieveToast.emoji}</Text>
          <View>
            <Text style={styles.achieveToastLabel}>{t("home_achieve_unlocked")}</Text>
            <Text style={styles.achieveToastName}>{achieveToast.name}</Text>
          </View>
        </View>
      )}

      {/* ── XP Float ── */}
      {xpFloatVisible && (
        <Animated.View
          pointerEvents="none"
          style={[styles.xpFloat, { opacity: xpFloatOpacity, transform: [{ translateY: xpFloatY }] }]}
        >
          <Text style={styles.xpFloatTxt}>+{xpFloatAmt} XP ⚡</Text>
        </Animated.View>
      )}

      {/* ── Confetti burst — rendered last so it's on top of everything ── */}
      <ConfettiCannon
        ref={confettiRefL}
        count={120}
        origin={{ x: -10, y: 0 }}
        autoStart={false}
        fadeOut
        fallSpeed={2800}
        explosionSpeed={400}
        colors={["#7C3AED", "#F59E0B", "#10B981", "#3B82F6", "#EC4899", "#F97316"]}
      />
      <ConfettiCannon
        ref={confettiRefR}
        count={120}
        origin={{ x: Dimensions.get("window").width + 10, y: 0 }}
        autoStart={false}
        fadeOut
        fallSpeed={2800}
        explosionSpeed={400}
        colors={["#7C3AED", "#F59E0B", "#10B981", "#3B82F6", "#EC4899", "#F97316"]}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  content: { alignItems: "center", paddingTop: 64, paddingBottom: 20 },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "92%",
    marginBottom: 10,
  },
  section: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  reorderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F5F0FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  reorderBtnTxt: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#EDE9FE",
  },
  catChipActive: {
    backgroundColor: "#7C3AED",
  },
  catChipTxt: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7C3AED",
  },
  catChipTxtActive: {
    color: "#fff",
  },
  achieveToast: {
    position: "absolute",
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: "#1F2937",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  achieveToastEmoji: { fontSize: 28 },
  achieveToastLabel: {
    fontSize: 11,
    color: "#A78BFA",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  achieveToastName: {
    fontSize: 15,
    color: "white",
    fontWeight: "800",
    marginTop: 1,
  },
  empty: {
    marginTop: 10,
    alignItems: "center",
    paddingHorizontal: 20,
    width: "100%",
    marginBottom: 16,
    backgroundColor: "white",
    borderRadius: 28,
    paddingVertical: 32,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  emptyImage: {
    width: 140,
    height: 140,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1F2937",
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#7C3AED",
    textAlign: "center",
    lineHeight: 22,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  emptyFeatures: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 24,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  emptyFeatureChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F3E8FF",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  emptyFeatureEmoji: {
    fontSize: 14,
  },
  emptyFeatureText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
  },
  emptyBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 40,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  emptyBtnText: {
    color: "white",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  grid: {
    flexDirection: "row",
    width: "92%",
    gap: 12,
    marginTop: 8,
    marginBottom: 4,
    alignItems: "stretch",
  },

  // ── Modals (freeze + celebrate) ──
  overlayBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  // Fire celebration — no card, floats on dark overlay
  celebrateOverlay: {
    flex: 1,
    backgroundColor: "rgba(10,5,30,0.82)",
    alignItems: "center",
    justifyContent: "center",
  },
  celebrateContent: {
    alignItems: "center",
    paddingHorizontal: 32,
  },
  fireGlow: {
    position: "absolute",
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: "#FF6B00",
    opacity: 0.18,
    top: -10,
  },
  fireShadowEmoji: {
    fontSize: 90,
    position: "absolute",
    top: 18,
    opacity: 0.25,
    transform: [{ scaleY: 0.35 }, { scaleX: 0.9 }],
  },
  fireMainEmoji: {
    fontSize: 110,
    textShadowColor: "#FF4500",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 30,
  },
  fireGroundShadow: {
    width: 80,
    height: 14,
    borderRadius: 40,
    backgroundColor: "rgba(255,100,0,0.25)",
    marginTop: -6,
    marginBottom: 24,
  },
  freezeIcon: { fontSize: 56, marginBottom: 8 },
  celebrateTitle: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 6,
    color: "white",
  },
  celebrateDays: {
    fontSize: 36,
    color: "#FF8C00",
    marginVertical: 4,
    textShadowColor: "#FF4500",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  celebrateSubtitle: {
    fontSize: 15,
    textAlign: "center",
    marginBottom: 28,
    lineHeight: 22,
    color: "rgba(255,255,255,0.7)",
  },
  freezeCountTxt: {
    fontSize: 13,
    marginBottom: 16,
    textAlign: "center",
  },
  celebrateBtn: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 36,
    paddingVertical: 15,
    borderRadius: 22,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 6,
  },
  celebrateBtnTxt: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },

  // ── XP Float ──
  xpFloat: {
    position: "absolute",
    bottom: 160,
    alignSelf: "center",
    backgroundColor: "#7C3AED",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  xpFloatTxt: {
    color: "white",
    fontWeight: "800",
    fontSize: 16,
  },
});
