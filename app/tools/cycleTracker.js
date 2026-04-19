import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useLanguage } from "../../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  getCycleInfo,
  getCalendarDots,
  getPhaseAdvice,
  getFoodAdvice,
  getWorkoutAdvice,
  getMoodInfo,
  getCalorieAdjustment,
} from "../../utils/cycleCalculations";

const STORAGE_KEY = "cycleData";

const PHASE_COLORS = {
  Menstrual:  "#FCA5A5",
  Follicular: "#86EFAC",
  Ovulation:  "#FDE047",
  Luteal:     "#C4B5FD",
};

const DOT_COLORS = {
  period:            "#EC4899",
  predicted_period:  "#FCA5A5",
  ovulation:         "#F59E0B",
  predicted_ovulation: "#FDE68A",
  fertile:           "#10B981",
  predicted_fertile: "#A7F3D0",
};

function localISO(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addDays(isoDate, days) {
  const d = new Date(isoDate + "T12:00:00");
  d.setDate(d.getDate() + days);
  return localISO(d);
}

// ── Mini calendar month ───────────────────────────────────────────────────────
function MonthCalendar({ year, month, dots, selectedDate, onSelectDate, t }) {
  const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = localISO();

  const cells = Array.from({ length: startOffset + daysInMonth }, (_, i) =>
    i < startOffset ? null : i - startOffset + 1
  );

  const monthName = new Date(year, month, 1).toLocaleString("default", { month: "long", year: "numeric" });

  return (
    <View style={s.calCard}>
      <Text style={s.calMonth}>{monthName}</Text>
      <View style={s.calDayLabels}>
        {DAY_LABELS.map((d, i) => (
          <Text key={i} style={s.calDayLbl}>{d}</Text>
        ))}
      </View>
      <View style={s.calGrid}>
        {cells.map((day, i) => {
          if (!day) return <View key={i} style={s.calCell} />;
          const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const dotType = dots[iso];
          const dotColor = dotType ? DOT_COLORS[dotType] : null;
          const isToday = iso === today;
          const isSelected = iso === selectedDate;
          return (
            <TouchableOpacity
              key={i}
              style={[
                s.calCell,
                dotColor && { backgroundColor: dotColor + "33" },
                isToday && s.calCellToday,
                isSelected && s.calCellSelected,
              ]}
              onPress={() => onSelectDate(iso)}
              activeOpacity={0.75}
            >
              {dotColor && <View style={[s.calDot, { backgroundColor: dotColor }]} />}
              <Text style={[
                s.calDayNum,
                isToday && s.calDayToday,
                isSelected && s.calDaySelected,
              ]}>
                {day}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ── Stepper (+/-) control ─────────────────────────────────────────────────────
function Stepper({ label, value, min, max, onChange }) {
  return (
    <View style={s.stepperRow}>
      <Text style={s.stepperLabel}>{label}</Text>
      <View style={s.stepperControls}>
        <TouchableOpacity
          style={[s.stepperBtn, value <= min && s.stepperBtnDisabled]}
          onPress={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          activeOpacity={0.7}
        >
          <Ionicons name="remove" size={18} color={value <= min ? "#D1D5DB" : "#EC4899"} />
        </TouchableOpacity>
        <Text style={s.stepperValue}>{value}</Text>
        <TouchableOpacity
          style={[s.stepperBtn, value >= max && s.stepperBtnDisabled]}
          onPress={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={18} color={value >= max ? "#D1D5DB" : "#EC4899"} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function CycleTracker() {
  const router = useRouter();
  const { t } = useLanguage();

  const [lastPeriodDate, setLastPeriodDate] = useState(null);
  const [cycleLength, setCycleLength] = useState(DEFAULT_CYCLE_LENGTH);
  const [periodLength, setPeriodLength] = useState(DEFAULT_PERIOD_LENGTH);
  const [cycleInfo, setCycleInfo] = useState(null);
  const [dots, setDots] = useState({});

  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(null);

  // Settings modal
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [draftCycleLength, setDraftCycleLength] = useState(DEFAULT_CYCLE_LENGTH);
  const [draftPeriodLength, setDraftPeriodLength] = useState(DEFAULT_PERIOD_LENGTH);

  useEffect(() => { load(); }, []);

  const load = async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data?.date) return;
      const cl = data.cycleLength || DEFAULT_CYCLE_LENGTH;
      const pl = data.periodLength || DEFAULT_PERIOD_LENGTH;
      setLastPeriodDate(data.date);
      setCycleLength(cl);
      setPeriodLength(pl);
      recalculate(data.date, cl, pl);
    } catch (_) {}
  };

  const recalculate = (date, cl, pl) => {
    const info = getCycleInfo(date, cl, pl);
    setCycleInfo(info);
    setDots(getCalendarDots(date, cl, pl));
  };

  const save = async (date, cl, pl) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ date, cycleLength: cl, periodLength: pl }));
    setLastPeriodDate(date);
    setCycleLength(cl);
    setPeriodLength(pl);
    recalculate(date, cl, pl);
  };

  // Mark a tapped calendar day as period start
  const handleSelectDate = (iso) => {
    setSelectedDate(iso);
    Alert.alert(
      t("ct_mark_start_title"),
      t("ct_mark_start_msg", { date: iso }),
      [
        { text: t("cancel"), style: "cancel", onPress: () => setSelectedDate(null) },
        {
          text: t("ct_mark_start_confirm"),
          onPress: () => { save(iso, cycleLength, periodLength); setSelectedDate(null); },
        },
      ],
    );
  };

  // Mark today as period start
  const markToday = () => {
    const iso = localISO();
    Alert.alert(
      t("cycle_start_alert_title"),
      t("cycle_start_alert_msg"),
      [
        { text: t("cancel"), style: "cancel" },
        { text: t("cycle_confirm"), onPress: () => save(iso, cycleLength, periodLength) },
      ],
    );
  };

  // Save settings from modal
  const applySettings = () => {
    setSettingsVisible(false);
    if (lastPeriodDate) {
      save(lastPeriodDate, draftCycleLength, draftPeriodLength);
    } else {
      setCycleLength(draftCycleLength);
      setPeriodLength(draftPeriodLength);
    }
  };

  const openSettings = () => {
    setDraftCycleLength(cycleLength);
    setDraftPeriodLength(periodLength);
    setSettingsVisible(true);
  };

  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
    else setCalMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
    else setCalMonth(m => m + 1);
  };

  const moodInfo = cycleInfo ? getMoodInfo(cycleInfo.phase) : null;
  const phaseColor = cycleInfo ? (PHASE_COLORS[cycleInfo.phase] || "#F3F4F6") : "#F3F4F6";

  const formatDate = (iso) => {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  };

  return (
    <LinearGradient colors={["#FCE7F3", "#F3E8FF", "#FEF3C7"]} style={{ flex: 1 }}>

      {/* Settings modal */}
      <Modal visible={settingsVisible} transparent animationType="slide" onRequestClose={() => setSettingsVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <View style={s.settingsSheet}>
            <View style={s.dragHandle} />
            <Text style={s.settingsTitle}>{t("ct_settings_title")}</Text>

            <Stepper
              label={t("ct_cycle_length")}
              value={draftCycleLength}
              min={21}
              max={40}
              onChange={setDraftCycleLength}
            />
            <Stepper
              label={t("ct_period_length")}
              value={draftPeriodLength}
              min={2}
              max={10}
              onChange={setDraftPeriodLength}
            />

            <TouchableOpacity style={s.saveBtn} onPress={applySettings} activeOpacity={0.85}>
              <Text style={s.saveBtnTxt}>{t("save")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setSettingsVisible(false)} activeOpacity={0.7} style={{ marginTop: 12, alignItems: "center" }}>
              <Text style={{ color: "#9CA3AF", fontSize: 14 }}>{t("cancel")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={22} color="#EC4899" />
          </TouchableOpacity>
          <Text style={s.title}>🌸 {t("ct_title")}</Text>
          <TouchableOpacity onPress={openSettings} style={s.settingsBtn} activeOpacity={0.7}>
            <Ionicons name="settings-outline" size={22} color="#EC4899" />
          </TouchableOpacity>
        </View>

        {/* Phase ring / status card */}
        {cycleInfo ? (
          <View style={[s.statusCard, { borderColor: phaseColor }]}>
            <View style={[s.phaseRing, { backgroundColor: phaseColor + "33", borderColor: phaseColor }]}>
              <Text style={s.phaseEmoji}>{moodInfo?.emoji ?? "🌸"}</Text>
              <Text style={s.cycleDay}>{t("ct_day_n", { n: cycleInfo.cycleDay })}</Text>
              <Text style={s.cycleLengthLbl}>{t("ct_of_n", { n: cycleInfo.cycleLength })}</Text>
            </View>
            <View style={s.statusInfo}>
              <Text style={[s.phaseName, { color: "#1F2937" }]}>
                {t("phase_" + cycleInfo.phase.toLowerCase())} {t("cycle_phase_suffix")}
              </Text>
              {cycleInfo.daysUntilNextPeriod >= 0 ? (
                <Text style={s.statusSub}>
                  🩸 {t("ct_next_period_in", { n: cycleInfo.daysUntilNextPeriod })}
                </Text>
              ) : (
                <Text style={[s.statusSub, { color: "#EC4899" }]}>
                  {t("ct_period_overdue", { n: Math.abs(cycleInfo.daysUntilNextPeriod) })}
                </Text>
              )}
              {cycleInfo.daysUntilOvulation >= 0 && cycleInfo.daysUntilOvulation <= 5 && (
                <Text style={s.statusSub}>
                  ✨ {t("ct_ovulation_in", { n: cycleInfo.daysUntilOvulation })}
                </Text>
              )}
              <Text style={s.statusSub}>
                {t("ct_started", { date: formatDate(cycleInfo.currentCycleStart) })}
              </Text>
            </View>
          </View>
        ) : (
          <View style={s.emptyCard}>
            <Text style={s.emptyEmoji}>🌸</Text>
            <Text style={s.emptyTitle}>{t("ct_no_data_title")}</Text>
            <Text style={s.emptyDesc}>{t("ct_no_data_desc")}</Text>
          </View>
        )}

        {/* Mark period today */}
        <TouchableOpacity style={s.periodBtn} onPress={markToday} activeOpacity={0.85}>
          <Ionicons name="water" size={18} color="#fff" />
          <Text style={s.periodBtnTxt}>{t("ct_period_today")}</Text>
        </TouchableOpacity>

        {/* Calendar */}
        <View style={s.calNav}>
          <TouchableOpacity onPress={prevMonth} style={s.calNavBtn} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={20} color="#EC4899" />
          </TouchableOpacity>
          <Text style={s.calNavLbl}>
            {new Date(calYear, calMonth, 1).toLocaleString("default", { month: "long", year: "numeric" })}
          </Text>
          <TouchableOpacity onPress={nextMonth} style={s.calNavBtn} activeOpacity={0.7}>
            <Ionicons name="chevron-forward" size={20} color="#EC4899" />
          </TouchableOpacity>
        </View>

        <Text style={s.calHint}>{t("ct_tap_hint")}</Text>

        <MonthCalendar
          year={calYear}
          month={calMonth}
          dots={dots}
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
          t={t}
        />

        {/* Legend */}
        <View style={s.legendRow}>
          {[
            { color: DOT_COLORS.period,            label: t("ct_legend_period") },
            { color: DOT_COLORS.predicted_period,  label: t("ct_legend_predicted") },
            { color: DOT_COLORS.ovulation,         label: t("ct_legend_ovulation") },
            { color: DOT_COLORS.fertile,           label: t("ct_legend_fertile") },
          ].map((item, i) => (
            <View key={i} style={s.legendItem}>
              <View style={[s.legendDot, { backgroundColor: item.color }]} />
              <Text style={s.legendTxt}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* Phase details */}
        {cycleInfo && moodInfo && (
          <View style={s.phaseCard}>
            <View style={[s.phaseHeader, { backgroundColor: phaseColor + "33" }]}>
              <Text style={s.phaseHeaderEmoji}>{moodInfo.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.phaseHeaderTitle}>
                  {t("phase_" + cycleInfo.phase.toLowerCase())} {t("cycle_phase_suffix")}
                </Text>
                <Text style={s.phaseHeaderSub}>{t(moodInfo.mood)}</Text>
              </View>
            </View>

            <View style={s.section}>
              <Text style={s.sectionTitle}>{t("ct_why_section")}</Text>
              <Text style={s.sectionBody}>{t(moodInfo.why)}</Text>
            </View>
            <View style={s.divider} />
            <View style={s.section}>
              <Text style={s.sectionTitle}>{t("ct_food_advice")}</Text>
              <Text style={s.sectionBody}>{t(getFoodAdvice(cycleInfo.phase))}</Text>
            </View>
            <View style={s.divider} />
            <View style={s.section}>
              <Text style={s.sectionTitle}>{t("ct_workout_advice")}</Text>
              <Text style={s.sectionBody}>{t(getWorkoutAdvice(cycleInfo.phase))}</Text>
            </View>
            <View style={s.divider} />
            <View style={s.section}>
              <Text style={s.sectionTitle}>{t("ct_mood_energy")}</Text>
              <Text style={s.sectionBody}>{t(getPhaseAdvice(cycleInfo.phase))}</Text>
            </View>
            {getCalorieAdjustment(cycleInfo.phase) > 0 && (
              <>
                <View style={s.divider} />
                <View style={s.section}>
                  <Text style={s.calorieText}>
                    {t("ct_calorie_adj").replace("{{n}}", getCalorieAdjustment(cycleInfo.phase))}
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* Calorie calculator link */}
        <View style={s.calorieLink}>
          <View style={{ marginBottom: 12 }}>
            <Text style={s.calorieLinkTitle}>{t("ct_calorie_link")}</Text>
            <Text style={s.calorieLinkText}>{t("ct_calorie_link_text")}</Text>
          </View>
          <TouchableOpacity style={s.calorieLinkBtn} onPress={() => router.push("/tools/calorieCalculator")} activeOpacity={0.85}>
            <Text style={s.calorieLinkBtnTxt}>{t("ct_open_arrow")}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 50 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  container: { paddingTop: 56, paddingHorizontal: 18 },

  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  backBtn: { padding: 6 },
  settingsBtn: { padding: 6 },
  title: { fontSize: 22, fontWeight: "800", color: "#1F2937" },

  // ── Status card ──
  statusCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 18,
    gap: 16,
    marginBottom: 14,
    borderWidth: 2,
    shadowColor: "#EC4899",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  phaseRing: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  phaseEmoji: { fontSize: 26 },
  cycleDay: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  cycleLengthLbl: { fontSize: 11, color: "#9CA3AF", fontWeight: "600" },
  statusInfo: { flex: 1, gap: 4 },
  phaseName: { fontSize: 16, fontWeight: "700" },
  statusSub: { fontSize: 13, color: "#6B7280" },

  // ── Empty state ──
  emptyCard: { backgroundColor: "#fff", borderRadius: 24, padding: 28, alignItems: "center", marginBottom: 14 },
  emptyEmoji: { fontSize: 44, marginBottom: 8 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#1F2937", marginBottom: 6 },
  emptyDesc: { fontSize: 14, color: "#6B7280", textAlign: "center", lineHeight: 20 },

  // ── Period button ──
  periodBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#EC4899",
    borderRadius: 18,
    paddingVertical: 14,
    marginBottom: 18,
    shadowColor: "#EC4899",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  periodBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },

  // ── Calendar nav ──
  calNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  calNavBtn: { padding: 8 },
  calNavLbl: { fontSize: 15, fontWeight: "700", color: "#1F2937" },
  calHint: { fontSize: 11, color: "#9CA3AF", textAlign: "center", marginBottom: 8, fontStyle: "italic" },

  // ── Calendar card ──
  calCard: { backgroundColor: "#fff", borderRadius: 20, padding: 14, marginBottom: 14, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  calMonth: { fontSize: 14, fontWeight: "700", color: "#1F2937", textAlign: "center", marginBottom: 10 },
  calDayLabels: { flexDirection: "row", marginBottom: 4 },
  calDayLbl: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700", color: "#9CA3AF" },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: { width: "14.28%", aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: 50, position: "relative" },
  calCellToday: { borderWidth: 1.5, borderColor: "#EC4899" },
  calCellSelected: { backgroundColor: "#EC489933" },
  calDot: { position: "absolute", top: 4, right: 4, width: 5, height: 5, borderRadius: 3 },
  calDayNum: { fontSize: 13, color: "#374151", fontWeight: "500" },
  calDayToday: { color: "#EC4899", fontWeight: "800" },
  calDaySelected: { fontWeight: "800" },

  // ── Legend ──
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendTxt: { fontSize: 11, color: "#6B7280" },

  // ── Phase card ──
  phaseCard: { backgroundColor: "#fff", borderRadius: 24, padding: 20, marginBottom: 18, shadowColor: "#6D28D9", shadowOpacity: 0.08, shadowRadius: 10, elevation: 4 },
  phaseHeader: { flexDirection: "row", alignItems: "center", borderRadius: 16, padding: 14, marginBottom: 14, gap: 12 },
  phaseHeaderEmoji: { fontSize: 30 },
  phaseHeaderTitle: { fontSize: 17, fontWeight: "700", color: "#1F2937" },
  phaseHeaderSub: { fontSize: 13, color: "#4B5563", marginTop: 2 },
  section: { paddingVertical: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#374151", marginBottom: 5 },
  sectionBody: { fontSize: 14, color: "#6B7280", lineHeight: 21 },
  divider: { height: 1, backgroundColor: "#F3F4F6" },
  calorieText: { fontSize: 14, color: "#92400E", fontWeight: "600" },

  // ── Calorie link ──
  calorieLink: { backgroundColor: "#FFF7ED", borderRadius: 20, padding: 18, marginBottom: 18, borderWidth: 1, borderColor: "#FED7AA" },
  calorieLinkTitle: { fontSize: 14, fontWeight: "700", color: "#92400E", marginBottom: 6 },
  calorieLinkText: { fontSize: 13, color: "#B45309", lineHeight: 20 },
  calorieLinkBtn: { backgroundColor: "#F97316", paddingVertical: 11, borderRadius: 14, alignItems: "center" },
  calorieLinkBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 14 },

  // ── Settings modal ──
  settingsSheet: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 28, paddingBottom: 44 },
  dragHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", alignSelf: "center", marginBottom: 20 },
  settingsTitle: { fontSize: 20, fontWeight: "800", color: "#1F2937", marginBottom: 24, textAlign: "center" },
  stepperRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  stepperLabel: { fontSize: 15, fontWeight: "600", color: "#374151", flex: 1 },
  stepperControls: { flexDirection: "row", alignItems: "center", gap: 16 },
  stepperBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#FCE7F3", alignItems: "center", justifyContent: "center" },
  stepperBtnDisabled: { backgroundColor: "#F3F4F6" },
  stepperValue: { fontSize: 20, fontWeight: "800", color: "#1F2937", minWidth: 36, textAlign: "center" },
  saveBtn: { backgroundColor: "#EC4899", borderRadius: 16, paddingVertical: 15, alignItems: "center", marginTop: 8 },
  saveBtnTxt: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
