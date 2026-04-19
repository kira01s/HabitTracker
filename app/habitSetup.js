import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { habits as ALL_HABITS } from "../data/habits";
import { useHabits } from "../context/HabitContext";
import { useLanguage } from "../context/LanguageContext";
import { useFontFamily } from "../constants/fonts";
import { scheduleHabitReminder } from "../utils/habitNotifications";

// ── Mini Calendar Picker (popup) ──────────────────────────────

function CalendarPicker({ value, onChange }) {
  const { t } = useLanguage();
  const months = t("months");
  const days = t("cal_day_labels");
  const today = new Date();
  const parsed = value ? (() => { const [d,m,y] = value.split("/"); return new Date(+y,+m-1,+d); })() : null;
  const [show, setShow] = useState(false);
  const [viewYear,  setViewYear]  = useState(parsed?.getFullYear()  ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.getMonth()     ?? today.getMonth());

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = Array.from({ length: startOffset + daysInMonth }, (_, i) =>
    i < startOffset ? null : i - startOffset + 1
  );

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  const select = (day) => {
    if (!day) return;
    const dd = String(day).padStart(2,"0");
    const mm = String(viewMonth + 1).padStart(2,"0");
    onChange(`${dd}/${mm}/${viewYear}`);
    setShow(false);
  };

  const isSelected = (day) => {
    if (!day || !parsed) return false;
    return parsed.getDate() === day && parsed.getMonth() === viewMonth && parsed.getFullYear() === viewYear;
  };
  const isPast = (day) => {
    if (!day) return false;
    return new Date(viewYear, viewMonth, day) < today;
  };

  return (
    <View>
      {/* Field — tap to open */}
      <TouchableOpacity style={cal.field} onPress={() => setShow(s => !s)} activeOpacity={0.75}>
        <Text style={value ? cal.fieldTxt : cal.fieldPlaceholder}>
          {value ? `📅  ${value}` : t("cal_picker_placeholder")}
        </Text>
        <Text style={cal.fieldArrow}>{show ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {/* Popup calendar */}
      {show && (
        <View style={cal.popup}>
          {/* Header */}
          <View style={cal.header}>
            <TouchableOpacity onPress={prevMonth} style={cal.navBtn}>
              <Text style={cal.navTxt}>‹</Text>
            </TouchableOpacity>
            <Text style={cal.monthTxt}>{months[viewMonth]} {viewYear}</Text>
            <TouchableOpacity onPress={nextMonth} style={cal.navBtn}>
              <Text style={cal.navTxt}>›</Text>
            </TouchableOpacity>
          </View>
          {/* Day labels */}
          <View style={cal.dayLabels}>
            {days.map((d, i) => <Text key={i} style={cal.dayLbl}>{d}</Text>)}
          </View>
          {/* Grid */}
          <View style={cal.grid}>
            {cells.map((day, i) => (
              <TouchableOpacity
                key={i}
                style={[cal.cell, isSelected(day) && cal.cellSelected, isPast(day) && !isSelected(day) && cal.cellPast]}
                onPress={() => select(day)}
                disabled={!day || isPast(day)}
                activeOpacity={0.75}
              >
                <Text style={[cal.cellTxt, isSelected(day) && cal.cellTxtSelected, isPast(day) && cal.cellTxtPast]}>
                  {day ?? ""}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {value && (
            <TouchableOpacity onPress={() => { onChange(""); setShow(false); }} style={cal.clearBtn}>
              <Text style={cal.clearTxt}>{t("cal_picker_clear")}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const cal = StyleSheet.create({
  field: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#F7F7F7", borderRadius: 15, paddingHorizontal: 14, paddingVertical: 14 },
  fieldTxt: { fontSize: 15, color: "#333", fontWeight: "600" },
  fieldPlaceholder: { fontSize: 15, color: "#bbb" },
  fieldArrow: { fontSize: 12, color: "#7C3AED", fontWeight: "700" },
  popup: { backgroundColor: "white", borderRadius: 16, padding: 12, marginTop: 6, borderWidth: 1, borderColor: "#E5E7EB", shadowColor: "#6D28D9", shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  navBtn: { padding: 6 },
  navTxt: { fontSize: 22, color: "#7C3AED", fontWeight: "700", lineHeight: 24 },
  monthTxt: { fontSize: 14, fontWeight: "700", color: "#2F3A4A" },
  dayLabels: { flexDirection: "row", marginBottom: 4 },
  dayLbl: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700", color: "#9CA3AF" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "14.28%", aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: 50 },
  cellSelected: { backgroundColor: "#7C3AED" },
  cellPast: { opacity: 0.35 },
  cellTxt: { fontSize: 13, color: "#374151", fontWeight: "500" },
  cellTxtSelected: { color: "white", fontWeight: "700" },
  cellTxtPast: { color: "#9CA3AF" },
  clearBtn: { marginTop: 10, alignItems: "center", paddingVertical: 8, backgroundColor: "#FFF1F2", borderRadius: 10 },
  clearTxt: { fontSize: 13, color: "#7C3AED", fontWeight: "700" },
});

const formatThousands = (val) => {
  const digits = val.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const PARAM_LABEL_KEYS = {
  "Max cups per day":        "param_max_cups",
  "Challenge duration":      "param_challenge_duration",
  "Healthy meals per day":   "param_meals_per_day",
  "Daily protein goal (g)":  "param_protein_goal",
  "Max sugar per day (g)":   "param_max_sugar",
  "Daily steps goal":        "param_steps_goal",
  "Daily distance goal":     "param_distance_goal",
  "Session duration (min)":  "param_session_duration",
  "Minutes per day":         "param_minutes_per_day",
  "Pages per day":           "param_pages_per_day",
  "Hours per day":           "param_hours_per_day",
  "Times per day":           "param_times_per_day",
  "Times per week":          "param_times_per_week",
  "Laps per session":        "param_laps_per_session",
  "Daily limit to quit":     "param_quit_limit",
};

export default function HabitSetup() {
  const { habit, emoji, tools, habitQueue } = useLocalSearchParams();
  const { habits, addHabit } = useHabits();
  const { t } = useLanguage();
  const { bold, semi } = useFontFamily();

  const habitData = ALL_HABITS.find((h) => h.name === habit);
  const params = habitData?.params || [
    {
      key: "goal",
      label: t("goal_label_setup"),
      placeholder: t("goal_placeholder_setup"),
      unit: "",
      keyboardType: "default",
    },
    {
      key: "days",
      label: t("challenge_duration"),
      placeholder: "30",
      unit: t("days_unit"),
      keyboardType: "numeric",
    },
  ];

  // toolNote & toolLink — dacă habitData le are, le afișăm
  const toolNote = habitData?.toolNoteKey ? t(habitData.toolNoteKey) : (habitData?.toolNote || null);
  const toolLink = habitData?.toolLink || null;
  const toolLinkLabel = habitData?.toolLinkLabelKey ? t(habitData.toolLinkLabelKey) : (habitData?.toolLinkLabel || t("open_tool"));
  const [values, setValues] = useState({});
  const [normHint, setNormHint] = useState(null); // { value, unit, param }
  const [durationParts, setDurationParts] = useState({}); // { [key]: { h: "", m: "" } }

  const setDurationPart = (key, part, val) => {
    const cleaned = val.replace(/\D/g, "");
    setDurationParts((prev) => {
      const next = { ...prev, [key]: { ...(prev[key] || { h: "", m: "" }), [part]: cleaned } };
      const h = parseInt(next[key].h || "0");
      const m = parseInt(next[key].m || "0");
      const total = h * 60 + m;
      setValue(key, total > 0 ? total.toString() : "");
      return next;
    });
  };

  // Reminder
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);

  // Frequency selection
  const WEEK_DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const weekDayLabels = t("setup_week_days");
  const [scheduleType, setScheduleType] = useState("everyday"); // "everyday" | "specific"
  const [selectedDays, setSelectedDays] = useState([]);
  const [gymNotes, setGymNotes] = useState({}); // { "Mon": "Legs: squats...", ... }
  const isGym = habit === "Go to the gym";

  // Load auto-fill norm from calculator storage each time screen focuses
  useFocusEffect(
    useCallback(() => {
      const loadNorm = async () => {
        if (!habitData?.autoFillKey) return;
        try {
          const raw = await AsyncStorage.getItem(habitData.autoFillKey);
          if (!raw) return;
          const data = JSON.parse(raw);
          let value;
          if (typeof data === "number") {
            // water: value in ml
            value = Math.round(data);
          } else if (habitData.autoFillExtract) {
            value = habitData.autoFillExtract(data);
          }
          if (value && !isNaN(value)) {
            setNormHint({ value: Math.round(value), unit: habitData.autoFillUnit || "", param: habitData.autoFillParam });
          }
        } catch (_) {}
      };
      loadNorm();
    }, [habitData]),
  );

  const toggleDay = (day) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const setValue = (key, val) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const saveHabit = async () => {
    try {
      const exists = habits.find((h) => h.name === habit);
      if (!exists) {
        let days;
        if (values["days"] || values["duration"]) {
          days = parseInt(values["days"] || values["duration"]);
        } else if (values["targetDate"]) {
          const [dd, mm, yyyy] = values["targetDate"].split("/");
          const target = new Date(parseInt(yyyy), parseInt(mm) - 1, parseInt(dd));
          const now = new Date();
          days = Math.max(1, Math.ceil((target - now) / (1000 * 60 * 60 * 24)));
        } else {
          days = 30;
        }
        const scheduleData = scheduleType === "specific" && selectedDays.length > 0
          ? { scheduleDays: selectedDays, ...(isGym && Object.keys(gymNotes).length > 0 ? { gymNotes } : {}) }
          : {};
        const habitKey = habit;
        const reminderData = reminderEnabled
          ? { reminder: { hour: reminderHour, minute: reminderMinute } }
          : {};

        // Auto-fill from calculator: persist norm into habit params
        let autoParams = {};
        if (habitData?.autoFillKey) {
          try {
            const raw = await AsyncStorage.getItem(habitData.autoFillKey);
            if (raw) {
              const data = JSON.parse(raw);
              if (habitData.autoFillParam && habitData.autoFillExtract) {
                const val = habitData.autoFillExtract(data);
                if (val) autoParams[habitData.autoFillParam] = String(Math.round(val));
              } else if (typeof data === "number" && habitData.name === "Drink water") {
                // water: save as dailyGoal
                autoParams["dailyGoal"] = String(Math.round(data));
              }
            }
          } catch (_) {}
        }

        await addHabit({
          name: habit,
          ...(habitData?.nameKey ? { nameKey: habitData.nameKey } : {}),
          emoji: emoji || "⭐",
          tools: tools ? JSON.parse(tools) : [],
          params: { ...autoParams, ...values, ...scheduleData, ...reminderData },
          goalDays: days,
          daysLeft: days,
          startDate: new Date().toISOString(),
          streak: 0,
          lastCompletedDate: null,
        });

        if (reminderEnabled) {
          await scheduleHabitReminder(habitKey, habit, emoji || "⭐", reminderHour, reminderMinute);
        }
      }
      const queue = habitQueue ? JSON.parse(habitQueue) : [];
      if (queue.length > 0) {
        const [next, ...rest] = queue;
        router.replace({
          pathname: "/habitSetup",
          params: {
            habit:      next.name,
            emoji:      next.emoji,
            tools:      JSON.stringify(next.tools),
            habitQueue: JSON.stringify(rest),
          },
        });
      } else {
        router.replace("/(tabs)/home");
      }
    } catch (e) {
      console.log(e);
    }
  };

  // Params care nu sunt "days" (days e mereu prezent)
  const nonDayParams = params.filter((p) => p.key !== "days");
  const hasDaysParam = params.some((p) => p.key === "days");
  const queue = habitQueue ? JSON.parse(habitQueue) : [];
  const isFromQuiz = !!habitQueue;
  const totalInQueue = queue.length + 1; // current + remaining
  const allFilled = params
    .filter((p) => !p.optional)
    .every((p) => values[p.key] && values[p.key].trim() !== "");

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <View style={styles.topBar}>
        {!isFromQuiz && (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <Text style={styles.backArrow}>‹</Text>
            <Text style={styles.backText}>{t("back")}</Text>
          </TouchableOpacity>
        )}
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.emoji}>{emoji || "⭐"}</Text>
          <Text style={[styles.title, { fontFamily: bold }]}>{habitData?.nameKey ? t(habitData.nameKey) : habit}</Text>
          <Text style={[styles.subtitle, { fontFamily: semi }]}>{t("set_challenge")}</Text>
          {isFromQuiz && (
            <Text style={styles.quizProgress}>
              {t("setup_habits_left", { n: queue.length })}
            </Text>
          )}

          {/* ── TOOL NOTE BANNER ── */}
          {toolNote && (
            <View style={styles.toolBanner}>
              <Ionicons
                name="link"
                size={18}
                color="#7C3AED"
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.toolBannerText}>{toolNote}</Text>
                {toolLink && (
                  <TouchableOpacity
                    onPress={() => router.push({ pathname: toolLink, params: { fromHabit: habit } })}
                    style={styles.toolBannerBtn}
                  >
                    <Text style={styles.toolBannerBtnText}>
                      {toolLinkLabel} →
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* CARD */}
          <View style={styles.card}>
            {params.map((param) => (
              <View key={param.key} style={styles.fieldGroup}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <Text style={styles.label}>
                    {PARAM_LABEL_KEYS[param.label] ? t(PARAM_LABEL_KEYS[param.label]) : param.label}
                  </Text>
                  {param.optional && (
                    <Text style={{ fontSize: 11, color: "#A78BFA", fontWeight: "600" }}>
                      {t("optional_label")}
                    </Text>
                  )}
                </View>
                {param.key === "targetDate" ? (
                  <CalendarPicker
                    value={values["targetDate"] || ""}
                    onChange={(v) => setValue("targetDate", v)}
                  />
                ) : param.unit === "min" ? (
                  <View style={styles.durationRow}>
                    <View style={styles.durationPart}>
                      <TextInput
                        style={styles.durationInput}
                        placeholder="0"
                        placeholderTextColor="#bbb"
                        keyboardType="numeric"
                        value={(durationParts[param.key] || {}).h || ""}
                        onChangeText={(val) => setDurationPart(param.key, "h", val)}
                      />
                      <Text style={styles.durationUnit}>h</Text>
                    </View>
                    <Text style={styles.durationSep}>:</Text>
                    <View style={styles.durationPart}>
                      <TextInput
                        style={styles.durationInput}
                        placeholder="00"
                        placeholderTextColor="#bbb"
                        keyboardType="numeric"
                        value={(durationParts[param.key] || {}).m || ""}
                        onChangeText={(val) => setDurationPart(param.key, "m", val)}
                      />
                      <Text style={styles.durationUnit}>min</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.input}
                      placeholder={param.placeholder}
                      placeholderTextColor="#bbb"
                      keyboardType={param.keyboardType || "default"}
                      value={
                        param.keyboardType === "numeric"
                          ? formatThousands(values[param.key] || "")
                          : values[param.key] || ""
                      }
                      onChangeText={(val) => {
                        const raw = param.keyboardType === "numeric"
                          ? val.replace(/\./g, "")
                          : val;
                        setValue(param.key, raw);
                      }}
                    />
                    {param.unit ? (
                      <View style={styles.unitBadge}>
                        <Text style={styles.unitText}>
                          {param.unit === "days" ? t("days_unit") : param.unit}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                )}
                {/* Norm hint from calculator */}
                {normHint && normHint.param === param.key && (
                  <TouchableOpacity
                    style={styles.normHint}
                    onPress={() => setValue(param.key, String(normHint.value))}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.normHintTxt}>
                      {t("setup_norm_hint", { n: normHint.value, unit: normHint.unit })}
                    </Text>
                    <Text style={styles.normHintApply}>{t("setup_norm_apply")} →</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            {/* QUICK OPTIONS pentru days */}
            {hasDaysParam && (
              <>
                <Text style={styles.quickLabel}>{t("quick_duration")}</Text>
                <View style={styles.quickRow}>
                  {["7", "14", "21", "30", "60", "90"].map((d) => (
                    <TouchableOpacity
                      key={d}
                      style={[
                        styles.quickChip,
                        values["days"] === d && styles.quickChipActive,
                      ]}
                      onPress={() => setValue("days", d)}
                    >
                      <Text
                        style={[
                          styles.quickChipText,
                          values["days"] === d && styles.quickChipTextActive,
                        ]}
                      >
                        {d}d
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* ── FREQUENCY SECTION ── */}
            <View style={styles.freqSection}>
              <Text style={styles.freqTitle}>{t("setup_frequency_title")}</Text>
              <View style={styles.freqToggleRow}>
                <TouchableOpacity
                  style={[styles.freqBtn, scheduleType === "everyday" && styles.freqBtnActive]}
                  onPress={() => { setScheduleType("everyday"); setSelectedDays([]); }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.freqBtnTxt, scheduleType === "everyday" && styles.freqBtnTxtActive]} numberOfLines={1} adjustsFontSizeToFit>
                    {t("setup_every_day")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.freqBtn, scheduleType === "specific" && styles.freqBtnActive]}
                  onPress={() => setScheduleType("specific")}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.freqBtnTxt, scheduleType === "specific" && styles.freqBtnTxtActive]} numberOfLines={1} adjustsFontSizeToFit>
                    {t("setup_specific_days")}
                  </Text>
                </TouchableOpacity>
              </View>

              {scheduleType === "specific" && (
                <>
                  <View style={styles.dayRow}>
                    {WEEK_DAYS.map((day, di) => (
                      <TouchableOpacity
                        key={day}
                        style={[styles.dayChip, selectedDays.includes(day) && styles.dayChipActive]}
                        onPress={() => toggleDay(day)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.dayChipTxt, selectedDays.includes(day) && styles.dayChipTxtActive]}>
                          {weekDayLabels[di]}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {selectedDays.length === 0 && (
                    <Text style={styles.dayHint}>{t("setup_days_hint")}</Text>
                  )}

                  {/* Gym workout notes per day */}
                  {isGym && selectedDays.length > 0 && (
                    <View style={styles.gymNotesWrap}>
                      <Text style={styles.gymNotesTitle}>💪  {t("setup_gym_title")}</Text>
                      <Text style={styles.gymNotesSub}>{t("setup_gym_desc")}</Text>
                      {selectedDays.map((day) => (
                        <View key={day} style={styles.gymNoteRow}>
                          <View style={styles.gymNoteDay}>
                            <Text style={styles.gymNoteDayTxt}>{day}</Text>
                          </View>
                          <TextInput
                            style={styles.gymNoteInput}
                            placeholder={t("setup_gym_placeholder")}
                            placeholderTextColor="#bbb"
                            value={gymNotes[day] || ""}
                            onChangeText={(v) => setGymNotes((prev) => ({ ...prev, [day]: v }))}
                            multiline
                          />
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}
            </View>

            {/* ── REMINDER SECTION ── */}
            <View style={styles.reminderSection}>
              <TouchableOpacity
                style={styles.reminderToggleRow}
                onPress={() => setReminderEnabled((v) => !v)}
                activeOpacity={0.8}
              >
                <View style={styles.reminderToggleLeft}>
                  <Text style={styles.reminderIcon}>🔔</Text>
                  <Text style={styles.reminderTitle}>{t("daily_reminder")}</Text>
                </View>
                <View style={[styles.toggleTrack, reminderEnabled && styles.toggleTrackOn]}>
                  <View style={[styles.toggleThumb, reminderEnabled && styles.toggleThumbOn]} />
                </View>
              </TouchableOpacity>

              {reminderEnabled && (
                <View style={styles.timePicker}>
                  <Text style={styles.timePickerLabel}>{t("remind_me_at")}</Text>
                  <View style={styles.timePickerRow}>
                    {/* Hour */}
                    <View style={styles.timeUnit}>
                      <TouchableOpacity
                        style={styles.timeBtn}
                        onPress={() => setReminderHour((h) => (h + 1) % 24)}
                      >
                        <Text style={styles.timeBtnTxt}>▲</Text>
                      </TouchableOpacity>
                      <Text style={styles.timeValue}>
                        {String(reminderHour).padStart(2, "0")}
                      </Text>
                      <TouchableOpacity
                        style={styles.timeBtn}
                        onPress={() => setReminderHour((h) => (h - 1 + 24) % 24)}
                      >
                        <Text style={styles.timeBtnTxt}>▼</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.timeSep}>:</Text>
                    {/* Minute */}
                    <View style={styles.timeUnit}>
                      <TouchableOpacity
                        style={styles.timeBtn}
                        onPress={() => setReminderMinute((m) => (m + 5) % 60)}
                      >
                        <Text style={styles.timeBtnTxt}>▲</Text>
                      </TouchableOpacity>
                      <Text style={styles.timeValue}>
                        {String(reminderMinute).padStart(2, "0")}
                      </Text>
                      <TouchableOpacity
                        style={styles.timeBtn}
                        onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}
                      >
                        <Text style={styles.timeBtnTxt}>▼</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* START BUTTON */}
            <TouchableOpacity
              style={[styles.button, !allFilled && styles.buttonDisabled]}
              onPress={saveHabit}
              disabled={!allFilled}
            >
              <Text style={styles.buttonText}>{t("start_challenge")}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    paddingTop: Platform.OS === "ios" ? 56 : 40,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backArrow: {
    fontSize: 28,
    color: "#7C3AED",
    lineHeight: 28,
    marginRight: 2,
  },
  backText: {
    fontSize: 17,
    color: "#7C3AED",
    fontWeight: "600",
  },
  content: {
    alignItems: "center",
    paddingTop: 16,
    paddingBottom: 40,
    paddingHorizontal: 22,
  },
  emoji: {
    fontSize: 60,
    marginBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#2F3A4A",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: "#888",
    marginBottom: 8,
  },
  quizProgress: {
    fontSize: 13,
    color: "#7C3AED",
    fontWeight: "600",
    marginBottom: 16,
  },

  // ── Tool banner ──
  toolBanner: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#EDE9FE",
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
    width: "100%",
    borderWidth: 1,
    borderColor: "#C4B5FD",
    alignItems: "flex-start",
  },
  toolBannerText: {
    fontSize: 13,
    color: "#5B21B6",
    lineHeight: 20,
    marginBottom: 10,
  },
  toolBannerBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  toolBannerBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 22,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  fieldGroup: {
    marginBottom: 20,
  },
  normHint: {
    marginTop: 8,
    backgroundColor: "#F5F3FF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DDD6FE",
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  normHintTxt: {
    fontSize: 13,
    color: "#5B21B6",
    fontWeight: "600",
  },
  normHintApply: {
    fontSize: 12,
    color: "#7C3AED",
    fontWeight: "700",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  durationPart: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F7F7F7",
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 4,
    gap: 6,
  },
  durationInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    paddingVertical: 10,
    minWidth: 40,
  },
  durationUnit: {
    fontSize: 14,
    color: "#7C3AED",
    fontWeight: "700",
  },
  durationSep: {
    fontSize: 22,
    fontWeight: "700",
    color: "#D1D5DB",
  },
  input: {
    flex: 1,
    backgroundColor: "#F7F7F7",
    padding: 14,
    borderRadius: 15,
    fontSize: 16,
    color: "#333",
  },
  unitBadge: {
    backgroundColor: "#FFE8F0",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  unitText: {
    fontSize: 13,
    color: "#7C3AED",
    fontWeight: "700",
  },
  quickLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 10,
  },
  quickRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 24,
  },
  quickChip: {
    backgroundColor: "#F7F7F7",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  quickChipActive: {
    backgroundColor: "#7C3AED",
  },
  quickChipText: {
    fontSize: 13,
    color: "#555",
    fontWeight: "600",
  },
  quickChipTextActive: {
    color: "white",
  },
  button: {
    backgroundColor: "#7C3AED",
    padding: 18,
    borderRadius: 25,
    alignItems: "center",
  },
  buttonDisabled: {
    backgroundColor: "#FFBDCA",
  },
  buttonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
  },

  // Frequency
  freqSection: {
    marginBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 20,
  },
  freqTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 12,
  },
  freqToggleRow: {
    flexDirection: "row",
    backgroundColor: "#F7F7F7",
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  freqBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
  },
  freqBtnActive: { backgroundColor: "#7C3AED" },
  freqBtnTxt:    { fontSize: 13, fontWeight: "700", color: "#999" },
  freqBtnTxtActive: { color: "white" },
  dayRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
    marginBottom: 8,
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
  },
  dayChipActive: {
    backgroundColor: "#7C3AED",
    borderColor: "#7C3AED",
  },
  dayChipTxt: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
  },
  dayChipTxtActive: {
    color: "white",
  },
  dayHint: {
    fontSize: 12,
    color: "#9CA3AF",
    fontStyle: "italic",
    marginTop: 4,
  },

  // Reminder
  reminderSection: {
    marginBottom: 24,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 20,
  },
  reminderToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reminderToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  reminderIcon: { fontSize: 18 },
  reminderTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },
  toggleTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#D1D5DB",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  toggleTrackOn: { backgroundColor: "#7C3AED" },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "white",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleThumbOn: { alignSelf: "flex-end" },
  timePicker: {
    marginTop: 16,
    alignItems: "center",
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  timePickerLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#7C3AED",
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  timePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timeUnit: { alignItems: "center", gap: 4 },
  timeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  timeBtnTxt: {
    fontSize: 16,
    color: "#7C3AED",
    fontWeight: "700",
  },
  timeValue: {
    fontSize: 36,
    fontWeight: "800",
    color: "#2F3A4A",
    minWidth: 56,
    textAlign: "center",
  },
  timeSep: {
    fontSize: 36,
    fontWeight: "800",
    color: "#9CA3AF",
    marginBottom: 4,
  },

  // Gym notes
  gymNotesWrap: {
    marginTop: 16,
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#DDD6FE",
  },
  gymNotesTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#5B21B6",
    marginBottom: 4,
  },
  gymNotesSub: {
    fontSize: 12,
    color: "#8B5CF6",
    marginBottom: 12,
  },
  gymNoteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  gymNoteDay: {
    width: 40,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 10,
  },
  gymNoteDayTxt: {
    fontSize: 12,
    fontWeight: "800",
    color: "white",
  },
  gymNoteInput: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#374151",
    borderWidth: 1,
    borderColor: "#DDD6FE",
    minHeight: 42,
  },
});
