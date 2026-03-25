import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Animated,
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

import * as Haptics from "expo-haptics";
import { getTodayMoods, saveMood } from "../../utils/moodStorage";

import { useAuth } from "../../context/authcontext";
import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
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
const MOODS = ["😫", "😔", "😐", "😊", "🤩"];
const MOOD_LABELS = ["Awful", "Bad", "Okay", "Good", "Amazing"];
const MOOD_COLORS = ["#FDA4AF", "#FCD34D", "#93C5FD", "#86EFAC", "#C4B5FD"];
const MOOD_TIPS = {
  1: [
    "Tough day? Just do one small habit 💜",
    "It's okay to slow down. Just don't stop 🌱",
    "Start tiny. Even 1 minute counts",
    "You're doing better than you think 🤍",
  ],
  2: [
    "Take it slow today. Small steps matter 🌱",
    "You don't have to do everything today 🤍",
    "Even 1% progress is still progress",
    "Be kind to yourself today 💜",
  ],
  3: [
    "Stay consistent. You're doing good 👍",
    "Keep your rhythm going",
    "Small habits build big results",
    "Just show up today",
  ],
  4: [
    "Great energy! Use it wisely 🚀",
    "Perfect day to build momentum 💪",
    "Keep going, you're doing amazing!",
    "Small wins → big results",
  ],
  5: [
    "You're on fire! Push a bit more 🔥",
    "This is your day. Go all in 💥",
    "Channel this energy into habits 💪",
    "Make today count!",
  ],
};

function getLevelInfo(xp) {
  let level = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) {
    if (xp >= LEVEL_XP[i]) level = i + 1;
    else break;
  }
  const from = LEVEL_XP[Math.min(level - 1, LEVEL_XP.length - 1)];
  const to = LEVEL_XP[Math.min(level, LEVEL_XP.length - 1)];
  const rank = RANKS[Math.min(level - 1, RANKS.length - 1)];
  const progress = to > from ? (xp - from) / (to - from) : 1;
  return {
    level,
    rank,
    progress: Math.min(progress, 1),
    xpToNext: Math.max(to - xp, 0),
  };
}

// ─── useGamification ─────────────────────────────────────────
function useGamification() {
  const [xp, setXp] = useState(0);
  const xpRef = useRef(0);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem("userXP");
        let cur = stored ? parseInt(stored) || 0 : 0;
        const last = await AsyncStorage.getItem("lastCheckin");
        if (last !== TODAY) {
          cur += 10;
          await AsyncStorage.multiSet([
            ["userXP", String(cur)],
            ["lastCheckin", TODAY],
          ]);
        }
        xpRef.current = cur;
        setXp(cur);
      } catch (_) {}
    })();
  }, []);

  const addXP = async (amount) => {
    const next = xpRef.current + amount;
    xpRef.current = next;
    setXp(next);
    AsyncStorage.setItem("userXP", String(next)).catch(() => {});
    return next;
  };

  return { xp, ...getLevelInfo(xp), addXP };
}

// ─── useMood ─────────────────────────────────────────────────
function useMood() {
  const [mood, setMoodState] = useState(null);
  useEffect(() => {
    AsyncStorage.getItem("dailyMood")
      .then((val) => {
        if (!val) return;
        const d = JSON.parse(val);
        if (d.date === TODAY) setMoodState(d.mood);
      })
      .catch(() => {});
  }, []);
  const setMood = (v) => {
    setMoodState(v);
    AsyncStorage.setItem(
      "dailyMood",
      JSON.stringify({ mood: v, date: TODAY }),
    ).catch(() => {});
  };
  return { mood, setMood };
}

// ─── useWeeklyChallenge ──────────────────────────────────────
// Tracks unique days this week the user logged at least one mood
function getWeekDates() {
  const d = new Date();
  const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    return day.toISOString().split("T")[0];
  });
}

function useWeeklyChallenge() {
  const TARGET = 5;
  const [doneDates, setDoneDates] = useState([]);
  const [userStreak, setUserStreak] = useState(0);
  const datesRef = useRef([]);
  const streakRef = useRef({ count: 0, lastDate: null });

  useEffect(() => {
    async function load() {
      // Weekly challenge dates
      const wc = await AsyncStorage.getItem("weeklyChallenge").catch(
        () => null,
      );
      if (wc) {
        const d = JSON.parse(wc);
        const weekSet = new Set(getWeekDates());
        const thisWeek = (d.doneDates || []).filter((dt) => weekSet.has(dt));
        datesRef.current = thisWeek;
        setDoneDates(thisWeek);
      }
      // Streak
      const sr = await AsyncStorage.getItem("userStreak").catch(() => null);
      if (sr) {
        const s = JSON.parse(sr);
        // Check if streak is still alive (last date was today or yesterday)
        const todayISO = new Date().toISOString().split("T")[0];
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        const yesterdayISO = yest.toISOString().split("T")[0];
        const alive = s.lastDate === todayISO || s.lastDate === yesterdayISO;
        const count = alive ? s.count : 0;
        streakRef.current = { count, lastDate: s.lastDate };
        setUserStreak(count);
      }
    }
    load();
  }, []);

  // Called when ANY habit is completed — updates the general streak only
  const markStreakToday = useCallback(async () => {
    const todayISO = new Date().toISOString().split("T")[0];
    const { count, lastDate } = streakRef.current;
    if (lastDate === todayISO) return; // already counted today
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yesterdayISO = yest.toISOString().split("T")[0];
    const newCount = lastDate === yesterdayISO ? count + 1 : 1;
    streakRef.current = { count: newCount, lastDate: todayISO };
    setUserStreak(newCount);
    AsyncStorage.setItem(
      "userStreak",
      JSON.stringify({ count: newCount, lastDate: todayISO }),
    ).catch(() => {});
  }, []);

  // Called only when ALL habits are completed — marks weekly challenge day
  const markChallengeToday = useCallback(async () => {
    const todayISO = new Date().toISOString().split("T")[0];
    if (datesRef.current.includes(todayISO)) return;
    const updated = [...datesRef.current, todayISO];
    datesRef.current = updated;
    setDoneDates(updated);
    AsyncStorage.setItem(
      "weeklyChallenge",
      JSON.stringify({ doneDates: updated }),
    ).catch(() => {});
  }, []);

  return {
    thisWeekDone: doneDates.length,
    target: TARGET,
    doneDates,
    markStreakToday,
    markChallengeToday,
    userStreak,
  };
}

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
function CircularProgress({ value, total, size = 80 }) {
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(value / total, 1) : 0;
  const off = circ * (1 - pct);
  const cx = size / 2;
  const cy = size / 2;
  const xml = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="rgba(255,255,255,0.18)" stroke-width="8" fill="none"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" stroke="white" stroke-width="8" fill="none"
      stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"
      stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"/>
    <text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em"
      fill="white" font-size="19" font-weight="bold">${Math.round(pct * 100)}%</text>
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
  onAddHabit,
  onPressRank,
}) {
  const total = habits.length;
  const remaining = total - completedToday;
  const pct = total > 0 ? Math.round((completedToday / total) * 100) : 0;
  const leftText =
    total === 0
      ? "No habits yet"
      : remaining === 0
        ? "All done today! 🎉"
        : `${remaining} habit${remaining !== 1 ? "s" : ""} left`;

  const dateStr = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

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
          <Text style={hd.greeting}>Hi, {userName} 👋</Text>
          <Text style={hd.date}>{dateStr}</Text>
        </View>
        <TouchableOpacity
          style={hd.rankBadge}
          onPress={onPressRank}
          activeOpacity={0.75}
        >
          <Text style={hd.rankTxt}>🏅 {rank}</Text>
        </TouchableOpacity>
      </View>

      <View style={hd.progressRow}>
        <CircularProgress value={completedToday} total={total || 1} size={80} />
        <View style={hd.progressInfo}>
          <Text style={hd.leftText}>{leftText}</Text>
          <View style={hd.bar}>
            <View style={[hd.barFill, { width: `${pct}%` }]} />
          </View>
          <View style={hd.stats}>
            <Text style={hd.stat}>🔥 {streak}</Text>
            <Text style={hd.sep}>·</Text>
            <Text style={hd.stat}>⭐ {xp} XP</Text>
            <Text style={hd.sep}>·</Text>
            <Text style={hd.stat}>Lv.{level}</Text>
          </View>
        </View>
      </View>

      {/* XP progress toward next level */}
      <View style={hd.xpSection}>
        <View style={hd.xpLabelRow}>
          <Text style={hd.xpLabel}>
            Level {level} → {level + 1}
          </Text>
          <Text style={hd.xpLabel}>{xpToNext} XP to go</Text>
        </View>
        <View style={hd.xpBarBg}>
          <View
            style={[
              hd.xpBarFill,
              { width: `${Math.round(xpProgress * 100)}%` },
            ]}
          />
        </View>
      </View>

      <TouchableOpacity
        onPress={onAddHabit}
        activeOpacity={0.82}
        style={hd.addWrap}
      >
        <View style={hd.addBtn}>
          <Ionicons name="add" size={18} color="white" />
          <Text style={hd.addTxt}>Add Habit</Text>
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
function MoodPicker({ mood, onSelectMood, userName, moodCount }) {
  const { theme } = useTheme();
  return (
    <View style={[md.card, { backgroundColor: theme.card }]}>
      <Text style={[md.title, { color: theme.text }]}>
        How are you feeling, <Text style={md.namePart}>{userName}?</Text>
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
            ? "No check-ins yet"
            : `${moodCount} check-in${moodCount !== 1 ? "s" : ""} today 💜`}
        </Text>
      </View>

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
                >
                  {MOOD_LABELS[i]}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* INSIGHTS LINK */}
      <TouchableOpacity onPress={() => router.push("/mood-insights")}>
        <Text style={md.link}>View mood insights →</Text>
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
  label: { fontSize: 9, fontWeight: "700", marginTop: 4 },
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
  const [phase, setPhase] = useState(null);
  const [calories, setCalories] = useState(null); // { maintenance, loss, gain }
  const [adjustment, setAdjustment] = useState(0);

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
        } catch (_) {}
      })();
    }, []),
  );

  if (!phase) return null;

  const mood = getMoodInfo(phase);
  const advice = getPhaseAdvice(phase);
  const adjColor = adjustment > 0 ? "#D97706" : adjustment < 0 ? "#059669" : "#6B7280";

  return (
    <View style={[cp.card, { borderLeftColor: mood.color, backgroundColor: theme.card }]}>
      <View style={cp.top}>
        <View style={[cp.iconBox, { backgroundColor: mood.color + "22" }]}>
          <Text style={cp.iconEmoji}>{mood.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={cp.label}>CYCLE PHASE</Text>
          <Text style={cp.phase}>{phase} phase</Text>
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
          <Text style={[cp.calAdjNote, { color: adjColor }]}>
            {adjustment !== 0
              ? `${adjustment > 0 ? "+" : ""}${adjustment} kcal adjusted for this phase`
              : "No calorie changes for this phase"}
          </Text>
          <View style={cp.calChips}>
            <View style={[cp.calChip, { borderTopColor: "#7C3AED" }]}>
              <Text style={cp.calChipLabel}>Maintain</Text>
              <Text style={[cp.calChipVal, { color: "#7C3AED" }]}>{calories.maintenance + adjustment}</Text>
              <Text style={cp.calChipUnit}>kcal</Text>
            </View>
            <View style={[cp.calChip, { borderTopColor: "#EC4899" }]}>
              <Text style={cp.calChipLabel}>Loss</Text>
              <Text style={[cp.calChipVal, { color: "#EC4899" }]}>{calories.loss + adjustment}</Text>
              <Text style={cp.calChipUnit}>kcal</Text>
            </View>
            <View style={[cp.calChip, { borderTopColor: "#F59E0B" }]}>
              <Text style={cp.calChipLabel}>Gain</Text>
              <Text style={[cp.calChipVal, { color: "#D97706" }]}>{calories.gain + adjustment}</Text>
              <Text style={cp.calChipUnit}>kcal</Text>
            </View>
          </View>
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
  calAdjNote: { fontSize: 11, fontWeight: "700", textAlign: "center" },
  calChips: { flexDirection: "row", gap: 6 },
  calChip: {
    flex: 1, backgroundColor: "white", borderRadius: 10,
    borderTopWidth: 3, padding: 8, alignItems: "center",
    shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  calChipLabel: { fontSize: 10, color: "#9CA3AF", fontWeight: "600", marginBottom: 2 },
  calChipVal: { fontSize: 15, fontWeight: "800" },
  calChipUnit: { fontSize: 9, color: "#9CA3AF", fontWeight: "500" },
});

// ─── WeeklySummaryCard ───────────────────────────────────────
function WeeklySummaryCard() {
  const { habits } = useHabits();
  const { theme } = useTheme();
  const [weekLogs, setWeekLogs] = useState({});

  // Week dates (Mon–Sun) in toDateString format (same as habit logs)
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

  const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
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
            // Merge in today if completed but not yet in log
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

  const activeDays = weekDates.filter(date =>
    habits.some(h => (weekLogs[h.id ?? h.name] || []).includes(date))
  ).length;

  return (
    <View style={[ws.card, { backgroundColor: theme.card, shadowColor: theme.cardShadow }]}>
      <View style={ws.header}>
        <Text style={[ws.title, { color: theme.text }]}>📅 This Week</Text>
        <Text style={ws.sub}>{activeDays}/7 active days</Text>
      </View>

      {/* Column day labels */}
      <View style={ws.dayRow}>
        <View style={{ width: 28 }} />
        <View style={{ flex: 1, flexDirection: "row" }}>
          {DAY_LABELS.map((d, i) => (
            <View key={i} style={ws.dayCell}>
              <Text style={[ws.dayLbl, { color: theme.textMuted }, weekDates[i] === todayStr && ws.dayLblToday]}>{d}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Per-habit rows */}
      {habits.slice(0, 6).map((habit) => {
        const hk = habit.id ?? habit.name;
        const log = weekLogs[hk] || [];
        return (
          <View key={hk} style={ws.habitRow}>
            <Text style={ws.habitEmoji}>{habit.emoji}</Text>
            <View style={ws.dotsRow}>
              {weekDates.map((date, di) => {
                const done = log.includes(date);
                const isToday = date === todayStr;
                return (
                  <View key={di} style={ws.dayCell}>
                    <View style={[
                      ws.dot,
                      { backgroundColor: theme.border },
                      done && ws.dotDone,
                      isToday && !done && ws.dotToday,
                    ]}>
                      {done && <Text style={ws.dotCheck}>✓</Text>}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
      {habits.length > 6 && (
        <Text style={[ws.more, { color: theme.textMuted }]}>+{habits.length - 6} more habits</Text>
      )}
    </View>
  );
}

const ws = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  title:  { fontSize: 14, fontWeight: "800", color: "#1F2937" },
  sub:    { fontSize: 12, color: "#A78BFA", fontWeight: "700" },
  dayRow: { flexDirection: "row", marginBottom: 6 },
  dayCell:{ flex: 1, alignItems: "center" },
  dayLbl: { fontSize: 10, fontWeight: "700", color: "#9CA3AF" },
  dayLblToday: { color: "#7C3AED" },
  habitRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    gap: 4,
  },
  habitEmoji: { fontSize: 16, width: 24, textAlign: "center" },
  dotsRow: { flex: 1, flexDirection: "row" },
  dot: {
    width: 24, height: 24,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  dotDone:  { backgroundColor: "#7C3AED" },
  dotToday: { borderWidth: 2, borderColor: "#A78BFA" },
  dotCheck: { fontSize: 10, color: "white", fontWeight: "800" },
  more: { fontSize: 11, color: "#9CA3AF", textAlign: "center", marginTop: 6 },
});

// ─── TipCard ─────────────────────────────────────────────────
function TipCard({ tip }) {
  const { theme } = useTheme();
  return (
    <View style={[tc.card, { backgroundColor: theme.card }]}>
      <View style={tc.iconWrap}>
        <Text style={tc.icon}>💡</Text>
      </View>
      <Text style={[tc.title, { color: theme.text }]}>Daily Tip</Text>
      <Text style={[tc.text, { color: theme.textSub }]}>
        {tip ?? "Choose how you feel to get a personalised tip"}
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
    color: "#9B72CF",
    letterSpacing: 0.4,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  text: { fontSize: 13, color: "#374151", fontWeight: "500", lineHeight: 19 },
});

// ─── LevelsModal ─────────────────────────────────────────────
function LevelsModal({ visible, onClose, currentLevel }) {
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
        <Text style={lv.title}>Level Roadmap</Text>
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
                    {rankName}
                  </Text>
                  <Text style={lv.xpRange}>
                    {xpNeeded} XP{xpNext ? ` → ${xpNext} XP` : " · Max"}
                  </Text>
                </View>
                {isCurrent && (
                  <View style={lv.youTag}>
                    <Text style={lv.youTxt}>YOU</Text>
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
    color: "#1C1028",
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

function WeeklyChallengeCard({ thisWeekDone, target, challengeDates = [] }) {
  const { theme } = useTheme();
  const remaining = target - thisWeekDone;
  const done = thisWeekDone >= target;
  const doneSet = new Set(challengeDates);
  const weekDays = getWeekDates(); // Mon–Sun ISO strings

  return (
    <View style={[wk.card, { backgroundColor: theme.card }]}>
      <View style={wk.iconWrap}>
        <Text style={wk.icon}>🔥</Text>
      </View>
      <Text style={wk.title}>Weekly{"\n"}Challenge</Text>
      <Text style={wk.desc}>All habits done · 5 days</Text>

      {/* 7 day dots */}
      <View style={wk.dots}>
        {weekDays.map((d, i) => {
          const active = doneSet.has(d);
          const isToday = d === new Date().toISOString().split("T")[0];
          return (
            <View key={i} style={wk.dotCol}>
              <View
                style={[
                  wk.dot,
                  active && wk.dotActive,
                  isToday && !active && wk.dotToday,
                ]}
              />
              <Text style={[wk.dotLabel, active && wk.dotLabelActive]}>
                {DAY_LETTERS[i]}
              </Text>
            </View>
          );
        })}
      </View>

      <Text style={wk.count}>
        {thisWeekDone}/{target}
      </Text>
      <Text style={wk.sub}>
        {done
          ? "Challenge complete! 🏆"
          : remaining === 1
            ? "1 day to go 🔥"
            : `${remaining} days to go`}
      </Text>
      <View style={wk.reward}>
        <Text style={wk.rewardTxt}>+100 XP</Text>
      </View>
    </View>
  );
}

const wk = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 22,
    padding: 16,
    shadowColor: "#FCD34D",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    justifyContent: "flex-start",
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FEF3C7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  icon: { fontSize: 18 },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1C1028",
    marginBottom: 2,
    lineHeight: 20,
  },
  desc: {
    fontSize: 10,
    color: "#9B72CF",
    fontWeight: "500",
    marginBottom: 10,
  },
  bar: {
    height: 5,
    backgroundColor: "#F3F4F6",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  barFill: { height: "100%", backgroundColor: "#FFD580", borderRadius: 99 },
  count: { fontSize: 18, fontWeight: "800", color: "#D97706", marginBottom: 2 },
  sub: { fontSize: 11, color: "#9B72CF", fontWeight: "600", marginBottom: 10 },
  reward: {
    backgroundColor: "#FFFBEB",
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignSelf: "flex-start",
  },
  rewardTxt: { fontSize: 11, color: "#92400E", fontWeight: "700" },
  dots: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    marginTop: 2,
  },
  dotCol: { alignItems: "center", gap: 3 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  dotActive: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  dotToday: { borderColor: "#7C3AED", backgroundColor: "#EDE9FE" },
  dotLabel: { fontSize: 8, color: "#D1D5DB", fontWeight: "700" },
  dotLabelActive: { color: "#7C3AED" },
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
  wrapper: { width: "92%", marginBottom: 10 },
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

// ─── NoteModal ───────────────────────────────────────────────
async function saveHabitNote(habitKey, note) {
  if (!note?.trim()) return;
  try {
    const key = `habit_notes_${habitKey}`;
    const raw = await AsyncStorage.getItem(key);
    const notes = raw ? JSON.parse(raw) : [];
    notes.unshift({
      date: new Date().toDateString(),
      note: note.trim(),
      timestamp: Date.now(),
    });
    await AsyncStorage.setItem(key, JSON.stringify(notes.slice(0, 30)));
  } catch (_) {}
}

function NoteModal({ visible, habit, onClose }) {
  const { t } = useLanguage();
  const [text, setText] = useState("");

  const handleSave = async () => {
    if (habit) await saveHabitNote(habit.id ?? habit.name, text);
    setText("");
    onClose();
  };

  const handleSkip = () => {
    setText("");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleSkip}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <Pressable style={nm.backdrop} onPress={handleSkip} />
        <View style={nm.sheet}>
          <View style={nm.handle} />
          <View style={nm.header}>
            <Text style={nm.emoji}>{habit?.emoji || "⭐"}</Text>
            <View style={{ flex: 1 }}>
              <Text style={nm.title}>{habit?.name}</Text>
              <Text style={nm.subtitle}>{t("home_note_subtitle")}</Text>
            </View>
            <TouchableOpacity onPress={handleSkip} style={nm.closeBtn}>
              <Text style={nm.closeTxt}>✕</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={nm.input}
            placeholder={t("home_note_placeholder")}
            placeholderTextColor="#C4B5FD"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={200}
            autoFocus
          />
          <Text style={nm.charCount}>{text.length}/200</Text>

          <View style={nm.btns}>
            <TouchableOpacity style={nm.skipBtn} onPress={handleSkip}>
              <Text style={nm.skipTxt}>{t("home_skip")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[nm.saveBtn, !text.trim() && nm.saveBtnDim]}
              onPress={handleSave}
            >
              <Text style={nm.saveTxt}>
                {text.trim() ? t("home_save_note") : t("home_note_done")}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ height: 8 }} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const nm = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginBottom: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  emoji: { fontSize: 32 },
  title: { fontSize: 16, fontWeight: "800", color: "#1C1028" },
  subtitle: { fontSize: 13, color: "#9B72CF", marginTop: 2, fontWeight: "500" },
  closeBtn: { padding: 6 },
  closeTxt: { fontSize: 16, color: "#C4B5FD", fontWeight: "700" },
  input: {
    backgroundColor: "#FAF5FF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    padding: 14,
    fontSize: 15,
    color: "#2F3A4A",
    minHeight: 90,
    textAlignVertical: "top",
    lineHeight: 22,
  },
  charCount: {
    textAlign: "right",
    fontSize: 11,
    color: "#C4B5FD",
    marginTop: 4,
    marginBottom: 16,
    fontWeight: "600",
  },
  btns: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 8,
  },
  skipBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  skipTxt: { fontSize: 15, fontWeight: "700", color: "#6B7280" },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#7C3AED",
    alignItems: "center",
  },
  saveBtnDim: { backgroundColor: "#A78BFA" },
  saveTxt: { fontSize: 15, fontWeight: "800", color: "white" },
});

// ─── ReorderModal ────────────────────────────────────────────
const ITEM_H = 68;

function ReorderRow({ habit, position, onMove, isLast }) {
  const startPageY = useRef(0);
  // Always keep latest onMove in a ref so the PanResponder (created once) never goes stale
  const onMoveRef = useRef(onMove);
  useEffect(() => { onMoveRef.current = onMove; }, [onMove]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        startPageY.current = e.nativeEvent.pageY;
      },
      onPanResponderMove: (e) => {
        const dy = e.nativeEvent.pageY - startPageY.current;
        const steps = Math.round(dy / ITEM_H);
        if (steps === 0) return;
        onMoveRef.current(steps);
        startPageY.current = e.nativeEvent.pageY;
      },
      onPanResponderRelease: () => {},
    }),
  ).current;

  return (
    <View style={[ro.row, isLast && { borderBottomWidth: 0 }]}>
      <View style={ro.positionBadge}>
        <Text style={ro.positionNum}>{position}</Text>
      </View>
      <Text style={ro.rowEmoji}>{habit.emoji}</Text>
      <Text style={ro.rowName} numberOfLines={1}>{habit.name}</Text>
      <View {...pan.panHandlers} style={ro.handle}>
        <Ionicons name="reorder-three-outline" size={26} color="#C4B5FD" />
      </View>
    </View>
  );
}

function ReorderModal({ habits, visible, onClose, onSave }) {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (visible) setItems([...habits]);
  }, [visible, habits]);

  const handleMove = (fromIdx, steps) => {
    setItems((prev) => {
      const arr = [...prev];
      const toIdx = Math.max(0, Math.min(arr.length - 1, fromIdx + steps));
      if (toIdx === fromIdx) return prev;
      const [moved] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, moved);
      return arr;
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={ro.overlay}>
        <TouchableOpacity style={ro.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={ro.sheet}>
          <View style={ro.pill} />

          {/* Header */}
          <View style={ro.header}>
            <TouchableOpacity onPress={onClose} style={ro.cancelBtn}>
              <Text style={ro.cancelTxt}>{t("cancel")}</Text>
            </TouchableOpacity>
            <View style={ro.headerCenter}>
              <Text style={ro.title}>{t("home_reorder_title")}</Text>
              <Text style={ro.subtitle}>{t("home_reorder_subtitle")}</Text>
            </View>
            <TouchableOpacity onPress={() => onSave(items)} style={ro.saveBtn}>
              <Text style={ro.saveTxt}>{t("save")}</Text>
            </TouchableOpacity>
          </View>

          {/* List */}
          <View style={ro.list}>
            {items.map((habit, idx) => (
              <ReorderRow
                key={habit.name}
                habit={habit}
                position={idx + 1}
                isLast={idx === items.length - 1}
                onMove={(steps) => handleMove(idx, steps)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const ro = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    backgroundColor: "white",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "75%",
    paddingBottom: 40,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
  },
  pill: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginTop: 12, marginBottom: 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  headerCenter: { alignItems: "center", flex: 1, paddingHorizontal: 8 },
  title: { fontSize: 15, fontWeight: "700", color: "#1C1028" },
  subtitle: { fontSize: 11, color: "#9CA3AF", fontWeight: "500", marginTop: 2, textAlign: "center" },
  cancelBtn: { paddingVertical: 4, minWidth: 54 },
  cancelTxt: { fontSize: 14, color: "#9CA3AF", fontWeight: "500" },
  saveBtn: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
    minWidth: 54,
    alignItems: "center",
  },
  saveTxt: { fontSize: 14, fontWeight: "700", color: "white" },
  list: {
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    height: ITEM_H,
    borderBottomWidth: 1,
    borderBottomColor: "#F9FAFB",
    gap: 12,
  },
  positionBadge: {
    width: 26, height: 26,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  positionNum: { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  rowEmoji: { fontSize: 22 },
  rowName: { flex: 1, fontSize: 15, fontWeight: "600", color: "#1C1028" },
  handle: {
    width: 44, height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});

// ─── usePulse ────────────────────────────────────────────────
function usePulse(toValue = 0.94) {
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue, duration: 70, useNativeDriver: true }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 130,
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
  return (
    <View style={cd.doneBadge}>
      <Text style={cd.doneTxt}>Done ✓</Text>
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

function CheckBtn({ done, onPress, scale: outerScale }) {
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
          style={[cd.checkBtn, done && cd.checkDone]}
          onPress={onPress}
          activeOpacity={0.7}
        >
          <Ionicons
            name="checkmark"
            size={16}
            color={done ? "white" : "#DDD6FE"}
          />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const cd = StyleSheet.create({
  emojiWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#F5F3FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  emoji: { fontSize: 22 },
  name: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1C1028",
    letterSpacing: -0.2,
  },
  streak: { fontSize: 12, color: "#9B72CF", marginTop: 2, fontWeight: "500" },
  editTxt: { fontSize: 13, color: "#C4B5FD", fontWeight: "600" },
  doneBadge: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
  },
  doneTxt: { fontSize: 11, color: "#15803D", fontWeight: "700" },
  xpBadge: {
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  xpBadgeDone: { backgroundColor: "#EDE9FE", borderColor: "#C4B5FD" },
  xpTxt: { fontSize: 11, color: "#7C3AED", fontWeight: "700" },
  xpTxtDone: { color: "#6D28D9" },
  checkWrap: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: "#7C3AED",
  },
  checkBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F5F3FF",
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    alignItems: "center",
    justifyContent: "center",
  },
  checkDone: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  base: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 16,
    shadowColor: "#C084FC",
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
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
function WaterCard({ habit, index, onAddWater, onEdit }) {
  const { theme } = useTheme();
  const completed = habit.lastCompletedDate === TODAY;
  const drank = habit.waterDate === TODAY ? habit.waterTodayMl || 0 : 0;
  const goal = useWaterGoal(parseInt(habit.params?.dailyGoal || 2000));
  const progress = Math.min(drank / goal, 1);
  const { scale, pulse } = usePulse();
  return (
    <TouchableOpacity
      activeOpacity={0.95}
      onPress={() => onEdit(habit, index)}
      style={[cd.base, { backgroundColor: theme.card }]}
    >
      <View style={cd.headerRow}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          <Text style={cd.streak}>🔥 {habit.streak || 0} day streak</Text>
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>
      <View style={wt.barBg}>
        <View style={[wt.barFill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={wt.metaRow}>
        <Text style={wt.metaTxt}>{drank} ml</Text>
        <Text style={wt.metaTxt}>goal {goal} ml</Text>
      </View>
      <Animated.View style={{ transform: [{ scale }] }}>
        <TouchableOpacity
          style={wt.btn}
          onPress={(e) => {
            e.stopPropagation?.();
            pulse();
            onAddWater(index, 250);
          }}
          activeOpacity={0.85}
        >
          <Text style={wt.btnTxt}>+ 1 cup · 250 ml</Text>
        </TouchableOpacity>
      </Animated.View>
    </TouchableOpacity>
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
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          <Text style={cd.streak}>🔥 {habit.streak || 0} day streak</Text>
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>

      <View style={sg.dotsSection}>
        <Text style={sg.dotsLabel}>Today</Text>
        <View style={sg.dotsRow}>
          {Array.from({ length: SUGAR_MAX_DOTS }, (_, i) => (
            <View key={i} style={[sg.dot, i < filledDots && sg.dotFilled]} />
          ))}
          {extra > 0 && <Text style={sg.extra}>+{extra}</Text>}
        </View>
        <Text style={sg.dotsCount}>
          {count === 0
            ? "None today 🎉"
            : `${count} sweet${count !== 1 ? "s" : ""} eaten`}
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
            <Text style={sg.addTxt}>+ Add sweet</Text>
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
function SmokingCard({ habit, index, onComplete, onAddCigarette, onEdit }) {
  const { theme } = useTheme();
  const completed = habit.lastCompletedDate === TODAY;
  const count = habit.cigarettesDate === TODAY ? habit.cigarettesToday || 0 : 0;
  const { scale, pulse } = usePulse();
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={() => onEdit(habit, index)} style={[cd.base, { backgroundColor: theme.card }]}>
      <View style={cd.headerRow}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          <Text style={cd.streak}>🔥 {habit.streak || 0} smoke-free days</Text>
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>
      <View style={smc.counterRow}>
        <Text style={smc.counterLabel}>Today</Text>
        <Text style={count === 0 ? smc.counterZero : smc.counterSome}>
          {count === 0
            ? "Smoke-free 🎉"
            : `${count} cigarette${count !== 1 ? "s" : ""}`}
        </Text>
      </View>
      <View style={smc.actionRow}>
        <Animated.View style={[{ flex: 1 }, { transform: [{ scale }] }]}>
          <TouchableOpacity
            style={smc.addBtn}
            onPress={(e) => {
              e.stopPropagation?.();
              pulse();
              onAddCigarette(index);
            }}
            activeOpacity={0.85}
          >
            <Text style={smc.addTxt}>+ Add cigarette</Text>
          </TouchableOpacity>
        </Animated.View>
        <CheckBtn done={completed} onPress={(e) => { e.stopPropagation?.(); onComplete(index); }} />
      </View>
    </TouchableOpacity>
  );
}

const smc = StyleSheet.create({
  counterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F5F3FF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  counterLabel: { fontSize: 13, color: "#9CA3AF", fontWeight: "500" },
  counterZero: { fontSize: 14, color: "#10B981", fontWeight: "700" },
  counterSome: { fontSize: 14, color: "#7C3AED", fontWeight: "700" },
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
  const scheduleDays = habit.params?.scheduleDays;
  if (!scheduleDays || scheduleDays.length === 0) return null;
  const isActiveDay = scheduleDays.includes(TODAY_ABBR);
  const todayFull = DAY_FULL[TODAY_ABBR];

  const isGym = habit.name?.toLowerCase().includes("gym");
  const gymNotes = habit.params?.gymNotes || {};
  const todayNote = gymNotes[TODAY_ABBR];

  let label;
  if (isGym && isActiveDay && todayNote) {
    label = `${todayFull} — ${todayNote} day 💪`;
  } else if (isActiveDay) {
    label = `Today is ${todayFull} — let's do it! 💪`;
  } else {
    label = `Today is ${todayFull} — rest day 😌`;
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
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  tagActive: { backgroundColor: "#F5F0FF" },
  tagRest: { backgroundColor: "#F3F4F6" },
  txt: { fontSize: 12, fontWeight: "600" },
  txtActive: { color: "#7C3AED" },
  txtRest: { color: "#9CA3AF" },
});


// ─── HabitCard ───────────────────────────────────────────────
function HabitCard({ habit, index, onComplete, onEdit }) {
  const { theme } = useTheme();
  const completed = habit.lastCompletedDate === TODAY;
  const { scale, pulse } = usePulse(0.88);
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onEdit(habit, index)}
      style={[cd.base, { backgroundColor: theme.card }]}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          {getGoalSummary(habit) ? (
            <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 1 }}>
              {getGoalSummary(habit)}
            </Text>
          ) : null}
          <Text style={cd.streak}>
            {habit.streak
              ? `🔥 ${habit.streak} day streak`
              : "Start your streak"}
          </Text>
          <ScheduleTag habit={habit} />
        </View>
        <XpBadge amount={10} done={completed} />
        <View style={{ width: 10 }} />
        <CheckBtn
          done={completed}
          scale={scale}
          onPress={() => {
            pulse();
            onComplete(index);
          }}
        />
      </View>
    </TouchableOpacity>
  );
}

// ─── Helpers ─────────────────────────────────────────────────
const isWater = (h) => h.name?.toLowerCase().includes("water");
const isSugar = (h) =>
  h.name?.toLowerCase().includes("sugar") ||
  h.name?.toLowerCase().includes("sweet");
const isSmoking = (h) => h.name?.toLowerCase().includes("smok");
const isFinance = (h) =>
  h.name?.toLowerCase().includes("financ") ||
  h.name?.toLowerCase().includes("budget") ||
  h.name?.toLowerCase().includes("money") ||
  h.name?.toLowerCase().includes("saving");

// ─── FinanceCard ─────────────────────────────────────────────
function FinanceCard({ habit, index, onEdit }) {
  const { theme } = useTheme();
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
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          <Text style={cd.streak}>
            {habit.streak
              ? `🔥 ${habit.streak} day streak`
              : "Start your streak"}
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
            {dailyAllowance >= 0 ? "Spend today" : "Over budget"}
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
          <Text style={finCard.savingsLabel}>Savings goal</Text>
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
  { key: "mealsPerDay", unit: "meals" },
  { key: "timesPerDay", unit: "times" },
  { key: "maxCups", unit: "cups" },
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
    return { count: +h.params.countGoal, unit: "" };
  const parsed = parseGoalText(h.params?.goal || "");
  if (parsed.count !== null) return parsed;
  for (const p of DAILY_PARAMS) {
    const val = h.params?.[p.key];
    if (val && !isNaN(+val) && +val > 0) return { count: +val, unit: p.unit };
  }
  return { count: null, unit: "" };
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
function CountCard({ habit, index, onComplete, onAddCount, onEdit }) {
  const { theme } = useTheme();
  const completed = habit.lastCompletedDate === TODAY;
  const { count: goal, unit } = getCountGoalInfo(habit);
  const count = habit.countDate === TODAY ? habit.countToday || 0 : 0;
  const goalReached = count >= goal;
  const { scale, pulse } = usePulse();

  const singularMap = { meals: "meal", times: "once", cups: "cup" };
  const addLabel = singularMap[unit] || unit || "one";

  return (
    <TouchableOpacity
      activeOpacity={0.95}
      onPress={() => onEdit(habit, index)}
      style={[cd.base, { backgroundColor: theme.card }]}
    >
      <View style={cd.headerRow}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          <Text style={cd.streak}>
            {habit.streak
              ? `🔥 ${habit.streak} day streak`
              : "Start your streak"}
          </Text>
          <ScheduleTag habit={habit} />
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>

      <View style={cnt.section}>
        <View style={cnt.metaRow}>
          <Text style={cnt.unitLabel}>{unit || "times"}</Text>
          <Text style={cnt.countLabel}>
            {count} / {goal}
          </Text>
        </View>
        <View style={cnt.dotsRow}>
          {count === 0 ? (
            <Text style={cnt.emptyHint}>No {unit || "entries"} yet</Text>
          ) : (
            Array.from({ length: Math.min(count, 20) }, (_, i) => (
              <View key={i} style={cnt.dotFilled} />
            ))
          )}
          {count > 20 && <Text style={cnt.overflow}>+{count - 20}</Text>}
        </View>
      </View>

      <View style={cnt.actionRow}>
        <Animated.View style={[{ flex: 1 }, { transform: [{ scale }] }]}>
          <TouchableOpacity
            style={[cnt.addBtn, goalReached && cnt.addBtnDone]}
            onPress={(e) => {
              e.stopPropagation?.();
              pulse();
              onAddCount(index);
            }}
            activeOpacity={0.85}
          >
            <Text style={[cnt.addTxt, goalReached && cnt.addTxtDone]}>
              {goalReached ? `+ Add more 🎉` : `+ Add ${addLabel}`}
            </Text>
          </TouchableOpacity>
        </Animated.View>
        <CheckBtn
          done={completed}
          onPress={(e) => {
            e.stopPropagation?.();
            onComplete(index);
          }}
        />
      </View>
    </TouchableOpacity>
  );
}

const cnt = StyleSheet.create({
  section: {
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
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
  addTxtDone: { color: "#15803D" },
});

// ─── FastingCard ──────────────────────────────────────────────
function FastingCard({ habit, index, onEdit }) {
  const { theme } = useTheme();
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
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          <Text style={cd.streak}>
            {habit.streak
              ? `🔥 ${habit.streak} day streak`
              : "Start your streak"}
          </Text>
          <ScheduleTag habit={habit} />
        </View>
        {completed ? <DoneBadge /> : <XpBadge amount={10} done={false} />}
      </View>

      <View style={fast.section}>
        {isActive ? (
          <>
            <Text style={fast.elapsed}>{fmt(elapsed)}</Text>
            <Text style={fast.goal}>/ {targetHours}h goal</Text>
            <View style={fast.barBg}>
              <View style={[fast.barFill, { width: `${progress * 100}%` }]} />
            </View>
          </>
        ) : (
          <Text style={fast.idle}>Not fasting yet today</Text>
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
          {isActive ? "⏹ Stop fasting" : "⏱ Start fasting"}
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
function LanguageHabitCard({ habit, index, onComplete, onEdit }) {
  const { theme } = useTheme();
  const completed = habit.lastCompletedDate === TODAY;
  const { scale, pulse } = usePulse(0.88);
  const lang = habit.params?.languageName;
  const minutes = habit.params?.minutes;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onEdit(habit, index)}
      style={[cd.base, { backgroundColor: theme.card }]}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <EmojiBox emoji={habit.emoji} />
        <View style={{ flex: 1 }}>
          <Text style={[cd.name, { color: theme.text }]}>{habit.name}</Text>
          {lang ? (
            <Text
              style={{
                fontSize: 13,
                color: "#7C3AED",
                fontWeight: "600",
                marginTop: 1,
              }}
            >
              🗣 {lang}
              {minutes ? `  ·  ${minutes} min/day` : ""}
            </Text>
          ) : minutes ? (
            <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 1 }}>
              {minutes} min/day
            </Text>
          ) : null}
          <Text style={cd.streak}>
            {habit.streak
              ? `🔥 ${habit.streak} day streak`
              : "Start your streak"}
          </Text>
        </View>
        <XpBadge amount={10} done={completed} />
        <View style={{ width: 10 }} />
        <CheckBtn
          done={completed}
          scale={scale}
          onPress={() => {
            pulse();
            onComplete(index);
          }}
        />
      </View>
    </TouchableOpacity>
  );
}

// ─── UndoSnackbar ─────────────────────────────────────────────
const ENCOURAGE = [
  "Keep it up! 💪",
  "You're crushing it! 🔥",
  "One step closer to your goal! 🎯",
  "Amazing work! ⭐",
  "Consistency is key! 🗝️",
  "You're on a roll! 🚀",
  "Great job, keep going! 💥",
  "Building better habits! 🌱",
];

function UndoSnackbar({ visible, habitName, onUndo }) {
  const translateY = useRef(new Animated.Value(-160)).current;
  const [msg, setMsg] = useState(ENCOURAGE[0]);

  useEffect(() => {
    if (visible)
      setMsg(ENCOURAGE[Math.floor(Math.random() * ENCOURAGE.length)]);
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
            <Text style={sn.undoTxt}>Undo</Text>
          </TouchableOpacity>
        </View>
        <Text style={sn.encourage}>{msg}</Text>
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
    shadowColor: "#000",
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
    habits,
    loading,
    completeHabit,
    uncompleteHabit,
    addCigarette,
    addWaterCup,
    addHabitCount,
    removeHabit,
    importHabits,
  } = useHabits();
  const { t } = useLanguage();
  const { user } = useAuth();
  const { isDark, theme } = useTheme();
  const {
    xp,
    level,
    rank,
    progress: xpProgress,
    xpToNext,
    addXP,
  } = useGamification();
  const { mood, setMood } = useMood();
  const [tipText, setTipText] = useState(null);
  const [undoState, setUndoState] = useState(null);
  const [moodCount, setMoodCount] = useState(0);
  const [achieveToast, setAchieveToast] = useState(null);
  const [noteHabit, setNoteHabit] = useState(null);

  const triggerAchievementCheck = async (latestXp) => {
    const { newlyEarned } = await checkAndSaveAchievements({
      habits,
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
      if (moods.length === 0) setMood(null);
    });
  };

  // Reload mood count every time screen comes into focus
  useFocusEffect(useCallback(loadMoodProgress, []));

  // Rating prompt — shown once after 7 days
  useEffect(() => { maybeShowRatingPrompt(); }, []);

  // Restore tip on mount if mood already set from storage
  useEffect(() => {
    if (mood !== null && tipText === null) {
      const tips = MOOD_TIPS[mood];
      setTipText(tips[Math.floor(Math.random() * tips.length)]);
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
  } = useWeeklyChallenge();
  const [showLevels, setShowLevels] = useState(false);
  const [showReorder, setShowReorder] = useState(false);

  const handleSaveOrder = async (newOrder) => {
    setShowReorder(false);
    await importHabits(newOrder);
  };

  const rawName = user?.identifier || "Friend";
  const baseName =
    rawName === "guest"
      ? "Friend"
      : rawName.includes("@")
        ? rawName.split("@")[0]
        : rawName;
  const userName = baseName.charAt(0).toUpperCase() + baseName.slice(1);

  const handleSelectMood = async (v) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); // ← NEW

    setMood(v);

    await saveMood(MOODS[v - 1], v);
    loadMoodProgress(); // ← NEW — refresh check-in count

    const tips = MOOD_TIPS[v];
    setTipText(tips[Math.floor(Math.random() * tips.length)]);
  };

  const showUndo = (id, name) => {
    setUndoState((prev) => {
      if (prev?.timeout) clearTimeout(prev.timeout);
      const timeout = setTimeout(() => setUndoState(null), 6000);
      return { id, name, timeout };
    });
  };

  const handleUndo = async () => {
    if (!undoState) return;
    clearTimeout(undoState.timeout);
    await uncompleteHabit(undoState.id);
    setUndoState(null);
  };

  const handleComplete = async (index) => {
    const h = habits[index];
    if (!h || h.lastCompletedDate === TODAY) return;
    const id = h?.id ?? index;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await completeHabit(id);
    let newXp = await addXP(10);
    markStreakToday();
    showUndo(id, h.name);
    if (completedToday + 1 === habits.length && habits.length > 0) {
      newXp = await addXP(50);
      markChallengeToday();
      Alert.alert("🎉 Combo Bonus!", "All habits completed! +50 XP earned!");
    }
    triggerAchievementCheck(newXp);
    setTimeout(() => setNoteHabit(h), 650);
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
      await addXP(10);
      markStreakToday();
      showUndo(id, h.name);
      if (completedToday + 1 === habits.length && habits.length > 0) {
        await addXP(50);
        markChallengeToday();
        Alert.alert("🎉 Combo Bonus!", "All habits completed! +50 XP earned!");
      }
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
      await addXP(10);
      markStreakToday();
      if (completedToday + 1 === habits.length && habits.length > 0) {
        await addXP(50);
        markChallengeToday();
        Alert.alert("🎉 Combo Bonus!", "All habits completed! +50 XP earned!");
      }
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

  const getInnerCard = (habit, index) => {
    if (isFinance(habit))
      return <FinanceCard habit={habit} index={index} onEdit={handleEdit} />;
    if (isWater(habit))
      return (
        <WaterCard
          habit={habit}
          index={index}
          onAddWater={handleAddWater}
          onEdit={handleEdit}
        />
      );
    if (isSmoking(habit))
      return (
        <SmokingCard
          habit={habit}
          index={index}
          onComplete={handleComplete}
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
          onEdit={handleEdit}
        />
      );
    if (isCountable(habit))
      return (
        <CountCard
          habit={habit}
          index={index}
          onComplete={handleComplete}
          onAddCount={handleAddCount}
          onEdit={handleEdit}
        />
      );
    return (
      <HabitCard
        habit={habit}
        index={index}
        onComplete={handleComplete}
        onEdit={handleEdit}
      />
    );
  };

  const renderCard = (habit, index) => (
    <SwipeableCard
      key={habit.name + index}
      habitId={habit.id ?? index}
      habitName={habit.name}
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
          onAddHabit={() => router.push("/(tabs)/habits")}
          onPressRank={() => setShowLevels(true)}
        />

        {/* MoodPicker now receives moodCount prop */}
        <MoodPicker
          mood={mood}
          onSelectMood={handleSelectMood}
          userName={userName}
          moodCount={moodCount}
        />

        {/* Cycle phase info — visible only when cycle tracker is connected */}
        <CyclePhaseCard />

        {/* Weekly habit summary */}
        <WeeklySummaryCard />

        {habits.length > 0 ? (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.section}>{t("habits_section")}</Text>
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
            {habits.map((habit, index) => renderCard(habit, index))}
          </>
        ) : (
          <View style={styles.empty}>
            <Image
              source={require("../../assets/images/character_excited.png")}
              style={styles.emptyImage}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>{t("no_habits_title")}</Text>
            <Text style={styles.emptySubtitle}>{t("no_habits_subtitle")}</Text>

            <View style={styles.emptyFeatures}>
              <View style={styles.emptyFeatureChip}>
                <Text style={styles.emptyFeatureEmoji}>🔥</Text>
                <Text style={styles.emptyFeatureText}>Build streaks</Text>
              </View>
              <View style={styles.emptyFeatureChip}>
                <Text style={styles.emptyFeatureEmoji}>📊</Text>
                <Text style={styles.emptyFeatureText}>Track progress</Text>
              </View>
              <View style={styles.emptyFeatureChip}>
                <Text style={styles.emptyFeatureEmoji}>😊</Text>
                <Text style={styles.emptyFeatureText}>Log moods</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => router.push("/(tabs)/habits")}
              activeOpacity={0.85}
            >
              <Text style={styles.emptyBtnText}>{t("add_first_habit")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 2-column grid: Weekly Challenge + Tip */}
        <View style={styles.grid}>
          <WeeklyChallengeCard
            thisWeekDone={thisWeekDone}
            target={weekTarget}
            challengeDates={challengeDates}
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
      <NoteModal
        visible={noteHabit !== null}
        habit={noteHabit}
        onClose={() => setNoteHabit(null)}
      />
      {achieveToast && (
        <View style={styles.achieveToast} pointerEvents="none">
          <Text style={styles.achieveToastEmoji}>{achieveToast.emoji}</Text>
          <View>
            <Text style={styles.achieveToastLabel}>Achievement unlocked!</Text>
            <Text style={styles.achieveToastName}>{achieveToast.name}</Text>
          </View>
        </View>
      )}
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
    color: "#9B72CF",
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
  achieveToast: {
    position: "absolute",
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: "#1C1028",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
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
    color: "#1C1028",
    textAlign: "center",
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#9B72CF",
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
});
