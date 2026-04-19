import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Circle, Defs, RadialGradient, Stop, Svg } from "react-native-svg";
import { useAuth } from "../context/authcontext";
import { useLanguage } from "../context/LanguageContext";
import { usePremium } from "../context/PremiumContext";
import {
  getMoods,
  getTodayMoods,
  removeMood,
  saveMood,
} from "../utils/moodStorage";

const { width: SW } = Dimensions.get("window");

// ─── Emoji config (score/type only — labels are translated inside component) ──
const EMOJI_META = [
  { emoji: "🤩", score: 5, type: "pos" },
  { emoji: "😊", score: 4, type: "pos" },
  { emoji: "🥰", score: 4, type: "pos" },
  { emoji: "😌", score: 3, type: "neu" },
  { emoji: "😐", score: 3, type: "neu" },
  { emoji: "😔", score: 2, type: "neg" },
  { emoji: "😰", score: 2, type: "neg" },
  { emoji: "😭", score: 2, type: "neg" },
  { emoji: "😤", score: 1, type: "neg" },
  { emoji: "😫", score: 1, type: "neg" },
];

function getEmojiMeta(emojiChar) {
  return (
    EMOJI_META.find((x) => x.emoji === emojiChar) || { score: 3, type: "neu" }
  );
}

// ─── Mood states ──────────────────────────────────────────────
const MOODS = {
  radiant: {
    emoji: "🤩",
    orb: ["#FFF176", "#FFAB40", "#FF6D00"],
    ring: "rgba(255,171,64,0.45)",
    glow: "#FF9800",
    bg1: "#1C0A00",
    bg2: "#2E1500",
  },
  blissful: {
    emoji: "😊",
    orb: ["#B9F6CA", "#69F0AE", "#00C853"],
    ring: "rgba(105,240,174,0.4)",
    glow: "#00C853",
    bg1: "#001A0A",
    bg2: "#002814",
  },
  loved: {
    emoji: "🥰",
    orb: ["#FCE4EC", "#F48FB1", "#E91E8C"],
    ring: "rgba(244,143,177,0.45)",
    glow: "#E91E8C",
    bg1: "#1A0011",
    bg2: "#2A001C",
  },
  peaceful: {
    emoji: "😌",
    orb: ["#E3F2FD", "#90CAF9", "#1E88E5"],
    ring: "rgba(144,202,249,0.4)",
    glow: "#1E88E5",
    bg1: "#000D1A",
    bg2: "#001830",
  },
  neutral: {
    emoji: "🌙",
    orb: ["#EDE7F6", "#B39DDB", "#673AB7"],
    ring: "rgba(179,157,219,0.4)",
    glow: "#7E57C2",
    bg1: "#100A1F",
    bg2: "#1A1035",
  },
  melancholy: {
    emoji: "😔",
    orb: ["#BBDEFB", "#64B5F6", "#1565C0"],
    ring: "rgba(100,181,246,0.4)",
    glow: "#1565C0",
    bg1: "#000A18",
    bg2: "#001228",
  },
  stormy: {
    emoji: "😫",
    orb: ["#D1C4E9", "#9575CD", "#4527A0"],
    ring: "rgba(149,117,205,0.4)",
    glow: "#4527A0",
    bg1: "#0A0818",
    bg2: "#110E28",
  },
};

// ─── Insight pools (translation keys) ────────────────────────
const MOOD_MESSAGES = {
  radiant:    ["mood_msg_radiant_0",    "mood_msg_radiant_1",    "mood_msg_radiant_2"],
  blissful:   ["mood_msg_blissful_0",   "mood_msg_blissful_1",   "mood_msg_blissful_2"],
  loved:      ["mood_msg_loved_0",      "mood_msg_loved_1",      "mood_msg_loved_2"],
  peaceful:   ["mood_msg_peaceful_0",   "mood_msg_peaceful_1",   "mood_msg_peaceful_2"],
  neutral:    ["mood_msg_neutral_0",    "mood_msg_neutral_1",    "mood_msg_neutral_2"],
  melancholy: ["mood_msg_melancholy_0", "mood_msg_melancholy_1", "mood_msg_melancholy_2"],
  stormy:     ["mood_msg_stormy_0",     "mood_msg_stormy_1",     "mood_msg_stormy_2"],
};

const ENERGY_TIPS = {
  radiant:    { icon: "🚀", key: "mood_tip_radiant" },
  blissful:   { icon: "🌸", key: "mood_tip_blissful" },
  loved:      { icon: "💕", key: "mood_tip_loved" },
  peaceful:   { icon: "🧘", key: "mood_tip_peaceful" },
  neutral:    { icon: "⚡", key: "mood_tip_neutral" },
  melancholy: { icon: "🌱", key: "mood_tip_melancholy" },
  stormy:     { icon: "🛡️", key: "mood_tip_stormy" },
};

function computeInsights(entries, moodKey, weekData, t) {
  const cards = [];
  const total = entries.length;
  const pool = MOOD_MESSAGES[moodKey] || MOOD_MESSAGES.neutral;
  const pick = total % pool.length;

  // Card 1 — Mood aura message
  cards.push({
    icon: "✦",
    title: t("mood_today_aura"),
    text: total === 0 ? t("mood_first_prompt") : t(pool[pick]),
    colors: ["#6D28D9", "#9333EA", "#C084FC"],
  });

  // Card 2 — Data pattern
  if (total >= 2) {
    const scores = entries.map((e) => e.value || getEmojiMeta(e.emoji).score);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const pos = entries.filter((e) => getEmojiMeta(e.emoji).type === "pos").length;
    const neg = entries.filter((e) => getEmojiMeta(e.emoji).type === "neg").length;
    const pct = Math.round((pos / total) * 100);
    let patternText = "";
    if (pct >= 70)
      patternText = t("mood_pattern_pos", { pct, avg: avg.toFixed(1) });
    else if (neg / total >= 0.6)
      patternText = t("mood_pattern_neg", { negPct: Math.round((neg / total) * 100), avg: avg.toFixed(1) });
    else
      patternText = t("mood_pattern_mixed", { total, avg: avg.toFixed(1) });
    cards.push({
      icon: "📊",
      title: t("mood_pattern"),
      text: patternText,
      colors: ["#1E3A5F", "#1D4ED8", "#3B82F6"],
    });
  }

  // Card 3 — Weekly streak
  const weekDates = Object.keys(weekData);
  const activeDays = weekDates.filter((d) => weekData[d] && weekData[d].count > 0).length;
  if (activeDays >= 2) {
    const allScores = weekDates.flatMap((d) =>
      (weekData[d] ? weekData[d].moods : []).map((em) => getEmojiMeta(em).score),
    );
    const weekAvg = allScores.length
      ? (allScores.reduce((a, b) => a + b, 0) / allScores.length).toFixed(1)
      : null;
    const streakText = weekAvg
      ? t("mood_streak_active", { days: activeDays, avg: weekAvg })
      : t("mood_streak_basic", { days: activeDays });
    cards.push({
      icon: "📅",
      title: t("mood_weekly_rhythm"),
      text: streakText,
      colors: ["#134E4A", "#0D9488", "#2DD4BF"],
    });
  }

  // Card 4 — Actionable tip
  const tip = ENERGY_TIPS[moodKey] || ENERGY_TIPS.neutral;
  cards.push({
    icon: tip.icon,
    title: t("mood_today_action"),
    text: t(tip.key),
    colors: ["#4A1D96", "#7C3AED", "#A78BFA"],
  });

  return cards;
}

// ─── Mood algorithm ───────────────────────────────────────────
function getMoodKey(entries) {
  if (!entries.length) return "neutral";
  const scores = entries.map((e) => e.value || getEmojiMeta(e.emoji).score);
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const n = entries.length;
  const pos =
    entries.filter((e) => getEmojiMeta(e.emoji).type === "pos").length / n;
  const neg =
    entries.filter((e) => getEmojiMeta(e.emoji).type === "neg").length / n;
  if (avg >= 4.8) return "radiant";
  if (avg >= 4.0 && pos >= 0.55) return "blissful";
  if (pos >= 0.5 && entries.some((e) => e.emoji === "🥰")) return "loved";
  if (avg >= 3.4) return "peaceful";
  if (avg >= 2.7) return "neutral";
  if (neg >= 0.55 && avg < 2.0) return "stormy";
  return "melancholy";
}

function getDominantEmoji(emojiArr) {
  if (!emojiArr || !emojiArr.length) return null;
  const c = {};
  emojiArr.forEach((e) => {
    c[e] = (c[e] || 0) + 1;
  });
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
}

// ─── Static stars (deterministic) ────────────────────────────
const STARS = Array.from({ length: 38 }, (_, i) => ({
  cx: ((i * 97 + 23) % (SW - 48)) + 8,
  cy: ((i * 137 + 41) % 220) + 10,
  r: ((i * 53) % 5) / 4 + 0.4,
  op: ((i * 71) % 55) / 100 + 0.25,
}));

// ─── Pulse Ring ───────────────────────────────────────────────
function PulseRing({ size, color, delay }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.loop(
        Animated.timing(anim, {
          toValue: 1,
          duration: 2200,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ),
    ]).start();
  }, []);

  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const opacity = anim.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0, 0.65, 0],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: color,
        transform: [{ scale }],
        opacity,
      }}
    />
  );
}

// ─── Mood Orb ─────────────────────────────────────────────────
function MoodOrb({ moodKey, topEmoji }) {
  const mood = MOODS[moodKey] || MOODS.neutral;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const emojiScale = useRef(new Animated.Value(1)).current;
  const prevKey = useRef(moodKey);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  useEffect(() => {
    if (prevKey.current !== moodKey) {
      prevKey.current = moodKey;
      Animated.sequence([
        Animated.timing(emojiScale, {
          toValue: 0.5,
          duration: 130,
          useNativeDriver: true,
        }),
        Animated.spring(emojiScale, {
          toValue: 1,
          friction: 4,
          tension: 120,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [moodKey]);

  const displayEmoji = topEmoji || mood.emoji;

  return (
    <Animated.View
      style={[styles.orbWrap, { transform: [{ translateY: floatAnim }] }]}
    >
      <PulseRing size={134} color={mood.ring} delay={0} />
      <PulseRing size={134} color={mood.ring} delay={700} />
      <PulseRing size={134} color={mood.ring} delay={1400} />

      {/* Glow blur layer */}
      <View
        style={[
          styles.orbGlow,
          { backgroundColor: mood.glow, shadowColor: mood.glow },
        ]}
      />

      {/* Orb sphere */}
      <View style={styles.orb}>
        <Svg width={134} height={134} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="og" cx="38%" cy="30%" r="70%">
              <Stop offset="0%" stopColor={mood.orb[0]} />
              <Stop offset="52%" stopColor={mood.orb[1]} />
              <Stop offset="100%" stopColor={mood.orb[2]} />
            </RadialGradient>
          </Defs>
          <Circle cx={67} cy={67} r={67} fill="url(#og)" />
          {/* Specular highlight */}
          <Circle cx={44} cy={38} r={22} fill="rgba(255,255,255,0.22)" />
          <Circle cx={37} cy={30} r={9} fill="rgba(255,255,255,0.42)" />
          {/* Subtle bottom reflection */}
          <Circle cx={67} cy={110} r={14} fill="rgba(255,255,255,0.07)" />
        </Svg>

        <Animated.Text
          style={[styles.orbEmoji, { transform: [{ scale: emojiScale }] }]}
        >
          {displayEmoji}
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

// ─── Main screen ──────────────────────────────────────────────

function getLast7() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return d.toISOString().split("T")[0];
  });
}

export default function MoodInsights() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { isPremium } = usePremium();
  const [todayEntries, setTodayEntries] = useState([]);
  const [weekData, setWeekData] = useState({});

  const EMOJIS = [
    { emoji: "🤩", label: t("mood_amazing"), score: 5, type: "pos" },
    { emoji: "😊", label: t("mood_good"), score: 4, type: "pos" },
    { emoji: "🥰", label: t("mood_loved"), score: 4, type: "pos" },
    { emoji: "😌", label: t("mood_calm"), score: 3, type: "neu" },
    { emoji: "😐", label: t("mood_meh"), score: 3, type: "neu" },
    { emoji: "😔", label: t("mood_sad"), score: 2, type: "neg" },
    { emoji: "😰", label: t("mood_anxious"), score: 2, type: "neg" },
    { emoji: "😭", label: t("mood_crying"), score: 2, type: "neg" },
    { emoji: "😤", label: t("mood_angry"), score: 1, type: "neg" },
    { emoji: "😫", label: t("mood_awful"), score: 1, type: "neg" },
  ];

  const load = useCallback(() => {
    async function fetchData() {
      const [today, all] = await Promise.all([getTodayMoods(), getMoods()]);
      setTodayEntries(today);
      setWeekData(all);
    }
    fetchData();
  }, []);

  useFocusEffect(load);

  const moodKey = useMemo(() => getMoodKey(todayEntries), [todayEntries]);
  const mood = MOODS[moodKey] || MOODS.neutral;
  const topEmoji = getDominantEmoji(todayEntries.map((e) => e.emoji));

  const avgScore = todayEntries.length
    ? (
        todayEntries
          .map((e) => e.value || getEmojiMeta(e.emoji).score)
          .reduce((a, b) => a + b, 0) / todayEntries.length
      ).toFixed(1)
    : null;

  const counts = {};
  todayEntries.forEach((e) => {
    counts[e.emoji] = (counts[e.emoji] || 0) + 1;
  });

  const last7 = getLast7();
  const todayStr = new Date().toISOString().split("T")[0];

  const insightCards = useMemo(
    () => computeInsights(todayEntries, moodKey, weekData, t),
    [todayEntries, moodKey, weekData, t],
  );

  const handleEmoji = async (item) => {
    const saved = await saveMood(item.emoji, item.score, user?.uid, isPremium);
    if (saved === false) {
      Alert.alert(t("mood_limit_title"), t("mood_limit_msg"));
      return;
    }
    load();
  };

  const handleRemove = async (item) => {
    await removeMood(item.emoji, user?.uid);
    load();
  };

  const dateLabel = (() => {
    const s = new Date().toLocaleDateString(language, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    return s.charAt(0).toUpperCase() + s.slice(1);
  })();

  // Pill width: 5 per row, gap 10, page padding 16*2
  const pillW = Math.floor((SW - 32 - 10 * 4) / 5);

  return (
    <LinearGradient
      colors={["#EDE9FE", "#F3E8FF", "#FCE7F3", "#FFF1F5"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradientBg}
    >
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header ── */}
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        <View style={styles.planetBadge}>
          <Text style={styles.planetBadgeTxt}>
            🪐 {t("mood_universe_title")}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <Text style={styles.dateLabel}>{dateLabel}</Text>
      <Text style={styles.heroQuestion}>{t("mood_main_question")}</Text>

      {/* ── Aura Card ── */}
      <View style={styles.auraCard}>
        <LinearGradient
          colors={[mood.bg1, mood.bg2, mood.bg1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Stars */}
        <Svg
          style={[StyleSheet.absoluteFill, { opacity: 0.9 }]}
          width={SW - 32}
          height={320}
        >
          {STARS.map((s, i) => (
            <Circle
              key={i}
              cx={s.cx}
              cy={s.cy}
              r={s.r}
              fill="white"
              opacity={s.op}
            />
          ))}
        </Svg>

        {/* Orb */}
        <MoodOrb moodKey={moodKey} topEmoji={topEmoji} />

        {/* Mood text */}
        <Text style={styles.moodLabel}>{t("mood_label_" + moodKey)}</Text>
        <Text style={styles.moodSubtitle}>{t("mood_subtitle_" + moodKey)}</Text>

        {/* Stats pills */}
        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statVal}>{todayEntries.length}</Text>
            <Text style={styles.statKey}>{t("mood_stat_entries")}</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statVal}>{avgScore || "—"}</Text>
            <Text style={styles.statKey}>{t("mood_stat_avg")}</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={[styles.statVal, { fontSize: 22 }]}>
              {topEmoji || "—"}
            </Text>
            <Text style={styles.statKey}>{t("mood_stat_top")}</Text>
          </View>
        </View>
      </View>

      {/* ── Emoji Picker ── */}
      <Text style={styles.sectionTitle}>{t("mood_feeling_question")}</Text>
      <View style={styles.emojiGrid}>
        {EMOJIS.map((item) => {
          const count = counts[item.emoji] || 0;
          const active = count > 0;
          return (
            <Pressable
              key={item.emoji}
              onPress={() => handleEmoji(item)}
              onLongPress={() => count > 0 && handleRemove(item)}
              delayLongPress={400}
              style={({ pressed }) => [
                styles.pill,
                { width: pillW },
                active && styles.pillActive,
                pressed && styles.pillPressed,
              ]}
            >
              {active && (
                <LinearGradient
                  colors={["#9333EA", "#C084FC"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              )}
              <Text style={styles.pillEmoji}>{item.emoji}</Text>
              <Text
                style={[styles.pillLabel, active && styles.pillLabelActive]}
              >
                {item.label}
              </Text>
              {count > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeTxt}>{count}</Text>
                </View>
              )}
              {active && (
                <Text style={styles.pillHint}>{t("mood_hold_to_undo")}</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* ── Today's Log ── */}
      {todayEntries.length > 0 && (
        <>
          <View style={styles.logHeaderRow}>
            <Text style={styles.sectionTitle}>{t("mood_today_log")}</Text>
            <Text style={styles.logCount}>{todayEntries.length} {todayEntries.length === 1 ? t("mood_stat_entries").toLowerCase().replace(/s$/, "") : t("mood_stat_entries").toLowerCase()}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.logStrip}
          >
            {[...todayEntries].reverse().map((entry, i) => {
              const d = new Date(entry.timestamp);
              const timeStr = d.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
              return (
                <View key={i} style={styles.logChip}>
                  <Text style={styles.logChipEmoji}>{entry.emoji}</Text>
                  <Text style={styles.logChipTime}>{timeStr}</Text>
                </View>
              );
            })}
          </ScrollView>
        </>
      )}

      {/* ── Week Strip ── */}
      <Text style={styles.sectionTitle}>{t("mood_this_week")}</Text>
      <View style={styles.weekCard}>
        {last7.map((dateStr) => {
          const dayData = weekData[dateStr];
          const emojis = dayData ? dayData.moods : [];
          const dom = getDominantEmoji(emojis);
          const isToday = dateStr === todayStr;
          const d = new Date(dateStr + "T00:00:00");
          const dayName = d.toLocaleDateString(language, { weekday: "short" });
          const dayNum = d.getDate();
          const type = dom ? getEmojiMeta(dom).type : null;
          const dotColor =
            type === "pos"
              ? "#A78BFA"
              : type === "neg"
                ? "#F472B6"
                : type === "neu"
                  ? "#60A5FA"
                  : "rgba(180,160,220,0.18)";

          return (
            <View key={dateStr} style={styles.dayCol}>
              <Text style={[styles.dayName, isToday && styles.dayNameToday]}>
                {dayName}
              </Text>
              <View
                style={[
                  styles.dayDot,
                  { backgroundColor: dotColor },
                  isToday && styles.dayDotToday,
                ]}
              >
                {dom ? (
                  <Text style={styles.dayEmoji}>{dom}</Text>
                ) : (
                  <View style={styles.dayEmpty} />
                )}
              </View>
              <Text style={[styles.dayNum, isToday && styles.dayNumToday]}>
                {dayNum}
              </Text>
            </View>
          );
        })}
      </View>

      {/* ── Insight Cards ── */}
      <Text style={styles.sectionTitle}>{t("mood_insights")}</Text>
      {insightCards.map((card, i) => (
        <LinearGradient
          key={i}
          colors={card.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.insightCard}
        >
          <Text style={styles.insightEye}>
            {card.icon} {card.title}
          </Text>
          <Text style={styles.insightTxt}>{card.text}</Text>
        </LinearGradient>
      ))}

      {/* ── 30-Day Mood History ── */}
      <View style={styles.historyTitleRow}>
        <View style={styles.historyTitleAccent} />
        <Text style={styles.historyTitleTxt}>{t("mood_history_title")}</Text>
      </View>
      <View style={styles.historyCard}>
        {(() => {
          const today = new Date();
          const toLocalKey = (d) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

          const days = [];
          for (let i = 29; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            days.push({ key: toLocalKey(d), date: d });
          }

          const hasAny = days.some((d) => weekData[d.key]);
          if (!hasAny) {
            return <Text style={styles.historyEmpty}>{t("mood_history_empty")}</Text>;
          }

          // Align first day to correct weekday column (Mon=0)
          const firstDow = days[0].date.getDay();
          const offset = firstDow === 0 ? 6 : firstDow - 1;
          const cells = [...Array(offset).fill(null), ...days];
          // Pad last row to 7
          while (cells.length % 7 !== 0) cells.push(null);
          const weeks = [];
          for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

          return (
            <View style={{ gap: 6 }}>
              {/* Day labels */}
              <View style={styles.historyDayLabels}>
                {["M","T","W","T","F","S","S"].map((l, i) => (
                  <Text key={i} style={styles.historyDayLabel}>{l}</Text>
                ))}
              </View>

              {weeks.map((week, wi) => {
                // Show month label when a new month starts in this row
                const firstReal = week.find((c) => c !== null);
                const hasNewMonth = week.some((c) => c && c.date.getDate() === 1);
                const monthLabel = (hasNewMonth || (wi === 0 && firstReal))
                  ? firstReal?.date.toLocaleDateString(language, { month: "long" })
                  : null;

                return (
                  <View key={wi}>
                    {monthLabel && (
                      <Text style={styles.historyMonthLabel}>{monthLabel}</Text>
                    )}
                    <View style={styles.historyWeekRow}>
                      {week.map((cell, ci) => {
                        if (!cell) return <View key={`e-${wi}-${ci}`} style={styles.historyCell} />;
                        const { key, date } = cell;
                        const dayData = weekData[key];
                        const dom = dayData ? getDominantEmoji(dayData.moods) : null;
                        const type = dom ? getEmojiMeta(dom).type : null;
                        const isToday = key === toLocalKey(today);

                        const bg = !dom
                          ? "rgba(180,160,220,0.10)"
                          : type === "pos" ? "rgba(167,139,250,0.28)"
                          : type === "neg" ? "rgba(244,114,182,0.25)"
                          : "rgba(96,165,250,0.22)";

                        return (
                          <View
                            key={key}
                            style={[
                              styles.historyCell,
                              { backgroundColor: bg },
                              isToday && styles.historyCellToday,
                            ]}
                          >
                            <Text style={styles.historyCellDay}>{date.getDate()}</Text>
                            {dom && <Text style={styles.historyCellEmoji}>{dom}</Text>}
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })}

              {/* Legend */}
              <View style={styles.historyLegend}>
                {[
                  { color: "rgba(167,139,250,0.35)", label: t("mood_legend_pos") },
                  { color: "rgba(96,165,250,0.30)", label: t("mood_legend_neu") },
                  { color: "rgba(244,114,182,0.30)", label: t("mood_legend_neg") },
                  { color: "rgba(180,160,220,0.12)", label: t("mood_legend_empty") },
                ].map(({ color, label }) => (
                  <View key={label} style={styles.historyLegendItem}>
                    <View style={[styles.historyLegendDot, { backgroundColor: color }]} />
                    <Text style={styles.historyLegendTxt}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })()}
      </View>
    </ScrollView>
    </LinearGradient>
  );
}

// ─── Styles ───────────────────────────────────────────────────
const styles = StyleSheet.create({
  gradientBg: { flex: 1 },
  scroll: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 16, gap: 14 },

  // ── Top nav row
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#EDE8FA",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: {
    fontSize: 26,
    color: "#7C3AED",
    lineHeight: 30,
    marginTop: -2,
  },
  planetBadge: {
    backgroundColor: "#1A082E",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  planetBadgeTxt: {
    fontSize: 13,
    fontWeight: "700",
    color: "#E9D5FF",
    letterSpacing: 0.3,
  },

  dateLabel: {
    fontSize: 13,
    color: "#9D78C0",
    fontWeight: "500",
    letterSpacing: 0.3,
    marginTop: 4,
  },
  heroQuestion: {
    fontSize: 30,
    fontWeight: "800",
    color: "#1A082E",
    letterSpacing: -0.6,
    lineHeight: 38,
    marginTop: 2,
  },

  // ── Aura card
  auraCard: {
    borderRadius: 28,
    overflow: "hidden",
    alignItems: "center",
    paddingTop: 36,
    paddingBottom: 24,
    paddingHorizontal: 20,
    gap: 10,
    shadowColor: "#6D28D9",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.38,
    shadowRadius: 28,
    elevation: 18,
  },
  moodLabel: {
    fontSize: 28,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.3,
    marginTop: 6,
  },
  moodSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.58)",
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    width: "100%",
    justifyContent: "center",
  },
  statPill: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 14,
    paddingVertical: 10,
    gap: 3,
  },
  statVal: { fontSize: 20, fontWeight: "700", color: "#FFFFFF" },
  statKey: {
    fontSize: 10,
    color: "rgba(255,255,255,0.45)",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },

  // ── Orb
  orbWrap: {
    width: 200,
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
  orbGlow: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    opacity: 0.28,
    shadowOpacity: 0.9,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  orb: {
    width: 134,
    height: 134,
    borderRadius: 67,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  orbEmoji: {
    fontSize: 54,
    includeFontPadding: false,
    lineHeight: 60,
    textAlign: "center",
  },

  // ── Section title
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1A082E",
    letterSpacing: -0.2,
  },

  // ── 30-day history title
  historyTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 2,
  },
  historyTitleAccent: {
    width: 4,
    height: 20,
    borderRadius: 2,
    backgroundColor: "#7C3AED",
  },
  historyTitleTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "#7C3AED",
    letterSpacing: 0.2,
    textTransform: "uppercase",
  },

  // ── Emoji grid
  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  pill: {
    paddingVertical: 11,
    paddingHorizontal: 4,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    alignItems: "center",
    gap: 3,
    overflow: "hidden",
    shadowColor: "#9333EA",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  pillActive: {
    shadowOpacity: 0.32,
    shadowRadius: 14,
    elevation: 7,
  },
  pillPressed: { opacity: 0.82 },
  pillEmoji: { fontSize: 26 },
  pillLabel: {
    fontSize: 9,
    fontWeight: "600",
    color: "#9878B8",
    textAlign: "center",
  },
  pillLabelActive: { color: "rgba(255,255,255,0.9)" },
  pillHint: {
    fontSize: 7,
    color: "rgba(255,255,255,0.5)",
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  badge: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#F472B6",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeTxt: { fontSize: 8, fontWeight: "800", color: "#FFF" },

  // ── Today's log strip
  logHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logCount: {
    fontSize: 12,
    fontWeight: "600",
    color: "#B09AD8",
  },
  logStrip: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  logChip: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 3,
    shadowColor: "#9333EA",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  logChipEmoji: { fontSize: 22 },
  logChipTime: {
    fontSize: 10,
    fontWeight: "600",
    color: "#9878B8",
  },
  weekCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 14,
    shadowColor: "#9333EA",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 5,
  },
  dayCol: { alignItems: "center", gap: 6 },
  dayName: {
    fontSize: 9,
    fontWeight: "700",
    color: "#C4B0DC",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  dayNameToday: { color: "#9333EA" },
  dayDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dayDotToday: {
    borderWidth: 2,
    borderColor: "#9333EA",
  },
  dayEmoji: { fontSize: 18 },
  dayEmpty: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(180,160,220,0.4)",
  },
  dayNum: { fontSize: 10, fontWeight: "600", color: "#B0A0C8" },
  dayNumToday: { color: "#9333EA", fontWeight: "700" },

  // ── Insight
  insightCard: {
    borderRadius: 22,
    padding: 20,
    gap: 8,
    shadowColor: "#6D28D9",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 10,
  },
  insightEye: {
    fontSize: 11,
    fontWeight: "700",
    color: "rgba(255,255,255,0.65)",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  insightTxt: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 23,
  },
  historyCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  historyDayLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  historyDayLabel: {
    width: 36,
    textAlign: "center",
    fontSize: 10,
    fontWeight: "700",
    color: "#A78BFA",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  historyWeekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  historyMonthLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#7C3AED",
    marginBottom: 4,
    marginTop: 2,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  historyCell: {
    width: 36,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 2,
  },
  historyCellToday: {
    borderWidth: 2,
    borderColor: "#7C3AED",
  },
  historyCellEmoji: {
    fontSize: 16,
    lineHeight: 18,
  },
  historyCellDay: {
    fontSize: 10,
    color: "rgba(180,160,220,0.6)",
    fontWeight: "700",
    lineHeight: 12,
  },
  historyLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
    justifyContent: "center",
  },
  historyLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  historyLegendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  historyLegendTxt: {
    fontSize: 10,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  historyEmpty: {
    fontSize: 13,
    color: "#aaa",
    textAlign: "center",
    paddingVertical: 12,
  },
});
