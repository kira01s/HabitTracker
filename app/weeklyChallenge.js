import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  getWeekDates,
  useWeeklyChallenge,
} from "../components/home/useWeeklyChallenge";
import { useLanguage } from "../context/LanguageContext";
import { useFontFamily } from "../constants/fonts";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

const CAT_META = {
  health: { gradient: ["#10B981", "#059669"], accent: "#059669" },
  personal: { gradient: ["#7C3AED", "#6D28D9"], accent: "#7C3AED" },
  productivity: { gradient: ["#D97706", "#B45309"], accent: "#D97706" },
};

const DIFFICULTY_MAP = {
  hydration:        { level: 1, mins: 2 },
  walk:             { level: 1, mins: 20 },
  sleep:            { level: 2, mins: 0 },
  mindful_eating:   { level: 1, mins: 0 },
  no_sugar:         { level: 2, mins: 0 },
  gratitude:        { level: 1, mins: 5 },
  reading:          { level: 1, mins: 20 },
  learn:            { level: 1, mins: 10 },
  journal:          { level: 1, mins: 10 },
  meditation:       { level: 1, mins: 5 },
  morning:          { level: 2, mins: 15 },
  digital:          { level: 2, mins: 0 },
  planning:         { level: 1, mins: 5 },
  no_procrastinate: { level: 3, mins: 0 },
  workout:          { level: 3, mins: 30 },
  stretching:       { level: 1, mins: 10 },
  no_meat:          { level: 2, mins: 0 },
  no_alcohol:       { level: 2, mins: 0 },
  steps:            { level: 2, mins: 0 },
  sleep_11pm:       { level: 1, mins: 0 },
  new_recipes:      { level: 2, mins: 30 },
  affirmations:     { level: 1, mins: 5 },
  compliment:       { level: 1, mins: 2 },
  connect:          { level: 1, mins: 5 },
  creative:         { level: 1, mins: 10 },
  quality_time:     { level: 1, mins: 15 },
  audiobooks:       { level: 1, mins: 20 },
  no_spending:      { level: 3, mins: 0 },
  wake_early:       { level: 3, mins: 0 },
  bring_lunch:      { level: 2, mins: 20 },
  track_spending:   { level: 1, mins: 5 },
  clean_daily:      { level: 1, mins: 15 },
  no_phone_bed:     { level: 2, mins: 0 },
  meal_prep:        { level: 2, mins: 45 },
};
const DIFF_LABEL = { 1: "Easy", 2: "Medium", 3: "Hard" };
const DIFF_COLOR = { 1: "#10B981", 2: "#D97706", 3: "#EF4444" };

// ─── LimitToast ───────────────────────────────────────────────────────────────
function LimitToast({ visible, message }) {
  const opacity = useRef(new Animated.Value(0)).current;

  useCallback(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible])();

  if (!visible) return null;
  return (
    <View style={lt.wrap} pointerEvents="none">
      <View style={lt.toast}>
        <Ionicons name="alert-circle" size={16} color="#fff" />
        <Text style={lt.txt}>{message}</Text>
      </View>
    </View>
  );
}
const lt = StyleSheet.create({
  wrap: {
    position: "absolute",
    bottom: 90,
    left: 20,
    right: 20,
    zIndex: 99,
    alignItems: "center",
  },
  toast: {
    backgroundColor: "#1F2937",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  txt: { color: "#fff", fontSize: 13, fontWeight: "600", flex: 1 },
});

// ─── NewWeekModal ─────────────────────────────────────────────────────────────
function NewWeekModal({ weekPrompt, onContinue, onFresh, t }) {
  if (!weekPrompt) return null;
  return (
    <Modal transparent animationType="fade" visible={!!weekPrompt}>
      <View style={nw.backdrop}>
        <View style={nw.sheet}>
          <Text style={nw.emoji}>🎉</Text>
          <Text style={nw.title}>{t("wc_new_week_title")}</Text>
          <Text style={nw.sub}>{t("wc_new_week_sub")}</Text>

          {/* Previous challenges preview */}
          <View style={nw.prevList}>
            {(weekPrompt.prevChallenges || []).filter(ch => ch && ch?.id).map((ch) => {
              const accent = (CAT_META[ch.cat] || CAT_META.personal).accent;
              return (
                <View
                  key={ch?.id}
                  style={[nw.prevRow, { borderLeftColor: accent }]}
                >
                  <Text style={nw.prevEmoji}>{ch.emoji}</Text>
                  <Text style={nw.prevTitle}>{ch.title}</Text>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            style={nw.btnPrimary}
            onPress={onContinue}
            activeOpacity={0.85}
          >
            <Ionicons name="refresh" size={18} color="#fff" />
            <Text style={nw.btnPrimaryTxt}>{t("wc_continue")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={nw.btnSecondary}
            onPress={onFresh}
            activeOpacity={0.85}
          >
            <Text style={nw.btnSecondaryTxt}>{t("wc_start_fresh")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
const nw = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 28,
    paddingBottom: 40,
    alignItems: "center",
  },
  emoji: { fontSize: 44, marginBottom: 12 },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1F2937",
    marginBottom: 8,
    textAlign: "center",
  },
  sub: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  prevList: { width: "100%", gap: 8, marginBottom: 24 },
  prevRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 12,
    borderLeftWidth: 4,
  },
  prevEmoji: { fontSize: 20 },
  prevTitle: { fontSize: 14, fontWeight: "600", color: "#1F2937", flex: 1 },
  btnPrimary: {
    width: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  btnPrimaryTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
  btnSecondary: { width: "100%", paddingVertical: 12, alignItems: "center" },
  btnSecondaryTxt: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
});

// ─── ConfirmRemoveModal ───────────────────────────────────────────────────────
function ConfirmRemoveModal({ challenge, daysProgress, onConfirm, onCancel, t }) {
  if (!challenge) return null;
  const cat = CAT_META[challenge.cat] || CAT_META.personal;
  return (
    <Modal transparent animationType="slide" visible={!!challenge}>
      <View style={cr.backdrop}>
        <View style={cr.sheet}>
          <View style={[cr.iconWrap, { backgroundColor: cat.accent + "20" }]}>
            <Text style={{ fontSize: 36 }}>{challenge.emoji}</Text>
          </View>
          <Text style={cr.title}>{t("wc_remove_confirm_title")}</Text>
          <Text style={cr.sub}>{t("wc_remove_confirm_sub", { n: daysProgress })}</Text>
          <TouchableOpacity style={cr.btnRemove} onPress={onConfirm} activeOpacity={0.85}>
            <Ionicons name="trash-outline" size={18} color="#fff" />
            <Text style={cr.btnRemoveTxt}>{t("wc_remove_confirm_btn")}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={cr.btnCancel} onPress={onCancel} activeOpacity={0.85}>
            <Text style={cr.btnCancelTxt}>{t("cancel")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
const cr = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 28,
    paddingBottom: 40,
    alignItems: "center",
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 20, fontWeight: "800", color: "#1F2937", marginBottom: 8, textAlign: "center" },
  sub: { fontSize: 14, color: "#6B7280", textAlign: "center", lineHeight: 20, marginBottom: 24 },
  btnRemove: {
    width: "100%",
    backgroundColor: "#EF4444",
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  btnRemoveTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
  btnCancel: { width: "100%", paddingVertical: 12, alignItems: "center" },
  btnCancelTxt: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
});

// ─── TrackerCard ──────────────────────────────────────────────────────────────
function TrackerCard({ challenge, doneDates, onMarkToday, onUnmarkToday, onRemove, reminder, onReminder }) {
  const { t } = useLanguage();
  const { bold, semi } = useFontFamily();
  const weekDays = getWeekDates();
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const doneSet = new Set(doneDates);
  const doneToday = doneSet.has(todayISO);
  const daysCount = doneDates.length;
  const weekComplete = daysCount >= 7;

  const cat = CAT_META[challenge.cat] || CAT_META.personal;
  const btnScale = useRef(new Animated.Value(1)).current;
  const barWidth = useRef(new Animated.Value(daysCount / 7)).current;
  const [justMarked, setJustMarked] = useState(false);

  // Reset justMarked if a new day starts without doneToday being set
  useEffect(() => {
    if (!doneToday) setJustMarked(false);
  }, [doneToday]);

  const handleMark = useCallback(() => {
    if (doneToday || justMarked) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.sequence([
      Animated.timing(btnScale, { toValue: 0.93, duration: 90, useNativeDriver: true }),
      Animated.timing(btnScale, { toValue: 1.04, duration: 120, useNativeDriver: true }),
      Animated.timing(btnScale, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
    Animated.timing(barWidth, {
      toValue: Math.min((daysCount + 1) / 7, 1),
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    setJustMarked(true);
    onMarkToday();
  }, [doneToday, justMarked, daysCount, onMarkToday]);

  const handleUnmark = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setJustMarked(false);
    const targetDays = doneToday ? daysCount - 1 : daysCount;
    Animated.timing(barWidth, {
      toValue: Math.max(targetDays / 7, 0),
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    onUnmarkToday();
  }, [daysCount, doneToday, onUnmarkToday]);

  const markedNow = doneToday || justMarked;
  const displayDays = markedNow
    ? Math.min(daysCount + (justMarked && !doneToday ? 1 : 0), 7)
    : daysCount;

  return (
    <View style={tc.card}>
      <LinearGradient colors={cat.gradient} style={tc.gradHeader}>
        <View style={tc.headerTop}>
          <View style={tc.catBadge}>
            <Text style={tc.catBadgeTxt}>{challenge.cat.toUpperCase()}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            {weekComplete && <Text style={tc.completeTxt}>🏆</Text>}
            <TouchableOpacity onPress={onReminder} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons
                name={reminder ? "notifications" : "notifications-outline"}
                size={18}
                color={reminder ? "#fff" : "rgba(255,255,255,0.6)"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onRemove}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>
          </View>
        </View>
        <View style={tc.headerBody}>
          <View style={tc.emojiWrap}>
            <Text style={tc.emoji}>{challenge.emoji}</Text>
          </View>
          <View style={tc.headerText}>
            <Text style={[tc.challengeTitle, { fontFamily: bold }]}>{challenge.title}</Text>
            <Text style={[tc.challengeDesc, { fontFamily: semi }]} numberOfLines={2}>{challenge.desc}</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={tc.body}>
        <View style={tc.dotsRow}>
          {weekDays.map((d, i) => {
            const active = doneSet.has(d) || (justMarked && d === todayISO);
            const isToday = d === todayISO;
            return (
              <View key={i} style={tc.dotCol}>
                <View
                  style={[
                    tc.dot,
                    active && [tc.dotActive, { backgroundColor: cat.accent }],
                    isToday &&
                      !active && [tc.dotToday, { borderColor: cat.accent }],
                  ]}
                >
                  {active && (
                    <Ionicons name="checkmark" size={11} color="#fff" />
                  )}
                  {isToday && !active && (
                    <View
                      style={[tc.todayInner, { backgroundColor: cat.accent }]}
                    />
                  )}
                </View>
                <Text
                  style={[
                    tc.dotLabel,
                    active && { color: cat.accent, fontWeight: "700" },
                  ]}
                >
                  {DAY_LETTERS[i]}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={tc.progressTrack}>
          <Animated.View
            style={[
              tc.progressFill,
              { backgroundColor: cat.accent },
              {
                width: barWidth.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0%", "100%"],
                }),
              },
            ]}
          />
        </View>
        <Text style={[tc.progressLabel, { color: cat.accent }]}>
          {t("wc_days_done", { n: displayDays })}
        </Text>

        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity
            style={[
              tc.markBtn,
              markedNow ? tc.markBtnDone : { backgroundColor: cat.accent },
            ]}
            onPress={handleMark}
            activeOpacity={0.85}
            disabled={markedNow}
          >
            <Ionicons
              name={markedNow ? "checkmark-circle" : "checkmark-circle-outline"}
              size={17}
              color={markedNow ? "#059669" : "#fff"}
            />
            <Text style={[tc.markBtnTxt, markedNow && tc.markBtnTxtDone]}>
              {markedNow ? t("wc_done_today") : t("wc_mark_done")}
            </Text>
          </TouchableOpacity>
        </Animated.View>
        {markedNow && (
          <TouchableOpacity onPress={handleUnmark} style={tc.undoBtn} activeOpacity={0.7}>
            <Ionicons name="arrow-undo-outline" size={12} color="#9CA3AF" />
            <Text style={tc.undoTxt}>{t("wc_undo_done")}</Text>
          </TouchableOpacity>
        )}
        <Text style={tc.xpTxt}>
          ⚡ {t("wc_xp_earned", { n: displayDays * 50 })}
        </Text>
      </View>
    </View>
  );
}
const tc = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 10,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    backgroundColor: "#fff",
  },
  gradHeader: { padding: 12, paddingBottom: 14 },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  headerBody: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerText: { flex: 1 },
  catBadge: {
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  catBadgeTxt: {
    fontSize: 9,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 1,
  },
  completeTxt: { fontSize: 14 },
  emojiWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  emoji: { fontSize: 22 },
  challengeTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 3,
    letterSpacing: 0.1,
  },
  challengeDesc: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    lineHeight: 16,
  },
  body: { padding: 12 },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  dotCol: { alignItems: "center", gap: 3 },
  dot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  dotActive: {},
  dotToday: { borderWidth: 2, backgroundColor: "transparent" },
  todayInner: { width: 6, height: 6, borderRadius: 3 },
  dotLabel: { fontSize: 9, color: "#9CA3AF", fontWeight: "600" },
  progressTrack: {
    height: 6,
    backgroundColor: "#F3F4F6",
    borderRadius: 3,
    overflow: "hidden",
    marginBottom: 4,
  },
  progressFill: { height: "100%", borderRadius: 3 },
  progressLabel: {
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 10,
    textAlign: "right",
  },
  markBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  markBtnDone: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1.5,
    borderColor: "#6EE7B7",
  },
  markBtnTxt: { fontSize: 14, fontWeight: "700", color: "#fff" },
  markBtnTxtDone: { color: "#059669" },
  undoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 6,
    marginBottom: 4,
  },
  undoTxt: { fontSize: 12, color: "#9CA3AF", fontWeight: "500" },
  xpTxt: {
    fontSize: 11,
    fontWeight: "700",
    color: "#F59E0B",
    textAlign: "center",
  },
});

// ─── NoChallengeCard ──────────────────────────────────────────────────────────
function NoChallengeCard({ t }) {
  return (
    <View style={nc.card}>
      <Text style={nc.emoji}>🎯</Text>
      <Text style={nc.title}>{t("wc_no_challenge_title")}</Text>
      <Text style={nc.sub}>{t("wc_no_challenge_sub")}</Text>
      <Ionicons
        name="arrow-down"
        size={20}
        color="#7C3AED"
        style={{ marginTop: 12 }}
      />
    </View>
  );
}
const nc = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "#E9D5FF",
    borderStyle: "dashed",
  },
  emoji: { fontSize: 44, marginBottom: 10 },
  title: { fontSize: 17, fontWeight: "700", color: "#1F2937", marginBottom: 6 },
  sub: { fontSize: 13, color: "#6B7280", textAlign: "center", lineHeight: 19 },
});

// ─── HistorySection ───────────────────────────────────────────────────────────
function HistorySection({ history, t }) {
  if (!history || history.length === 0)
    return (
      <View style={hs.empty}>
        <Text style={hs.emptyTxt}>{t("wc_history_empty")}</Text>
      </View>
    );

  const totalPossible = history.reduce((s, e) => s + (e.challenges || []).filter(c => c && c?.id).length * 7, 0);
  const totalDone = history.reduce((s, e) => s + (e.challenges || []).filter(c => c && c?.id).reduce((a, c) => a + (c.daysCompleted || 0), 0), 0);
  const avgPct = totalPossible > 0 ? Math.round((totalDone / totalPossible) * 100) : 0;

  return (
    <View style={hs.wrap}>
      <View style={hs.rateBanner}>
        <Text style={hs.rateEmoji}>📊</Text>
        <Text style={hs.rateTxt}>{t("wc_completion_rate", { n: avgPct })}</Text>
        <Text style={hs.ratePct}>{avgPct}%</Text>
      </View>
      {history.filter(e => e && e.weekStart).map((entry, i) => {
        const from = entry.weekStart?.slice(5).replace("-", "/");
        const to = entry.weekEnd?.slice(5).replace("-", "/");
        return (
          <View key={i} style={hs.entry}>
            <Text style={hs.weekLabel}>
              {from} – {to}
            </Text>
            {(entry.challenges || []).filter(ch => ch && ch?.id).map((ch) => {
              const accent = (CAT_META[ch.cat] || CAT_META.personal).accent;
              const pct = ch.daysCompleted / 7;
              const complete = ch.daysCompleted >= 7;
              return (
                <View key={ch?.id} style={hs.row}>
                  <Text style={hs.rowEmoji}>{ch.emoji}</Text>
                  <View style={hs.rowMid}>
                    <Text style={hs.rowTitle}>{ch.title}</Text>
                    <View style={hs.barTrack}>
                      <View
                        style={[
                          hs.barFill,
                          {
                            width: `${Math.round(pct * 100)}%`,
                            backgroundColor: accent,
                          },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={hs.rowRight}>
                    <Text style={[hs.rowDays, { color: accent }]}>
                      {t("wc_history_days", { n: ch.daysCompleted })}
                    </Text>
                    {complete && <Text style={hs.trophy}>🏆</Text>}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
const hs = StyleSheet.create({
  wrap: { gap: 12, marginBottom: 20 },
  empty: { alignItems: "center", paddingVertical: 20 },
  emptyTxt: { fontSize: 13, color: "#9CA3AF" },
  entry: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  weekLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  rowEmoji: { fontSize: 20 },
  rowMid: { flex: 1 },
  rowTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1F2937",
    marginBottom: 4,
  },
  barTrack: {
    height: 5,
    backgroundColor: "#F3F4F6",
    borderRadius: 3,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 3 },
  rowRight: { alignItems: "flex-end", gap: 2 },
  rowDays: { fontSize: 11, fontWeight: "700" },
  trophy: { fontSize: 14 },
  rateBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FDF4",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 8,
  },
  rateEmoji: { fontSize: 18 },
  rateTxt: { flex: 1, fontSize: 13, fontWeight: "600", color: "#1F2937" },
  ratePct: { fontSize: 18, fontWeight: "800", color: "#10B981" },
});

// ─── useReminders ─────────────────────────────────────────────────────────────
function useReminders() {
  const [reminders, setReminders] = useState({});

  useEffect(() => {
    AsyncStorage.getItem("wc_reminders").then(raw => {
      if (raw) setReminders(JSON.parse(raw));
    }).catch(() => {});
  }, []);

  const setReminder = useCallback(async (challengeId, hour, minute, title) => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") return false;
    const existing = reminders[challengeId];
    if (existing?.notifId) {
      await Notifications.cancelScheduledNotificationAsync(existing.notifId).catch(() => {});
    }
    const notifId = await Notifications.scheduleNotificationAsync({
      content: { title: "⚡ " + title, body: "Time for your daily challenge! 💪" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
    const updated = { ...reminders, [challengeId]: { hour, minute, notifId } };
    setReminders(updated);
    await AsyncStorage.setItem("wc_reminders", JSON.stringify(updated)).catch(() => {});
    return true;
  }, [reminders]);

  const cancelReminder = useCallback(async (challengeId) => {
    const r = reminders[challengeId];
    if (r?.notifId) {
      await Notifications.cancelScheduledNotificationAsync(r.notifId).catch(() => {});
    }
    const { [challengeId]: _removed, ...rest } = reminders;
    setReminders(rest);
    await AsyncStorage.setItem("wc_reminders", JSON.stringify(rest)).catch(() => {});
  }, [reminders]);

  return { reminders, setReminder, cancelReminder };
}

// ─── ReminderModal ────────────────────────────────────────────────────────────
function ReminderModal({ challenge, reminder, onSet, onCancel, onClose, t }) {
  const [hour, setHour] = useState(reminder?.hour ?? 20);
  const [minute, setMinute] = useState(reminder?.minute ?? 0);
  if (!challenge) return null;
  return (
    <Modal transparent animationType="slide" visible={!!challenge}>
      <View style={rm.backdrop}>
        <View style={rm.sheet}>
          <Text style={rm.title}>{t("wc_reminder_title")}</Text>
          <Text style={rm.sub}>{challenge.emoji} {challenge.title}</Text>
          <View style={rm.timePicker}>
            <View style={rm.timeCol}>
              <TouchableOpacity onPress={() => setHour(h => (h + 1) % 24)} style={rm.arrow}>
                <Ionicons name="chevron-up" size={20} color="#7C3AED" />
              </TouchableOpacity>
              <Text style={rm.timeNum}>{String(hour).padStart(2, "0")}</Text>
              <TouchableOpacity onPress={() => setHour(h => (h - 1 + 24) % 24)} style={rm.arrow}>
                <Ionicons name="chevron-down" size={20} color="#7C3AED" />
              </TouchableOpacity>
            </View>
            <Text style={rm.timeSep}>:</Text>
            <View style={rm.timeCol}>
              <TouchableOpacity onPress={() => setMinute(m => (m + 5) % 60)} style={rm.arrow}>
                <Ionicons name="chevron-up" size={20} color="#7C3AED" />
              </TouchableOpacity>
              <Text style={rm.timeNum}>{String(minute).padStart(2, "0")}</Text>
              <TouchableOpacity onPress={() => setMinute(m => (m - 5 + 60) % 60)} style={rm.arrow}>
                <Ionicons name="chevron-down" size={20} color="#7C3AED" />
              </TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity style={rm.btnSet} onPress={() => onSet(hour, minute)} activeOpacity={0.85}>
            <Ionicons name="notifications" size={18} color="#fff" />
            <Text style={rm.btnSetTxt}>{t("wc_reminder_set")}</Text>
          </TouchableOpacity>
          {reminder && (
            <TouchableOpacity style={rm.btnRemove} onPress={onCancel} activeOpacity={0.85}>
              <Text style={rm.btnRemoveTxt}>{t("wc_reminder_remove")}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={rm.btnClose} onPress={onClose} activeOpacity={0.85}>
            <Text style={rm.btnCloseTxt}>{t("cancel")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
const rm = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 28,
    paddingBottom: 40,
    alignItems: "center",
  },
  title: { fontSize: 20, fontWeight: "800", color: "#1F2937", marginBottom: 6 },
  sub: { fontSize: 14, color: "#6B7280", marginBottom: 24 },
  timePicker: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 28 },
  timeCol: { alignItems: "center", gap: 4 },
  arrow: { padding: 8 },
  timeNum: { fontSize: 48, fontWeight: "800", color: "#1F2937", minWidth: 70, textAlign: "center" },
  timeSep: { fontSize: 40, fontWeight: "800", color: "#1F2937", marginBottom: 4 },
  btnSet: {
    width: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  btnSetTxt: { fontSize: 16, fontWeight: "700", color: "#fff" },
  btnRemove: { width: "100%", paddingVertical: 10, alignItems: "center" },
  btnRemoveTxt: { fontSize: 14, fontWeight: "600", color: "#EF4444" },
  btnClose: { width: "100%", paddingVertical: 10, alignItems: "center" },
  btnCloseTxt: { fontSize: 14, fontWeight: "600", color: "#9CA3AF" },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function WeeklyChallengePage() {
  const { t } = useLanguage();
  const { bold, semi } = useFontFamily();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef(null);

  const {
    selectedChallenges,
    toggleChallenge,
    getDoneDates,
    markDoneToday,
    unmarkDoneToday,
    archiveRemovedChallenge,
    weekPrompt,
    continueChallenge,
    startFresh,
    limitToast,
    history,
    clearHistory,
    reload,
    ready,
  } = useWeeklyChallenge();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const challenges = t("wc_challenges") || [];
  const cats = [
    { key: "health", label: t("wc_cat_health") },
    { key: "personal", label: t("wc_cat_personal") },
    { key: "productivity", label: t("wc_cat_productivity") },
  ];

  const [activeTab, setActiveTab] = useState("active");
  const [removeConfirm, setRemoveConfirm] = useState(null);
  const [reminderTarget, setReminderTarget] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [weekCompleteChallenge, setWeekCompleteChallenge] = useState(null);
  const shownWeekComplete = useRef(new Set());

  // Show modal once per challenge when it reaches 7/7 days
  useEffect(() => {
    for (const ch of selectedChallenges) {
      if (!ch?.id) continue;
      const done = getDoneDates(ch.id).length;
      if (done >= 7 && !shownWeekComplete.current.has(ch.id)) {
        shownWeekComplete.current.add(ch.id);
        setWeekCompleteChallenge(ch);
        break;
      }
    }
  }, [selectedChallenges, getDoneDates]);
  const { reminders, setReminder, cancelReminder } = useReminders();

  const totalDays = selectedChallenges.filter(ch => ch && ch?.id).reduce((sum, ch) => sum + getDoneDates(ch?.id).length, 0);
  const totalXP = totalDays * 50;

  async function handleShare() {
    const names = selectedChallenges.map(c => `${c.emoji} ${c.title}`).join("\n");
    Share.share({
      message: `🏆 My Weekly Challenge Progress:\n${names}\n${totalDays}/7 days completed this week!\n\nTracked with HabitTracker 💪`,
    });
  }

  async function handleToggle(challenge) {
    const isAlreadySelected = selectedChallenges.some((c) => c?.id === challenge?.id);
    if (isAlreadySelected) {
      const dates = getDoneDates(challenge?.id);
      if (dates.length > 0) {
        setRemoveConfirm(challenge);
        return;
      }
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const added = await toggleChallenge(challenge);
    if (added && !isAlreadySelected) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }

  async function confirmRemove() {
    const ch = removeConfirm;
    setRemoveConfirm(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await archiveRemovedChallenge(ch, getDoneDates(ch?.id));
    await toggleChallenge(ch);
  }

  if (!ready) {
    return (
      <LinearGradient colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]} style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: "#7C3AED", fontSize: 14, fontWeight: "600" }}>...</Text>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={{ flex: 1 }}
    >
      {/* New week modal */}
      <NewWeekModal
        weekPrompt={weekPrompt}
        onContinue={continueChallenge}
        onFresh={startFresh}
        t={t}
      />

      {/* Reminder modal */}
      <ReminderModal
        challenge={reminderTarget}
        reminder={reminderTarget ? reminders[reminderTarget?.id] : null}
        onSet={async (h, m) => { await setReminder(reminderTarget?.id, h, m, reminderTarget?.title); setReminderTarget(null); }}
        onCancel={async () => { await cancelReminder(reminderTarget?.id); setReminderTarget(null); }}
        onClose={() => setReminderTarget(null)}
        t={t}
      />

      {/* Confirm remove modal */}
      <ConfirmRemoveModal
        challenge={removeConfirm}
        daysProgress={removeConfirm ? getDoneDates(removeConfirm?.id).length : 0}
        onConfirm={confirmRemove}
        onCancel={() => setRemoveConfirm(null)}
        t={t}
      />

      {/* Week complete modal */}
      <Modal visible={!!weekCompleteChallenge} transparent animationType="fade" onRequestClose={() => setWeekCompleteChallenge(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 }}>
          <View style={{ backgroundColor: "#fff", borderRadius: 24, padding: 28, width: "100%", alignItems: "center" }}>
            <Text style={{ fontSize: 36, marginBottom: 8 }}>🏆</Text>
            <Text style={{ fontSize: 20, fontWeight: "700", color: "#1F2937", marginBottom: 6, textAlign: "center" }}>
              {t("wc_week_complete_title")}
            </Text>
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#7C3AED", marginBottom: 12, textAlign: "center" }}>
              {weekCompleteChallenge?.emoji} {weekCompleteChallenge?.title ?? ""}
            </Text>
            <Text style={{ fontSize: 15, color: "#6B7280", textAlign: "center", marginBottom: 24 }}>
              {t("wc_week_complete_subtitle", { name: weekCompleteChallenge?.title ?? "" })}
            </Text>

            {/* Keep for next week */}
            <TouchableOpacity
              style={{ backgroundColor: "#7C3AED", borderRadius: 14, paddingVertical: 14, paddingHorizontal: 24, width: "100%", alignItems: "center", marginBottom: 10 }}
              activeOpacity={0.8}
              onPress={() => setWeekCompleteChallenge(null)}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>
                {t("wc_week_keep")}
              </Text>
            </TouchableOpacity>

            {/* Archive */}
            <TouchableOpacity
              style={{ backgroundColor: "#F3F4F6", borderRadius: 14, paddingVertical: 14, paddingHorizontal: 24, width: "100%", alignItems: "center" }}
              activeOpacity={0.8}
              onPress={async () => {
                if (!weekCompleteChallenge) return;
                const dates = getDoneDates(weekCompleteChallenge.id);
                await archiveRemovedChallenge(weekCompleteChallenge, dates);
                await toggleChallenge(weekCompleteChallenge);
                setWeekCompleteChallenge(null);
              }}
            >
              <Text style={{ color: "#6B7280", fontWeight: "700", fontSize: 15 }}>
                {t("wc_week_archive")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={s.backBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={[s.headerTitle, { fontFamily: bold }]}>{t("wc_screen_title")}</Text>
          <Text style={[s.headerSub, { fontFamily: semi }]}>
            {selectedChallenges.length === 0
              ? t("wc_screen_subtitle")
              : selectedChallenges.length === 1
                ? t("wc_one_selected")
                : t("wc_two_selected")}
          </Text>
        </View>
        {selectedChallenges.length > 0 ? (
          <TouchableOpacity onPress={handleShare} style={s.backBtn} activeOpacity={0.7}>
            <Ionicons name="share-outline" size={20} color="#1F2937" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {/* Tab switcher */}
      <View style={s.tabRow}>
        <TouchableOpacity
          style={[s.tab, activeTab === "active" && s.tabActive]}
          onPress={() => { setActiveTab("active"); scrollRef.current?.scrollTo({ y: 0, animated: false }); }}
          activeOpacity={0.8}
        >
          <Ionicons name="flash" size={14} color={activeTab === "active" ? "#7C3AED" : "#9CA3AF"} />
          <Text style={[s.tabTxt, activeTab === "active" && s.tabTxtActive]}>{t("wc_tab_active")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tab, activeTab === "history" && s.tabActive]}
          onPress={() => { setActiveTab("history"); scrollRef.current?.scrollTo({ y: 0, animated: false }); }}
          activeOpacity={0.8}
        >
          <Ionicons name="time-outline" size={14} color={activeTab === "history" ? "#7C3AED" : "#9CA3AF"} />
          <Text style={[s.tabTxt, activeTab === "history" && s.tabTxtActive]}>
            {t("wc_tab_history")}
            {history.length > 0 && <Text style={s.tabBadge}> {history.length}</Text>}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── HISTORY TAB ── */}
        {activeTab === "history" && (
          <>
            <HistorySection history={history} t={t} />
            {history.length > 0 && (
              <TouchableOpacity
                style={s.clearHistoryBtn}
                activeOpacity={0.8}
                onPress={() =>
                  Alert.alert(
                    t("wc_clear_history_title"),
                    t("wc_clear_history_msg"),
                    [
                      { text: t("cancel"), style: "cancel" },
                      {
                        text: t("delete"),
                        style: "destructive",
                        onPress: () => {
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                          clearHistory();
                        },
                      },
                    ],
                  )
                }
              >
                <Ionicons name="trash-outline" size={16} color="#EF4444" />
                <Text style={s.clearHistoryTxt}>{t("wc_clear_history_btn")}</Text>
              </TouchableOpacity>
            )}
            <View style={{ height: 50 }} />
          </>
        )}

        {/* ── ACTIVE TAB ── */}
        {activeTab === "active" && (
          <>
        {/* Stats banner */}
        {selectedChallenges.length > 0 && (
          <View style={s.statsBanner}>
            <View style={s.statItem}>
              <Text style={s.statNum}>{totalDays}</Text>
              <Text style={s.statLbl}>{t("wc_stats_days", { n: totalDays })}</Text>
            </View>
            <View style={s.statDivider} />
            <View style={s.statItem}>
              <Text style={[s.statNum, { color: "#F59E0B" }]}>⚡ {totalXP}</Text>
              <Text style={s.statLbl}>{t("wc_stats_xp", { n: totalXP })}</Text>
            </View>
          </View>
        )}

        {/* Active tracker cards */}
        {selectedChallenges.length === 0 ? (
          <NoChallengeCard t={t} />
        ) : (
          selectedChallenges.filter(ch => ch && ch?.id).map((ch) => (
            <TrackerCard
              key={ch?.id}
              challenge={ch}
              doneDates={getDoneDates(ch?.id)}
              onMarkToday={() => markDoneToday(ch?.id)}
              onUnmarkToday={() => unmarkDoneToday(ch?.id)}
              onRemove={() => handleToggle(ch)}
              reminder={reminders[ch?.id]}
              onReminder={() => setReminderTarget(ch)}
            />
          ))
        )}

        {/* Browse divider */}
        <View style={s.dividerRow}>
          <View style={s.divLine} />
          <Text style={s.divTxt}>{t("wc_browse")}</Text>
          <View style={s.divLine} />
        </View>

        {/* Search */}
        <View style={s.searchWrap}>
          <Ionicons name="search-outline" size={16} color="#9CA3AF" />
          <TextInput
            style={s.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t("wc_search_placeholder")}
            placeholderTextColor="#9CA3AF"
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={16} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        {/* Challenge list */}
        {cats.map((cat) => {
          const q = searchQuery.toLowerCase();
          const items = challenges.filter((c) => c.cat === cat.key && (q === "" || c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)));
          const catMeta = CAT_META[cat.key] || CAT_META.personal;
          if (items.length === 0) return null;
          return (
            <View key={cat.key} style={s.section}>
              <LinearGradient
                colors={catMeta.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.catHeader}
              >
                <Text style={s.catLabel}>{cat.label}</Text>
                <Text style={s.catCount}>
                  {items.length} {t("wc_challenges_count")}
                </Text>
              </LinearGradient>

              {items.map((ch) => {
                const validSelected = selectedChallenges.filter(ch => ch && ch?.id);
                const selIdx = validSelected.findIndex((c) => c?.id === ch?.id);
                const isSelected = selIdx >= 0;
                const badge = selIdx === 0 ? "①" : selIdx === 1 ? "②" : null;
                const atLimit = !isSelected && validSelected.length >= 2;
                return (
                  <TouchableOpacity
                    key={ch?.id}
                    style={[
                      s.challengeRow,
                      isSelected && [
                        s.selectedRow,
                        { borderColor: catMeta.accent },
                      ],
                      atLimit && s.rowDimmed,
                    ]}
                    onPress={() => handleToggle(ch)}
                    activeOpacity={0.75}
                  >
                    <View
                      style={[
                        s.challengeEmojiWrap,
                        { backgroundColor: catMeta.accent + "15" },
                      ]}
                    >
                      <Text style={s.challengeEmoji}>{ch.emoji}</Text>
                    </View>
                    <View style={s.challengeText}>
                      <Text style={[s.challengeTitle, atLimit && s.dimmedText]}>
                        {ch.title}
                      </Text>
                      <Text style={[s.challengeDesc, atLimit && s.dimmedText]}>
                        {ch.desc}
                      </Text>
                      {(() => {
                        const diff = DIFFICULTY_MAP[ch?.id];
                        if (!diff) return null;
                        const diffLabels = { 1: t("wc_diff_easy"), 2: t("wc_diff_medium"), 3: t("wc_diff_hard") };
                        return (
                          <View style={s.diffRow}>
                            <View style={[s.diffDot, { backgroundColor: DIFF_COLOR[diff.level] }]} />
                            <Text style={[s.diffTxt, { color: DIFF_COLOR[diff.level] }]}>{diffLabels[diff.level]}</Text>
                            {diff.mins > 0 && (
                              <>
                                <Text style={s.diffSep}>·</Text>
                                <Ionicons name="time-outline" size={10} color="#9CA3AF" />
                                <Text style={s.diffMinTxt}>{t("wc_min_per_day", { n: diff.mins })}</Text>
                              </>
                            )}
                          </View>
                        );
                      })()}
                    </View>
                    {isSelected ? (
                      <View
                        style={[
                          s.selectedBadge,
                          { backgroundColor: catMeta.accent },
                        ]}
                      >
                        <Text style={s.badgeNum}>{badge}</Text>
                      </View>
                    ) : atLimit ? (
                      <Ionicons
                        name="lock-closed-outline"
                        size={16}
                        color="#D1D5DB"
                      />
                    ) : (
                      <Ionicons
                        name="add-circle-outline"
                        size={20}
                        color={catMeta.accent}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        })}

        {searchQuery.length > 0 && !cats.some(cat => challenges.some(c => c.cat === cat.key && c.title.toLowerCase().includes(searchQuery.toLowerCase()))) && (
          <View style={s.noResults}>
            <Text style={s.noResultsTxt}>{t("wc_no_results")}</Text>
          </View>
        )}

        <View style={{ height: 50 }} />
          </>
        )}
      </ScrollView>

      {/* Limit toast */}
      <LimitToast visible={limitToast} message={t("wc_limit_toast")} />
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.8)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
  },
  headerSub: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 2,
  },
  scroll: { paddingHorizontal: 16, paddingTop: 8 },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 10,
    marginTop: 4,
  },
  divLine: { flex: 1, height: 1, backgroundColor: "rgba(0,0,0,0.1)" },
  divTxt: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  section: { marginBottom: 20 },
  catHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
  },
  catLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.5,
  },
  catCount: {
    fontSize: 11,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
  },
  challengeRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    padding: 12,
    marginBottom: 6,
    backgroundColor: "#fff",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  rowDimmed: { opacity: 0.45 },
  selectedRow: { borderWidth: 2 },
  challengeEmojiWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  challengeEmoji: { fontSize: 20 },
  challengeText: { flex: 1 },
  challengeTitle: { fontSize: 14, fontWeight: "700", color: "#1F2937" },
  challengeDesc: {
    fontSize: 12,
    color: "#374151",
    marginTop: 2,
    lineHeight: 16,
  },
  dimmedText: { color: "#9CA3AF" },
  selectedBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },
  badgeNum: { fontSize: 14, fontWeight: "800", color: "#fff" },
  // Stats banner
  statsBanner: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statItem: { flex: 1, alignItems: "center" },
  statNum: { fontSize: 20, fontWeight: "800", color: "#1F2937" },
  statLbl: { fontSize: 10, color: "#6B7280", marginTop: 1 },
  statDivider: { width: 1, height: 30, backgroundColor: "#E5E7EB", marginHorizontal: 12 },
  // Search
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
    gap: 8,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  searchInput: { flex: 1, fontSize: 14, color: "#1F2937", padding: 0 },
  // Difficulty tags
  diffRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  diffDot: { width: 6, height: 6, borderRadius: 3 },
  diffTxt: { fontSize: 10, fontWeight: "700" },
  diffSep: { fontSize: 10, color: "#D1D5DB" },
  diffMinTxt: { fontSize: 10, color: "#9CA3AF" },
  // No results
  noResults: { alignItems: "center", paddingVertical: 20 },
  noResultsTxt: { fontSize: 13, color: "#9CA3AF" },
  tabRow: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "rgba(255,255,255,0.6)",
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 9,
    gap: 5,
  },
  tabActive: {
    backgroundColor: "#fff",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  tabTxt: {
    fontSize: 13,
    fontWeight: "600",
    color: "#9CA3AF",
  },
  tabTxtActive: {
    color: "#7C3AED",
  },
  tabBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7C3AED",
  },
  clearHistoryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
    marginHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FECACA",
    backgroundColor: "#FFF8F8",
  },
  clearHistoryTxt: {
    fontSize: 14,
    fontWeight: "700",
    color: "#EF4444",
  },
});
