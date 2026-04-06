import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";

const TODAY = new Date().toDateString();

export function sleepCalcStreak(entries) {
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().split("T")[0];
    if (entries[key]) { streak++; d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}

export function sleepCalcAvg(entries) {
  const vals = Object.values(entries).map((e) => e.hours).filter(Boolean);
  if (!vals.length) return null;
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
}

export function sleepRec(hours, quality) {
  if (!hours) return null;
  if (hours < 6) return { emoji: "⚠️", color: "#EF4444", title: "Too little sleep", text: "You're sleeping under 6 hours. Try going to bed 30 min earlier tonight." };
  if (hours > 9) return { emoji: "💤", color: "#F59E0B", title: "Oversleeping", text: "Sleeping over 9 hours can leave you feeling groggy. Keep a consistent wake-up time." };
  if (quality <= 2) return { emoji: "🌙", color: "#8B5CF6", title: "Poor sleep quality", text: "Avoid screens 1h before bed, keep your room cool (18°C), limit caffeine after 2pm." };
  if (hours >= 7 && hours <= 9 && quality >= 4) return { emoji: "✨", color: "#10B981", title: "Well rested!", text: "You're hitting the sweet spot. Good sleep supports memory and muscle recovery." };
  return { emoji: "👍", color: "#3B82F6", title: "Decent sleep", text: "Aim for 7–9 hours with consistent bed and wake times to improve quality over time." };
}

export function SleepTrackerEmbed({ habit }) {
  const { completeHabit } = useHabits();
  const { t } = useLanguage();
  const [entries, setEntries] = useState({});
  const [bedHour, setBedHour] = useState(23);
  const [bedMin, setBedMin] = useState(0);
  const [wakeHour, setWakeHour] = useState(7);
  const [wakeMin, setWakeMin] = useState(0);
  const [quality, setQuality] = useState(null);
  const [savedToday, setSavedToday] = useState(false);
  const targetHours = parseFloat(habit?.params?.targetHours || 0);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    try {
      const stored = await AsyncStorage.getItem("sleepData");
      if (!stored) return;
      const data = JSON.parse(stored);
      setEntries(data);
      const todayEntry = data[new Date().toISOString().split("T")[0]];
      if (todayEntry) {
        setBedHour(todayEntry.bedHour ?? 23);
        setBedMin(todayEntry.bedMin ?? 0);
        setWakeHour(todayEntry.wakeHour ?? 7);
        setWakeMin(todayEntry.wakeMin ?? 0);
        setQuality(todayEntry.quality ?? null);
        setSavedToday(true);
      }
    } catch (e) {}
  };

  const calcHours = () => {
    let diff = wakeHour * 60 + wakeMin - (bedHour * 60 + bedMin);
    if (diff < 0) diff += 24 * 60;
    return parseFloat((diff / 60).toFixed(1));
  };

  const saveToday = async () => {
    if (!quality) return;
    const hours = calcHours();
    const todayKey = new Date().toISOString().split("T")[0];
    const newEntries = { ...entries, [todayKey]: { hours, quality, bedHour, bedMin, wakeHour, wakeMin } };
    setEntries(newEntries);
    setSavedToday(true);
    try {
      await AsyncStorage.setItem("sleepData", JSON.stringify(newEntries));
    } catch (e) {}
    if ((!targetHours || hours >= targetHours) && habit.lastCompletedDate !== TODAY) {
      await completeHabit(habit.id ?? habit.name);
    }
  };

  const QUALITY_OPTIONS = [
    { value: 1, emoji: "😫", label: t("quality_terrible") },
    { value: 2, emoji: "😔", label: t("quality_poor") },
    { value: 3, emoji: "😐", label: t("quality_ok") },
    { value: 4, emoji: "😊", label: t("quality_good") },
    { value: 5, emoji: "😴", label: t("quality_great") },
  ];

  const hours = calcHours();
  const todayKey = new Date().toISOString().split("T")[0];
  const todayEntry = entries[todayKey];
  const streak = sleepCalcStreak(entries);
  const avg = sleepCalcAvg(entries);
  const rec = todayEntry ? sleepRec(todayEntry.hours, todayEntry.quality) : null;

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split("T")[0];
    return { key, label: d.toLocaleDateString("en", { weekday: "short" }), hours: entries[key]?.hours || 0, isToday: key === todayKey };
  });

  const ALL_HOURS = Array.from({ length: 24 }, (_, i) => i);
  const MINUTES = [0, 15, 30, 45];

  return (
    <LinearGradient colors={["#1E1B4B", "#312E81", "#4C1D95"]} style={se.wrap}>
      <Text style={se.title}>🌙 Sleep Tracker</Text>
      <Text style={se.subtitle}>{t("sleep_log")}</Text>

      {/* Stats */}
      <View style={se.statsRow}>
        <View style={se.statCard}>
          <Text style={se.statVal}>{streak}</Text>
          <Text style={se.statLbl}>day streak</Text>
        </View>
        <View style={[se.statCard, se.statCardMid]}>
          <Text style={se.statVal}>{avg ?? "—"}</Text>
          <Text style={se.statLbl}>avg hours</Text>
        </View>
        <View style={se.statCard}>
          <Text style={se.statVal}>
            {todayEntry ? (QUALITY_OPTIONS.find((q) => q.value === todayEntry.quality)?.emoji ?? "—") : "—"}
          </Text>
          <Text style={se.statLbl}>last night</Text>
        </View>
      </View>

      {/* Weekly chart */}
      <View style={se.card}>
        <Text style={se.cardTitle}>This week</Text>
        <View style={se.chart}>
          {last7.map((day, i) => {
            const barH = day.hours ? Math.max((day.hours / 10) * 80, 6) : 4;
            return (
              <View key={i} style={se.chartCol}>
                {day.hours > 0 && <Text style={se.chartHours}>{day.hours}h</Text>}
                <View style={se.chartTrack}>
                  <View style={[se.chartBar, { height: barH, backgroundColor: day.isToday ? "#6D28D9" : day.hours >= 7 ? "#A78BFA" : day.hours > 0 ? "#F9A8D4" : "#3730A3" }]} />
                </View>
                <Text style={[se.chartDay, day.isToday && se.chartDayToday]}>{day.label}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Log form */}
      <View style={se.card}>
        <Text style={se.cardTitle}>{savedToday ? "✅ Logged today" : "Log last night"}</Text>

        {/* Bedtime */}
        <Text style={se.pickerLabel}>🛏  {t("bedtime")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={se.hourScroll}>
          {ALL_HOURS.map((h) => (
            <TouchableOpacity key={h} style={[se.hourChip, bedHour === h && se.hourChipActive]} onPress={() => setBedHour(h)}>
              <Text style={[se.hourTxt, bedHour === h && se.hourTxtActive]}>{String(h).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={se.minRow}>
          {MINUTES.map((m) => (
            <TouchableOpacity key={m} style={[se.minChip, bedMin === m && se.minChipActive]} onPress={() => setBedMin(m)}>
              <Text style={[se.minTxt, bedMin === m && se.minTxtActive]}>:{String(m).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Wake up */}
        <Text style={[se.pickerLabel, { marginTop: 14 }]}>⏰  {t("wake_up")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={se.hourScroll}>
          {ALL_HOURS.map((h) => (
            <TouchableOpacity key={h} style={[se.hourChip, wakeHour === h && se.hourChipActive]} onPress={() => setWakeHour(h)}>
              <Text style={[se.hourTxt, wakeHour === h && se.hourTxtActive]}>{String(h).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={se.minRow}>
          {MINUTES.map((m) => (
            <TouchableOpacity key={m} style={[se.minChip, wakeMin === m && se.minChipActive]} onPress={() => setWakeMin(m)}>
              <Text style={[se.minTxt, wakeMin === m && se.minTxtActive]}>:{String(m).padStart(2,"0")}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Hours preview */}
        <View style={se.preview}>
          <Text style={se.previewTxt}>
            That's <Text style={se.previewBold}>{hours}h</Text> of sleep
            {targetHours > 0 ? <Text style={se.previewGoal}> · goal {targetHours}h</Text> : null}
          </Text>
        </View>

        {/* Quality */}
        <Text style={se.qualLabel}>{t("sleep_quality")}</Text>
        <View style={se.qualRow}>
          {QUALITY_OPTIONS.map((opt) => (
            <TouchableOpacity key={opt.value} style={[se.qualBtn, quality === opt.value && se.qualBtnActive]} onPress={() => setQuality(opt.value)}>
              <Text style={se.qualEmoji}>{opt.emoji}</Text>
              <Text style={[se.qualTxt, quality === opt.value && se.qualTxtActive]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={[se.saveBtn, !quality && se.saveBtnDisabled]} onPress={saveToday} disabled={!quality}>
          <LinearGradient colors={quality ? ["#7C3AED","#6D28D9"] : ["#4B5563","#4B5563"]} start={{x:0,y:0}} end={{x:1,y:1}} style={se.saveBtnGrad}>
            <Text style={se.saveTxt}>{savedToday ? t("update_sleep") : t("save_sleep")}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Recommendation */}
      {rec && (
        <View style={[se.recCard, { borderLeftColor: rec.color }]}>
          <Text style={se.recEmoji}>{rec.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[se.recTitle, { color: rec.color }]}>{rec.title}</Text>
            <Text style={se.recText}>{rec.text}</Text>
          </View>
        </View>
      )}

      {/* Tips */}
      <View style={se.tipsCard}>
        <Text style={se.tipsTitle}>💡 Sleep hygiene tips</Text>
        {[
          { icon: "📵", tip: "No screens 1 hour before bed" },
          { icon: "🌡️", tip: "Keep your room at 18–20°C" },
          { icon: "☕", tip: "No caffeine after 2pm" },
          { icon: "⏰", tip: "Same wake-up time every day" },
          { icon: "🌒", tip: "Keep the room dark and quiet" },
        ].map((item, i) => (
          <View key={i} style={se.tipRow}>
            <Text style={se.tipIcon}>{item.icon}</Text>
            <Text style={se.tipTxt}>{item.tip}</Text>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

const se = StyleSheet.create({
  wrap: { width: "100%", borderRadius: 20, padding: 20, marginBottom: 16, overflow: "hidden" },
  title: { fontSize: 26, fontWeight: "800", color: "#F5F3FF", marginBottom: 2 },
  subtitle: { fontSize: 13, color: "#A78BFA", marginBottom: 18 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statCard: { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 14, padding: 12, alignItems: "center", borderWidth: 1, borderColor: "rgba(167,139,250,0.2)" },
  statCardMid: { backgroundColor: "rgba(109,40,217,0.3)", borderColor: "rgba(167,139,250,0.4)" },
  statVal: { fontSize: 22, fontWeight: "800", color: "#F5F3FF" },
  statLbl: { fontSize: 10, color: "#A78BFA", marginTop: 2 },
  card: { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "rgba(167,139,250,0.15)" },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#E9D5FF", marginBottom: 10 },
  chart: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 90, paddingTop: 20, paddingBottom: 4 },
  chartCol: { alignItems: "center", flex: 1 },
  chartTrack: { height: 80, justifyContent: "flex-end", width: "60%" },
  chartBar: { width: "100%", borderRadius: 6 },
  chartHours: { fontSize: 9, color: "#A78BFA", marginBottom: 3 },
  chartDay: { fontSize: 10, color: "#6B7280", marginTop: 5, fontWeight: "500" },
  chartDayToday: { color: "#A78BFA", fontWeight: "700" },
  pickerLabel: { fontSize: 13, fontWeight: "700", color: "#E9D5FF", marginBottom: 8 },
  hourScroll: { gap: 6, paddingBottom: 2 },
  hourChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.08)" },
  hourChipActive: { backgroundColor: "#6D28D9" },
  hourTxt: { fontSize: 13, fontWeight: "600", color: "#9CA3AF" },
  hourTxtActive: { color: "#fff" },
  minRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  minChip: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.08)" },
  minChipActive: { backgroundColor: "#6D28D9" },
  minTxt: { fontSize: 13, fontWeight: "600", color: "#9CA3AF" },
  minTxtActive: { color: "#fff" },
  preview: { backgroundColor: "rgba(109,40,217,0.25)", borderRadius: 12, paddingVertical: 10, alignItems: "center", marginTop: 14, marginBottom: 14 },
  previewTxt: { fontSize: 14, color: "#DDD6FE" },
  previewBold: { fontWeight: "800", fontSize: 18, color: "#A78BFA" },
  previewGoal: { fontSize: 13, color: "#C4B5FD" },
  qualLabel: { fontSize: 13, fontWeight: "700", color: "#E9D5FF", marginBottom: 10 },
  qualRow: { flexDirection: "row", gap: 6, marginBottom: 16 },
  qualBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(167,139,250,0.15)" },
  qualBtnActive: { backgroundColor: "rgba(109,40,217,0.4)", borderColor: "#7C3AED" },
  qualEmoji: { fontSize: 18, marginBottom: 3 },
  qualTxt: { fontSize: 9, color: "#9CA3AF", fontWeight: "500" },
  qualTxtActive: { color: "#E9D5FF" },
  saveBtn: { borderRadius: 14, overflow: "hidden" },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnGrad: { paddingVertical: 14, alignItems: "center" },
  saveTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  recCard: { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 16, padding: 16, marginBottom: 12, borderLeftWidth: 4, flexDirection: "row", gap: 12, alignItems: "flex-start", borderWidth: 1, borderColor: "rgba(167,139,250,0.1)" },
  recEmoji: { fontSize: 26, marginTop: 2 },
  recTitle: { fontSize: 14, fontWeight: "700", marginBottom: 4 },
  recText: { fontSize: 12, color: "#C4B5FD", lineHeight: 18 },
  tipsCard: { backgroundColor: "rgba(255,255,255,0.05)", borderRadius: 16, padding: 16, marginBottom: 4, borderWidth: 1, borderColor: "rgba(167,139,250,0.1)" },
  tipsTitle: { fontSize: 13, fontWeight: "700", color: "#E9D5FF", marginBottom: 12 },
  tipRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  tipIcon: { fontSize: 16, width: 24 },
  tipTxt: { fontSize: 12, color: "#C4B5FD", lineHeight: 18, flex: 1 },
});
