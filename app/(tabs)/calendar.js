import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { useHabits } from "../../context/HabitContext";
import { useFontFamily } from "../../constants/fonts";
import { getMoodInfo, getPhaseAdvice } from "../../utils/cycleCalculations";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CELL_SIZE = Math.floor((SCREEN_WIDTH * 0.92 - 32) / 7);

const STATUS_COLOR = {
  done: "#10B981",
  partial: "#FDBA74",
  empty: "#DDD6FE",
  future: "#F5F5F5",
};

// Cycle phase colors — distinct from each other and from habit status colors
// Done=green, Partial=orange → Menstrual=red, Follicular=cyan, Ovulation=yellow, Luteal=purple
const PHASE_CONFIG = {
  Menstrual: { color: "#FB7185", emoji: "🌸", label: "Menstrual" },
  Follicular: { color: "#67E8F9", emoji: "🌱", label: "Follicular" },
  Ovulation:  { color: "#FDE047", emoji: "✨", label: "Ovulation" },
  Luteal:     { color: "#A78BFA", emoji: "🌙", label: "Luteal" },
};

function getCycleDayInfo(date, cycleStartDate, menstrualDays = 5) {
  if (!cycleStartDate) return null;
  const start = new Date(cycleStartDate);
  start.setHours(0, 0, 0, 0);
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((d - start) / 86400000);
  if (diffDays < 0) return null;
  const dayInCycle = (diffDays % 28) + 1;
  let phase;
  if (dayInCycle <= menstrualDays) phase = "Menstrual";
  else if (dayInCycle <= 13) phase = "Follicular";
  else if (dayInCycle <= 16) phase = "Ovulation";
  else phase = "Luteal";
  return { dayInCycle, phase, ...PHASE_CONFIG[phase] };
}

export default function Calendar() {
  const { t } = useLanguage();
  const { isDark, theme } = useTheme();
  const { bold, semi } = useFontFamily();
  const { habits } = useHabits();
  const MONTH_NAMES = t("months");
  const DAY_LABELS = t("cal_day_labels");
  const [calendarLog, setCalendarLog] = useState({});
  const [cycleStartDate, setCycleStartDate] = useState(null);
  const [menstrualDays, setMenstrualDays] = useState(5);
  const [isFemale, setIsFemale] = useState(false);
  const [displayDate, setDisplayDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(null);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.multiGet(["calendarLog", "cycleData", "userHealthData"])
        .then((pairs) => {
          pairs.forEach(([key, val]) => {
            if (key === "calendarLog" && val) setCalendarLog(JSON.parse(val));
            if (key === "cycleData" && val) {
              const parsed = JSON.parse(val);
              if (parsed?.date) setCycleStartDate(parsed.date);
              if (parsed?.menstrualDays) setMenstrualDays(parsed.menstrualDays);
            }
            if (key === "userHealthData" && val) {
              const parsed = JSON.parse(val);
              setIsFemale(parsed?.gender === "female");
            }
          });
        })
        .catch(() => {});
    }, []),
  );

  const _now = new Date();
  const todayStr = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, "0")}-${String(_now.getDate()).padStart(2, "0")}`;
  const toLocalISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();

  const rawFirst = new Date(year, month, 1).getDay();
  const offset = rawFirst === 0 ? 6 : rawFirst - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const getDayStatus = (day) => {
    const d = new Date(year, month, day);
    const key = toLocalISO(d);
    const isFuture = d > new Date() && key !== todayStr;
    if (isFuture) return "future";

    // For today: calculate live from habits context (always up-to-date)
    if (key === todayStr && habits.length > 0) {
      const today = new Date().toDateString();
      const done = habits.filter(h => !h.paused && h.lastCompletedDate === today).length;
      const total = habits.filter(h => !h.paused).length;
      if (total === 0) return "future";
      if (done >= total) return "done";
      if (done > 0) return "partial";
      return "empty";
    }

    const entry = calendarLog[key];
    if (!entry || entry.total === 0) return "future";
    if (entry.done >= entry.total) return "done";
    if (entry.done > 0) return "partial";
    return "empty";
  };

  const todayCycleInfo = cycleStartDate ? getCycleDayInfo(new Date(), cycleStartDate, menstrualDays) : null;
  const rawCycleDay = cycleStartDate
    ? Math.floor((new Date() - new Date(cycleStartDate)) / 86400000) + 1
    : 0;
  const isOverdue = rawCycleDay > 31;
  const daysOverdue = isOverdue ? rawCycleDay - 28 : 0;
  const daysUntilNextPeriod = todayCycleInfo && !isOverdue
    ? 28 - todayCycleInfo.dayInCycle + 1
    : null;

  const logPeriodStart = () => {
    Alert.alert(
      t("cycle_start_alert_title"),
      t("cycle_start_alert_msg"),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("cycle_confirm"),
          style: "default",
          onPress: async () => {
            const now = new Date();
            const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
            await AsyncStorage.setItem("cycleData", JSON.stringify({ date: iso }));
            setCycleStartDate(iso);
          },
        },
      ],
    );
  };

  const logStillGoing = () => {
    Alert.alert(
      t("cycle_still_going_title"),
      t("cycle_still_going_msg"),
      [{ text: t("ok") }],
    );
  };

  const extendMenstrual = async () => {
    const newDays = Math.min(menstrualDays + 1, 10);
    setMenstrualDays(newDays);
    const iso = cycleStartDate;
    await AsyncStorage.setItem("cycleData", JSON.stringify({ date: iso, menstrualDays: newDays }));
  };

  const deleteCycle = () => {
    Alert.alert(
      t("cycle_delete_title"),
      t("cycle_delete_msg"),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.removeItem("cycleData");
            setCycleStartDate(null);
            setMenstrualDays(5);
          },
        },
      ],
    );
  };

  const prevMonth = () => setDisplayDate(new Date(year, month - 1, 1));
  const nextMonth = () => setDisplayDate(new Date(year, month + 1, 1));
  const handleDayPress = (day) => setSelectedDay((prev) => (prev === day ? null : day));

  const selectedKey = selectedDay ? toLocalISO(new Date(year, month, selectedDay)) : null;
  const selectedEntry = selectedKey ? calendarLog[selectedKey] : null;
  const selectedCycleInfo = selectedDay
    ? getCycleDayInfo(new Date(year, month, selectedDay), cycleStartDate, menstrualDays)
    : null;

  const today = new Date();
  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
  const daysElapsed = isCurrentMonth ? today.getDate() : daysInMonth;

  let allDone = 0, partial = 0, missed = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const s = getDayStatus(d);
    if (s === "done") allDone++;
    else if (s === "partial") partial++;
    else if (s === "empty") missed++;
  }
  const completionRate = daysElapsed > 0 ? Math.round((allDone / daysElapsed) * 100) : 0;

  const cardBg = isDark ? theme.card : "rgba(255,255,255,0.96)";
  const cardShadow = isDark ? theme.cardShadow : "#6D28D9";

  return (
    <LinearGradient colors={isDark ? [theme.bg, theme.bg2, theme.bg3] : ["#E9D5FF", "#FBCFE8", "#FEF3C7"]} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Page title ── */}
        <View style={styles.pageHeader}>
          <Text style={[styles.pageTitle, { color: theme.text, fontFamily: bold }]}>{t("cal_title")}</Text>
          <Text style={[styles.pageSubtitle, { fontFamily: semi }]}>{t("cal_subtitle")}</Text>
        </View>

        {/* ── Calendar card ── */}
        <View style={[styles.calCard, { backgroundColor: cardBg, shadowColor: cardShadow }]}>
          {/* Month navigation */}
          <View style={styles.monthNav}>
            <TouchableOpacity onPress={prevMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Text style={styles.navArrow}>‹</Text>
            </TouchableOpacity>
            <View style={styles.monthTitleWrap}>
              <Text style={[styles.monthTitle, { color: theme.text, fontFamily: bold }]}>{MONTH_NAMES[month]}</Text>
              <Text style={[styles.yearTxt, { color: theme.textMuted, fontFamily: semi }]}>{year}</Text>
            </View>
            <TouchableOpacity onPress={nextMonth} style={styles.navBtn} activeOpacity={0.7}>
              <Text style={styles.navArrow}>›</Text>
            </TouchableOpacity>
          </View>

          {/* Weekday labels */}
          <View style={styles.weekRow}>
            {DAY_LABELS.map((d, i) => (
              <Text key={i} style={[styles.weekLabel, { width: CELL_SIZE, color: theme.textMuted }]}>{d}</Text>
            ))}
          </View>

          {/* Day grid */}
          <View style={styles.grid}>
            {cells.map((day, i) => {
              if (!day) {
                return (
                  <View
                    key={`pad-${i}`}
                    style={{ width: CELL_SIZE, height: CELL_SIZE + 10 }}
                  />
                );
              }

              const status = getDayStatus(day);
              const dayKey = toLocalISO(new Date(year, month, day));
              const isToday = dayKey === todayStr;
              const isSel = selectedDay === day;
              const cycleInfo = getCycleDayInfo(new Date(year, month, day), cycleStartDate, menstrualDays);

              const cellBgColor = status === "future"
                ? (isDark ? "#1A1030" : "#F5F5F5")
                : status === "empty"
                  ? (isDark ? "#2D1F4A" : "#DDD6FE")
                  : STATUS_COLOR[status];

              return (
                <TouchableOpacity
                  key={day}
                  onPress={() => handleDayPress(day)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.dayCellWrap, { width: CELL_SIZE }]}>
                    <View
                      style={[
                        styles.dayCell,
                        { backgroundColor: cellBgColor },
                        isToday && styles.todayRing,
                        isSel && styles.selectedRing,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayNum,
                          { color: theme.textMuted },
                          status === "done" && styles.dayNumDone,
                          status === "partial" && styles.dayNumPartial,
                          isToday && styles.dayNumToday,
                        ]}
                      >
                        {day}
                      </Text>
                    </View>
                    {/* Cycle phase dot — females only */}
                    {isFemale && (cycleInfo ? (
                      <View style={[styles.cycleDot, { backgroundColor: cycleInfo.color }]} />
                    ) : (
                      <View style={styles.cycleDotEmpty} />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Cycle tracker card (females only) ── */}
        {isFemale && (!cycleStartDate ? (
          /* No cycle logged yet */
          <View style={[styles.cycleCard, { backgroundColor: cardBg, shadowColor: cardShadow }]}>
            <Text style={styles.cycleCardBigEmoji}>🌸</Text>
            <Text style={[styles.cycleCardTitle, { color: theme.text }]}>{t("cycle_track_title")}</Text>
            <Text style={[styles.cycleCardDesc, { color: theme.textSub }]}>{t("cycle_track_desc")}</Text>
            <TouchableOpacity style={styles.cycleCardBtn} onPress={logPeriodStart} activeOpacity={0.8}>
              <Text style={styles.cycleCardBtnTxt}>{t("cycle_period_start_btn")}</Text>
            </TouchableOpacity>
          </View>

        ) : isOverdue ? (
          /* Cycle overdue — period expected but not logged */
          <View style={[styles.cycleCard, styles.cycleCardOverdue, { backgroundColor: cardBg, shadowColor: cardShadow }]}>
            <View style={styles.cycleOverdueRow}>
              <Text style={styles.cycleOverdueEmoji}>🕐</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cycleOverdueTitle, { color: theme.text }]}>{t("cycle_period_expected")}</Text>
                <Text style={[styles.cycleOverdueSub, { color: theme.textSub }]}>
                  {t("cycle_overdue_msg").replace("{{n}}", daysOverdue)}
                </Text>
              </View>
            </View>
            <View style={styles.cycleOverdueBtns}>
              <TouchableOpacity style={styles.cycleOverdueBtnOutline} onPress={logStillGoing} activeOpacity={0.8}>
                <Text style={styles.cycleOverdueBtnOutlineTxt}>{t("cycle_still_going")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cycleOverdueBtnFill} onPress={logPeriodStart} activeOpacity={0.8}>
                <Text style={styles.cycleOverdueBtnFillTxt}>{t("cycle_period_started")}</Text>
              </TouchableOpacity>
            </View>
          </View>

        ) : todayCycleInfo ? (
          /* Cycle active — show phase info */
          <View style={[styles.cycleCard, { backgroundColor: cardBg, shadowColor: cardShadow, borderTopColor: todayCycleInfo.color, borderTopWidth: 4 }]}>
            {/* Phase header */}
            <View style={styles.cyclePhaseRow}>
              <View style={[styles.cyclePhaseIcon, { backgroundColor: todayCycleInfo.color + "30" }]}>
                <Text style={styles.cyclePhaseEmoji}>{todayCycleInfo.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cyclePhaseName, { color: theme.text }]}>{t("phase_" + todayCycleInfo.phase.toLowerCase())} {t("cycle_phase_suffix")}</Text>
                <Text style={[styles.cyclePhaseDay, { color: theme.textSub }]}>
                  {t("cycle_phase_day").replace("{{n}}", todayCycleInfo.dayInCycle)}
                  {daysUntilNextPeriod && todayCycleInfo.phase !== "Menstrual"
                    ? `  ·  ${t("cycle_next_period").replace("{{n}}", daysUntilNextPeriod)}`
                    : ""}
                </Text>
              </View>
            </View>

            {/* Progress bar */}
            <View style={styles.cycleBarBg}>
              <View
                style={[
                  styles.cycleBarFill,
                  {
                    width: `${Math.round((todayCycleInfo.dayInCycle / 28) * 100)}%`,
                    backgroundColor: todayCycleInfo.color,
                  },
                ]}
              />
            </View>

            {/* Phase advice */}
            <Text style={[styles.cycleAdvice, { color: theme.textSub }]}>{t(getPhaseAdvice(todayCycleInfo.phase))}</Text>

            <View style={styles.cycleDivider} />

            {todayCycleInfo.phase === "Menstrual" ? (
              /* During period */
              <View style={styles.cycleOverdueBtns}>
                {todayCycleInfo.dayInCycle >= menstrualDays && (
                  <TouchableOpacity style={styles.cycleOverdueBtnOutline} onPress={extendMenstrual} activeOpacity={0.8}>
                    <Text style={styles.cycleOverdueBtnOutlineTxt}>{t("cycle_still_going")}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.cycleDeleteBtn} onPress={deleteCycle} activeOpacity={0.8}>
                  <Text style={styles.cycleDeleteBtnTxt}>{t("cycle_delete_btn")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Other phases: allow logging new period */
              <TouchableOpacity style={styles.cyclePeriodBtn} onPress={logPeriodStart} activeOpacity={0.8}>
                <Text style={styles.cyclePeriodBtnTxt}>{t("cycle_period_start_btn")}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null)}

        {/* ── Selected day detail ── */}
        {selectedDay && (
          <View style={[styles.detailCard, { backgroundColor: cardBg, shadowColor: cardShadow }]}>
            <Text style={[styles.detailDate, { color: theme.text }]}>
              {new Date(year, month, selectedDay).toLocaleDateString("en", {
                weekday: "long", month: "long", day: "numeric",
              })}
            </Text>

            {selectedEntry && selectedEntry.total > 0 ? (
              <View style={styles.detailHabitRow}>
                <View style={[styles.detailStatusDot, { backgroundColor: selectedEntry.done >= selectedEntry.total ? "#22C55E" : "#FCD34D" }]} />
                <Text style={[styles.detailTxt, { color: theme.textSub }]}>
                  {selectedEntry.done} {t("cal_habits_done_of")} {selectedEntry.total} {t("habit_singular")} {t("cal_habits_completed")}
                </Text>
                {selectedEntry.done >= selectedEntry.total && (
                  <Text style={styles.perfectBadge}>{t("cal_perfect_badge")}</Text>
                )}
              </View>
            ) : (
              <Text style={[styles.detailEmpty, { color: theme.textMuted }]}>{t("cal_no_habits_day")}</Text>
            )}

            {selectedCycleInfo && (
              <View style={[styles.detailCycleBox, { backgroundColor: selectedCycleInfo.color + "28" }]}>
                <View style={styles.detailCycleTop}>
                  <Text style={styles.detailCycleEmoji}>{selectedCycleInfo.emoji}</Text>
                  <View>
                    <Text style={[styles.detailCyclePhase, { color: theme.text }]}>
                      {t("phase_" + selectedCycleInfo.phase.toLowerCase())} {t("cycle_phase_suffix")}
                    </Text>
                    <Text style={[styles.detailCycleDay, { color: theme.textSub }]}>
                      {t("cal_day_of_cycle").replace("{{n}}", selectedCycleInfo.dayInCycle)}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.detailCycleMood, { color: theme.textSub }]}>
                  {t(getMoodInfo(selectedCycleInfo.phase).mood)}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* ── Legend ── */}
        <View style={[styles.legendCard, { backgroundColor: cardBg, shadowColor: cardShadow }]}>
          <Text style={styles.legendTitle}>{t("legend_title")}</Text>
          <View style={styles.legendRow}>
            {[
              { color: "#10B981", label: t("legend_all_done") },
              { color: "#FDBA74", label: t("legend_partial") },
              { color: "#DDD6FE", label: t("legend_no_data") },
            ].map(({ color, label }) => (
              <View key={label} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: color }]} />
                <Text style={[styles.legendLabel, { color: theme.textSub }]}>{label}</Text>
              </View>
            ))}
          </View>

          {isFemale && cycleStartDate && (
            <>
              <View style={styles.legendDivider} />
              <Text style={styles.legendSubtitle}>{t("legend_cycle_phases")}</Text>
              <View style={styles.legendRow}>
                {Object.entries(PHASE_CONFIG).map(([phase, cfg]) => (
                  <View key={phase} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: cfg.color }]} />
                    <Text style={[styles.legendLabel, { color: theme.textSub }]}>{t("phase_" + phase.toLowerCase())}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        {/* ── Month summary ── */}
        <View style={[styles.summaryCard, { backgroundColor: cardBg, shadowColor: cardShadow }]}>
          <Text style={[styles.summaryTitle, { fontFamily: semi }]}>{t("cal_this_month")}</Text>

          <View style={styles.progressBarRow}>
            <View style={[styles.progressBarBg, { backgroundColor: theme.border }]}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${completionRate}%` },
                ]}
              />
            </View>
            <Text style={styles.progressPct}>{completionRate}%</Text>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <View style={[styles.summaryBubble, { backgroundColor: "#DCFCE7" }]}>
                <Text style={[styles.summaryNum, { color: "#16A34A" }]}>{allDone}</Text>
              </View>
              <Text style={[styles.summaryLbl, { color: theme.textMuted }]}>{t("cal_perfect_days")}</Text>
            </View>
            <View style={[styles.summaryDiv, { backgroundColor: theme.border }]} />
            <View style={styles.summaryItem}>
              <View style={[styles.summaryBubble, { backgroundColor: isDark ? "#3B2800" : "#FEF9C3" }]}>
                <Text style={[styles.summaryNum, { color: "#CA8A04" }]}>{partial}</Text>
              </View>
              <Text style={[styles.summaryLbl, { color: theme.textMuted }]}>{t("cal_partial_days")}</Text>
            </View>
            <View style={[styles.summaryDiv, { backgroundColor: theme.border }]} />
            <View style={styles.summaryItem}>
              <View style={[styles.summaryBubble, { backgroundColor: isDark ? "#2D0A0A" : "#FEE2E2" }]}>
                <Text style={[styles.summaryNum, { color: "#DC2626" }]}>{missed}</Text>
              </View>
              <Text style={[styles.summaryLbl, { color: theme.textMuted }]}>{t("cal_missed_days")}</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { alignItems: "center", paddingTop: 60, paddingBottom: 20 },

  // Page header
  pageHeader: {
    width: "92%",
    marginBottom: 18,
  },
  pageTitle: {
    fontSize: 34,
    fontWeight: "800",
    color: "#1F2937",
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 14,
    color: "#7C3AED",
    fontWeight: "600",
    marginTop: 2,
  },

  // Cycle card
  cycleCard: {
    width: "92%",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    overflow: "hidden",
  },
  // Empty state
  cycleCardBigEmoji: { fontSize: 36, textAlign: "center", marginBottom: 8 },
  cycleCardTitle: { fontSize: 18, fontWeight: "800", color: "#1F2937", textAlign: "center", marginBottom: 6 },
  cycleCardDesc: { fontSize: 13, color: "#6B7280", textAlign: "center", lineHeight: 20, marginBottom: 18 },
  cycleCardBtn: {
    backgroundColor: "#FB7185",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  cycleCardBtnTxt: { color: "white", fontWeight: "700", fontSize: 15 },
  // Active phase state
  cyclePhaseRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  cyclePhaseIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  cyclePhaseEmoji: { fontSize: 24 },
  cyclePhaseName: { fontSize: 17, fontWeight: "800", color: "#1F2937" },
  cyclePhaseDay: { fontSize: 12, color: "#6B7280", fontWeight: "500", marginTop: 2 },
  cycleBarBg: {
    height: 8, backgroundColor: "#F3F4F6", borderRadius: 6,
    overflow: "hidden", marginBottom: 12,
  },
  cycleBarFill: { height: "100%", borderRadius: 6 },
  cycleAdvice: { fontSize: 13, color: "#374151", lineHeight: 19, marginBottom: 14 },
  cycleDivider: { height: 1, backgroundColor: "#F3F4F6", marginBottom: 14 },
  cyclePeriodBtn: {
    borderWidth: 1.5,
    borderColor: "#FB7185",
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: "center",
  },
  cyclePeriodBtnTxt: { color: "#BE185D", fontWeight: "700", fontSize: 14 },
  // Overdue state
  cycleCardOverdue: { borderTopWidth: 4, borderTopColor: "#FB7185" },
  cycleOverdueRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  cycleOverdueEmoji: { fontSize: 28 },
  cycleOverdueTitle: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  cycleOverdueSub: { fontSize: 12, color: "#6B7280", marginTop: 2, lineHeight: 17 },
  cycleOverdueBtns: { flexDirection: "row", gap: 10 },
  cycleOverdueBtnOutline: {
    flex: 1, borderWidth: 1.5, borderColor: "#D1D5DB",
    borderRadius: 14, paddingVertical: 12, alignItems: "center",
  },
  cycleOverdueBtnOutlineTxt: { color: "#6B7280", fontWeight: "700", fontSize: 14 },
  cycleOverdueBtnFill: {
    flex: 1, backgroundColor: "#FB7185",
    borderRadius: 14, paddingVertical: 12, alignItems: "center",
  },
  cycleOverdueBtnFillTxt: { color: "white", fontWeight: "700", fontSize: 14 },
  cycleDeleteBtn: {
    flex: 1, borderWidth: 1.5, borderColor: "#FECACA",
    borderRadius: 14, paddingVertical: 12, alignItems: "center",
    backgroundColor: "#FFF8F8",
  },
  cycleDeleteBtnTxt: { color: "#EF4444", fontWeight: "700", fontSize: 14 },

  // Calendar card
  calCard: {
    width: "92%",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 28,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#7C3AED",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  navArrow: {
    fontSize: 22,
    color: "white",
    fontWeight: "700",
    lineHeight: 26,
  },
  monthTitleWrap: { alignItems: "center" },
  monthTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1F2937",
    letterSpacing: -0.3,
  },
  yearTxt: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "600",
    marginTop: 1,
  },
  weekRow: { flexDirection: "row", marginBottom: 8 },
  weekLabel: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: "#9CA3AF",
    letterSpacing: 0.3,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },

  dayCellWrap: {
    alignItems: "center",
    paddingBottom: 4,
  },
  dayCell: {
    width: CELL_SIZE - 4,
    height: CELL_SIZE - 4,
    borderRadius: (CELL_SIZE - 4) / 2,
    alignItems: "center",
    justifyContent: "center",
    margin: 2,
  },
  todayRing: { borderWidth: 3, borderColor: "#7C3AED" },
  selectedRing: { borderWidth: 3, borderColor: "#EC4899" },
  dayNum: { fontSize: 13, fontWeight: "600", color: "#9CA3AF" },
  dayNumDone: { color: "white", fontWeight: "800" },
  dayNumPartial: { color: "#7C2D12", fontWeight: "800" },
  dayNumToday: { color: "#7C3AED", fontWeight: "900" },

  cycleDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 1,
  },
  cycleDotEmpty: {
    width: 5,
    height: 5,
    marginTop: 1,
  },

  // Selected day detail
  detailCard: {
    width: "92%",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  detailDate: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 12,
  },
  detailHabitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  detailStatusDot: { width: 10, height: 10, borderRadius: 5 },
  detailTxt: { fontSize: 14, color: "#374151", fontWeight: "500", flex: 1 },
  perfectBadge: { fontSize: 13, color: "#15803D", fontWeight: "700" },
  detailEmpty: {
    fontSize: 14,
    color: "#9CA3AF",
    fontWeight: "500",
    marginBottom: 12,
  },

  detailCycleBox: {
    borderRadius: 14,
    padding: 12,
    marginTop: 4,
  },
  detailCycleTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
  },
  detailCycleEmoji: { fontSize: 24 },
  detailCyclePhase: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1F2937",
  },
  detailCycleDay: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
    marginTop: 1,
  },
  detailCycleMood: {
    fontSize: 13,
    color: "#374151",
    lineHeight: 19,
    fontWeight: "400",
  },

  // Legend
  legendCard: {
    width: "92%",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  legendTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7C3AED",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  legendSubtitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#7C3AED",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 12, color: "#6B7280", fontWeight: "500" },
  legendDivider: {
    height: 1,
    backgroundColor: "#F3F4F6",
    marginVertical: 12,
  },

  // Summary
  summaryCard: {
    width: "92%",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#7C3AED",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 14,
  },
  progressBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
  progressBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 6,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 6,
  },
  progressPct: {
    fontSize: 13,
    fontWeight: "700",
    color: "#7C3AED",
    minWidth: 36,
  },
  summaryRow: { flexDirection: "row", alignItems: "center" },
  summaryItem: { flex: 1, alignItems: "center", gap: 8 },
  summaryBubble: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryNum: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  summaryLbl: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 15,
  },
  summaryDiv: { width: 1, height: 52, backgroundColor: "#F3F4F6" },
});
