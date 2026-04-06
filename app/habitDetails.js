import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

import { Svg, Rect, Text as SvgText, G } from "react-native-svg";

import { useHabits } from "../context/HabitContext";
import { habits as ALL_HABITS } from "../data/habits";

const CATEGORY_KEYS = {
  Health: "cat_health", Fitness: "cat_fitness", Sleep: "cat_sleep",
  Mental: "cat_mental", Learning: "cat_learning", Productivity: "cat_productivity",
  Lifestyle: "cat_lifestyle", Finance: "cat_finance", "Break habits": "cat_break",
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
};
import { useLanguage } from "../context/LanguageContext";
import { useFontFamily } from "../constants/fonts";
import { NotesHistory } from "../components/habitDetails/NotesHistory";
import { WeeklyStatsCard } from "../components/habitDetails/WeeklyStatsCard";
import { MonthlyProgressChart } from "../components/habitDetails/MonthlyProgressChart";
import { WaterTracker } from "../components/habitDetails/WaterTracker";
import { SmokingTracker } from "../components/habitDetails/SmokingTracker";
import { FastingTracker } from "../components/habitDetails/FastingTracker";
import { TasksTracker } from "../components/habitDetails/TasksTracker";
import { LanguageTracker } from "../components/habitDetails/LanguageTracker";
import { SleepTrackerEmbed } from "../components/habitDetails/SleepTracker";
import { FinanceTracker } from "../components/habitDetails/FinanceTracker";
import { CountableTracker } from "../components/habitDetails/CountableTracker";
import { DurationTracker } from "../components/habitDetails/DurationTracker";
import { GymNotesCard } from "../components/habitDetails/GymNotesCard";
import { SimpleTracker } from "../components/habitDetails/SimpleTracker";
import { CalorieBurnCard } from "../components/habitDetails/CalorieBurnCard";
import { InlineCalorieCalculator } from "../components/habitDetails/InlineCalorieCalculator";
import { StepsTracker } from "../components/habitDetails/StepsTracker";
import BirthdatePicker from "../components/BirthdatePicker";
import { scheduleHabitReminder, cancelHabitReminder } from "../utils/habitNotifications";
import {
  getCalorieAdjustment,
  getCyclePhase,
  getMoodInfo,
  getPhaseAdvice,
} from "../utils/cycleCalculations";

const TODAY = new Date().toDateString();

async function saveHabitNote(habitKey, note) {
  if (!note?.trim()) return;
  try {
    const key = `habit_notes_${habitKey}`;
    const raw = await AsyncStorage.getItem(key);
    const notes = raw ? JSON.parse(raw) : [];
    notes.unshift({ date: new Date().toDateString(), note: note.trim(), timestamp: Date.now() });
    await AsyncStorage.setItem(key, JSON.stringify(notes.slice(0, 30)));
  } catch (_) {}
}

// NotesHistory extracted to components/habitDetails/NotesHistory.js

// WeeklyStatsCard extracted to components/habitDetails/WeeklyStatsCard.js

// MonthlyProgressChart extracted to components/habitDetails/MonthlyProgressChart.js

// usePulse + WaterCup extracted to components/habitDetails/WaterTracker.js

// WaterTracker extracted to components/habitDetails/WaterTracker.js

// SmokingTracker extracted to components/habitDetails/SmokingTracker.js

// FastingTracker extracted to components/habitDetails/FastingTracker.js

// TasksTracker extracted to components/habitDetails/TasksTracker.js

// LanguageTracker extracted to components/habitDetails/LanguageTracker.js

// SleepTrackerEmbed extracted to components/habitDetails/SleepTracker.js

// FinanceTracker extracted to components/habitDetails/FinanceTracker.js

// CountableTracker extracted to components/habitDetails/CountableTracker.js

// DurationTracker extracted to components/habitDetails/DurationTracker.js

// GymNotesCard extracted to components/habitDetails/GymNotesCard.js

// SimpleTracker extracted to components/habitDetails/SimpleTracker.js

// CalorieBurnCard extracted to components/habitDetails/CalorieBurnCard.js

// InlineCalorieCalculator extracted to components/habitDetails/InlineCalorieCalculator.js

// ─────────────────────────────────────────────────────────────
// Main HabitDetails screen
// ─────────────────────────────────────────────────────────────
export default function HabitDetails() {
  const { habitName } = useLocalSearchParams();
  const { habits, addHabit, updateHabit, removeHabit, uncompleteHabit } = useHabits();
  const { t } = useLanguage();
  const { bold, semi } = useFontFamily();
  const [editingParam, setEditingParam] = useState(null);
  const [editingValue, setEditingValue] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [journalText, setJournalText] = useState("");
  const [journalSaved, setJournalSaved] = useState(false);
  const [editingHours, setEditingHours] = useState("0");
  const [editingMinutes, setEditingMinutes] = useState("0");
  const [localScheduleDays, setLocalScheduleDays] = useState(null);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);

  const habitDef = ALL_HABITS.find((h) => h.name === habitName);
  const savedHabit = habits.find((h) => h.name === habitName);

  const handleDelete = () => {
    const displayName = habitDef?.nameKey ? t(habitDef.nameKey) : habitName;
    Alert.alert(
      t("delete_habit_title"),
      t("delete_habit_confirm", { name: displayName }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: async () => {
            const habit = habits.find((h) => h.name === habitName);
            if (habit) {
              await cancelHabitReminder(habit.id ?? habit.name);
              await removeHabit(habit.id ?? habit.name);
            }
            router.back();
          },
        },
      ],
    );
  };

  const handleReset = () => {
    const displayName = habitDef?.nameKey ? t(habitDef.nameKey) : habitName;
    Alert.alert(
      t("reset_habit_title"),
      t("reset_habit_confirm", { name: displayName }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("reset_habit_title"),
          style: "destructive",
          onPress: async () => {
            const habit = habits.find((h) => h.name === habitName);
            if (!habit) return;
            const logKey = `habit_log_${habit.id ?? habit.name}`;
            await AsyncStorage.removeItem(logKey);
            await updateHabit(habit.id ?? habit.name, {
              streak: 0,
              daysLeft: habitDef?.duration ?? 30,
              lastCompletedDate: null,
            });
            Alert.alert("", t("reset_habit_done"));
          },
        },
      ],
    );
  };

  const handleDuplicate = () => {
    const displayName = habitDef?.nameKey ? t(habitDef.nameKey) : habitName;
    Alert.alert(
      t("duplicate_habit_title"),
      t("duplicate_habit_confirm", { name: displayName }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("duplicate_habit_title"),
          onPress: async () => {
            const habit = habits.find((h) => h.name === habitName);
            if (!habit) return;
            const copy = {
              ...habit,
              id: `${habit.id ?? habit.name}_copy_${Date.now()}`,
              name: `${habit.name} (2)`,
              streak: 0,
              daysLeft: habitDef?.duration ?? 30,
              lastCompletedDate: null,
            };
            await addHabit(copy);
            Alert.alert("", t("duplicate_habit_done"));
          },
        },
      ],
    );
  };

  useEffect(() => {
    setLocalScheduleDays(savedHabit?.params?.scheduleDays || null);
    const r = savedHabit?.params?.reminder;
    if (r) {
      setReminderEnabled(true);
      setReminderHour(r.hour ?? 8);
      setReminderMinute(r.minute ?? 0);
    } else {
      setReminderEnabled(false);
    }
  }, [savedHabit]);

  const saveReminder = async () => {
    const habit = savedHabit;
    if (!habit) return;
    const key = habit.id ?? habitName;
    if (reminderEnabled) {
      await updateHabit(habit.id ?? habitName, {
        params: { ...habit.params, reminder: { hour: reminderHour, minute: reminderMinute } },
      });
      await scheduleHabitReminder(key, habitName, habit.emoji || "⭐", reminderHour, reminderMinute);
    } else {
      const { reminder: _r, ...restParams } = habit.params || {};
      await updateHabit(habit.id ?? habitName, { params: restParams });
      await cancelHabitReminder(key);
    }
  };

  const formatDuration = (val) => {
    const m = parseInt(val) || 0;
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h}h` : `${h}h ${rem}min`;
  };

  const WEEK_DAYS_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const toggleScheduleDay = async (day) => {
    const current = localScheduleDays || [];
    const updated = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort(
          (a, b) => WEEK_DAYS_ORDER.indexOf(a) - WEEK_DAYS_ORDER.indexOf(b)
        );
    setLocalScheduleDays(updated.length ? updated : null);
    const habit = savedHabit;
    if (!habit) return;
    await updateHabit(habit.id ?? habitName, {
      params: {
        ...habit.params,
        scheduleDays: updated.length ? updated : undefined,
      },
    });
  };

  const emoji = habitDef?.emoji || savedHabit?.emoji || "⭐";
  const category = habitDef?.category || "";
  const paramDefs = habitDef?.params || [];
  const trackerType = habitDef?.trackerType || null;

  const isCompletedToday = savedHabit?.lastCompletedDate === new Date().toDateString();

  const streak = savedHabit?.streak || 0;
  const daysLeft = savedHabit?.daysLeft ?? 0;
  const goalDays = savedHabit?.goalDays || 30;
  const savedParams = savedHabit?.params || {};

  const daysCompleted = goalDays - daysLeft;

  const handleShare = async () => {
    const displayName = savedHabit?.nameKey ? t(savedHabit.nameKey) : (habitName || "");
    const msg = t("share_habit_msg")
      .replace(/{{streak}}/g, String(streak))
      .replace(/{{emoji}}/g,  emoji)
      .replace(/{{name}}/g,   displayName);
    try {
      await Share.share({ message: msg });
    } catch (_) {}
  };
  const progressPct =
    goalDays > 0 ? Math.round((daysCompleted / goalDays) * 100) : 0;

  // Detect tracker
  const isWater =
    trackerType === "water" || habitName?.toLowerCase().includes("water");
  const isSmoking =
    trackerType === "smoking" || habitName?.toLowerCase().includes("smok");
  const isFasting = trackerType === "fasting";
  const isTasks = trackerType === "tasks";
  const isLanguage = trackerType === "language";
  const isSleep = trackerType === "sleep";
  const isFinance = trackerType === "finance";
  const isSpecial =
    isWater ||
    isSmoking ||
    isFasting ||
    isTasks ||
    isLanguage ||
    isSleep ||
    isFinance;

  const firstParam = paramDefs.find((p) => p.key !== "days");
  const isSteps = firstParam?.key === "steps";
  const isCountable =
    firstParam &&
    ["timesPerDay", "mealsPerDay", "maxCups"].includes(firstParam.key);
  const isDuration =
    firstParam &&
    !isSteps &&
    ["duration", "minutes", "hours", "distance", "pages", "laps", "maxMinutes"].includes(firstParam.key);
  const isSimple = !firstParam || (!isCountable && !isDuration && !isSteps);
  const isJournalHabit =
    habitName?.toLowerCase().includes("journal") ||
    habitName?.toLowerCase().includes("meditat");

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          {editMode ? (
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => { setEditMode(false); setEditingParam(null); }}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnTxt}>{t("cancel")}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Ionicons name="chevron-back" size={22} color="#7C3AED" />
              <Text style={styles.backText}>{t("back")}</Text>
            </TouchableOpacity>
          )}

          {editMode ? (
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={async () => { await saveReminder(); setEditMode(false); setEditingParam(null); }}
              activeOpacity={0.8}
            >
              <Text style={styles.saveBtnTxt}>{t("save")}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() => setEditMode(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="pencil-outline" size={15} color="#7C3AED" />
              <Text style={styles.editBtnTxt}>{t("edit")}</Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={[styles.title, { fontFamily: bold }]}>{habitDef?.nameKey ? t(habitDef.nameKey) : habitName}</Text>
        {category ? <Text style={[styles.category, { fontFamily: semi }]}>{CATEGORY_KEYS[category] ? t(CATEGORY_KEYS[category]) : category}</Text> : null}

        {savedHabit && (
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { fontFamily: bold }]}>{t("progress_card")}</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { fontFamily: bold }]}>{streak}</Text>
                <Text style={[styles.statLabel, { fontFamily: semi }]}>{t("streak_label")}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { fontFamily: bold }]}>{daysCompleted}</Text>
                <Text style={[styles.statLabel, { fontFamily: semi }]}>{t("done_label")}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{daysLeft}</Text>
                <Text style={styles.statLabel}>{t("left_label")}</Text>
              </View>
            </View>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${progressPct}%` }]} />
            </View>
            <Text style={styles.barLabel}>
              {progressPct}% {t("complete_label")} · {goalDays} {t("days_unit")}
            </Text>
            {paramDefs
              .filter((p) => p.key !== "days" && savedParams[p.key])
              .map((p) => (
                <View key={p.key} style={styles.paramRow}>
                  <Text style={styles.paramLabel}>{PARAM_LABEL_KEYS[p.label] ? t(PARAM_LABEL_KEYS[p.label]) : p.label}</Text>
                  {editingParam === p.key ? (
                    p.unit === "min" ? (
                      // Hours + minutes dual input
                      <View style={styles.durationEditRow}>
                        <TextInput
                          style={styles.durationPartInput}
                          value={editingHours}
                          onChangeText={setEditingHours}
                          keyboardType="numeric"
                          autoFocus
                          returnKeyType="next"
                          onSubmitEditing={async () => {
                            const total = (parseInt(editingHours) || 0) * 60 + (parseInt(editingMinutes) || 0);
                            if (total > 0) {
                              await updateHabit(savedHabit.id ?? habitName, {
                                params: { ...savedParams, [p.key]: String(total) },
                              });
                            }
                            setEditingParam(null);
                          }}
                          onBlur={async () => {
                            const total = (parseInt(editingHours) || 0) * 60 + (parseInt(editingMinutes) || 0);
                            if (total > 0) {
                              await updateHabit(savedHabit.id ?? habitName, {
                                params: { ...savedParams, [p.key]: String(total) },
                              });
                            }
                            setEditingParam(null);
                          }}
                        />
                        <Text style={styles.durationPartLabel}>h</Text>
                        <TextInput
                          style={styles.durationPartInput}
                          value={editingMinutes}
                          onChangeText={setEditingMinutes}
                          keyboardType="numeric"
                          returnKeyType="done"
                        />
                        <Text style={styles.durationPartLabel}>min</Text>
                      </View>
                    ) : (
                      <View style={styles.paramEditRow}>
                        <TextInput
                          style={styles.paramInput}
                          value={editingValue}
                          onChangeText={setEditingValue}
                          keyboardType={p.keyboardType || "default"}
                          autoFocus
                          onBlur={async () => {
                            const val = editingValue.trim();
                            if (val) {
                              if (p.keyboardType === "numeric") {
                                const n = parseFloat(val);
                                if (isNaN(n) || n <= 0 || n > 99999) {
                                  Alert.alert(t("error"), t("param_invalid_value"));
                                  setEditingParam(null);
                                  return;
                                }
                              }
                              await updateHabit(
                                savedHabit.id ?? habitName,
                                { params: { ...savedParams, [p.key]: val } }
                              );
                            }
                            setEditingParam(null);
                          }}
                          returnKeyType="done"
                          onSubmitEditing={async () => {
                            const val = editingValue.trim();
                            if (val) {
                              if (p.keyboardType === "numeric") {
                                const n = parseFloat(val);
                                if (isNaN(n) || n <= 0 || n > 99999) {
                                  Alert.alert(t("error"), t("param_invalid_value"));
                                  setEditingParam(null);
                                  return;
                                }
                              }
                              await updateHabit(
                                savedHabit.id ?? habitName,
                                { params: { ...savedParams, [p.key]: val } }
                              );
                            }
                            setEditingParam(null);
                          }}
                        />
                        {p.unit ? <Text style={styles.paramUnit}>{p.unit}</Text> : null}
                      </View>
                    )
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        if (!editMode) return;
                        setEditingParam(p.key);
                        if (p.unit === "min") {
                          const total = parseInt(savedParams[p.key]) || 0;
                          setEditingHours(String(Math.floor(total / 60)));
                          setEditingMinutes(String(total % 60));
                        } else {
                          setEditingValue(savedParams[p.key] || "");
                        }
                      }}
                      activeOpacity={editMode ? 0.7 : 1}
                    >
                      <Text style={styles.paramValue}>
                        {p.unit === "min"
                          ? formatDuration(savedParams[p.key])
                          : `${savedParams[p.key]}${p.unit ? ` ${p.unit}` : ""}`}
                        {editMode ? " ✎" : ""}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}

            {/* Schedule days row */}
            {savedHabit && (localScheduleDays?.length > 0 || editMode) && (
              <View style={styles.paramRow}>
                <Text style={styles.paramLabel}>{t("hab_schedule")}</Text>
                {editMode ? (
                  <View style={styles.scheduleDaysWrap}>
                    {WEEK_DAYS_ORDER.map((day) => {
                      const active = (localScheduleDays || []).includes(day);
                      return (
                        <TouchableOpacity
                          key={day}
                          style={[styles.schedChip, active && styles.schedChipActive]}
                          onPress={() => toggleScheduleDay(day)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.schedChipTxt, active && styles.schedChipTxtActive]}>
                            {day}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.scheduleDaysWrap}>
                    {(localScheduleDays || []).map((day) => (
                      <View key={day} style={styles.schedChipActive}>
                        <Text style={styles.schedChipTxtActive}>{day}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
            {/* Reminder row */}
            <View style={styles.reminderRow}>
              <TouchableOpacity
                style={styles.reminderLeft}
                onPress={() => editMode && setReminderEnabled((v) => !v)}
                activeOpacity={editMode ? 0.8 : 1}
              >
                <Text style={styles.reminderRowIcon}>🔔</Text>
                <View>
                  <Text style={styles.reminderRowTitle}>{t("daily_reminder")}</Text>
                  <Text style={styles.reminderRowSub}>
                    {reminderEnabled
                      ? `${String(reminderHour).padStart(2, "0")}:${String(reminderMinute).padStart(2, "0")}`
                      : t("no_reminder")}
                  </Text>
                </View>
              </TouchableOpacity>
              <View style={[styles.toggleTrack, reminderEnabled && styles.toggleTrackOn]}>
                <TouchableOpacity
                  onPress={() => editMode && setReminderEnabled((v) => !v)}
                  disabled={!editMode}
                  activeOpacity={0.8}
                >
                  <View style={[styles.toggleThumb, reminderEnabled && styles.toggleThumbOn]} />
                </TouchableOpacity>
              </View>
            </View>

            {reminderEnabled && editMode && (
              <View style={styles.timePickerInline}>
                <View style={styles.timePickerRow}>
                  <View style={styles.timeUnit}>
                    <TouchableOpacity onPress={() => setReminderHour((h) => (h + 1) % 24)}>
                      <Text style={styles.timeBtnTxt}>▲</Text>
                    </TouchableOpacity>
                    <Text style={styles.timeValue}>{String(reminderHour).padStart(2, "0")}</Text>
                    <TouchableOpacity onPress={() => setReminderHour((h) => (h - 1 + 24) % 24)}>
                      <Text style={styles.timeBtnTxt}>▼</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.timeSep}>:</Text>
                  <View style={styles.timeUnit}>
                    <TouchableOpacity onPress={() => setReminderMinute((m) => (m + 5) % 60)}>
                      <Text style={styles.timeBtnTxt}>▲</Text>
                    </TouchableOpacity>
                    <Text style={styles.timeValue}>{String(reminderMinute).padStart(2, "0")}</Text>
                    <TouchableOpacity onPress={() => setReminderMinute((m) => (m - 5 + 60) % 60)}>
                      <Text style={styles.timeBtnTxt}>▼</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {savedHabit && <WeeklyStatsCard habit={savedHabit} />}
        {savedHabit && <MonthlyProgressChart habit={savedHabit} />}
        {savedHabit && isJournalHabit && (
          <View style={styles.journalCard}>
            <Text style={styles.journalCardTitle}>{t("journal_title")}</Text>
            <TextInput
              style={styles.journalInput}
              placeholder={t("home_note_placeholder")}
              placeholderTextColor="#C4B5FD"
              value={journalText}
              onChangeText={(v) => { setJournalText(v); setJournalSaved(false); }}
              multiline
              maxLength={200}
              textAlignVertical="top"
            />
            <Text style={styles.journalCharCount}>{journalText.length}/200</Text>
            <TouchableOpacity
              style={[styles.journalSaveBtn, !journalText.trim() && styles.journalSaveBtnDim]}
              onPress={async () => {
                if (!journalText.trim()) return;
                await saveHabitNote(savedHabit.id ?? savedHabit.name, journalText);
                setJournalText("");
                setJournalSaved(true);
                setTimeout(() => setJournalSaved(false), 2000);
              }}
            >
              <Text style={styles.journalSaveTxt}>
                {journalSaved ? "✓ " + t("home_note_done") : t("home_save_note")}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {savedHabit && isJournalHabit && <NotesHistory habit={savedHabit} />}

        {savedHabit && habitName?.toLowerCase().includes("gym") && (
          <GymNotesCard habit={savedHabit} editMode={editMode} />
        )}

        {savedHabit && habitDef?.caloriesBurn && (
          <CalorieBurnCard habitDef={habitDef} savedParams={savedParams} />
        )}
        {savedHabit && isWater && <WaterTracker habit={savedHabit} />}
        {savedHabit && isCompletedToday && !isSimple && (
          <TouchableOpacity
            style={styles.undoDoneBtn}
            onPress={() => uncompleteHabit(savedHabit.id ?? savedHabit.name)}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-undo-outline" size={15} color="#7C3AED" />
            <Text style={styles.undoDoneTxt}>{t("undo_done")}</Text>
          </TouchableOpacity>
        )}

        {savedHabit && isSmoking && <SmokingTracker habit={savedHabit} />}
        {savedHabit && isFasting && <FastingTracker habit={savedHabit} />}
        {savedHabit && isTasks && <TasksTracker habit={savedHabit} />}
        {savedHabit && isLanguage && <LanguageTracker habit={savedHabit} />}
        {savedHabit && isSleep && <SleepTrackerEmbed habit={savedHabit} />}
        {savedHabit && isFinance && <FinanceTracker habit={savedHabit} />}
        {savedHabit && !isSpecial && isSteps && (
          <StepsTracker habit={savedHabit} />
        )}
        {savedHabit && !isSpecial && isCountable && (
          <CountableTracker habit={savedHabit} paramDef={firstParam} />
        )}
        {savedHabit && !isSpecial && isDuration && (
          <DurationTracker habit={savedHabit} paramDef={firstParam} />
        )}
        {savedHabit && !isSpecial && isSimple && (
          <SimpleTracker habit={savedHabit} />
        )}

        {savedHabit && habitDef?.toolLink === "/tools/calorieCalculator" && (
          <InlineCalorieCalculator habitName={habitName} />
        )}

        <TouchableOpacity
          style={styles.shareHabitBtn}
          onPress={handleShare}
          activeOpacity={0.8}
        >
          <Ionicons name="share-social-outline" size={18} color="#7C3AED" />
          <Text style={styles.shareHabitTxt}>{t("share")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.resetHabitBtn}
          onPress={handleReset}
          activeOpacity={0.8}
        >
          <Ionicons name="refresh-outline" size={18} color="#F59E0B" />
          <Text style={styles.resetHabitTxt}>{t("reset_habit_title")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.duplicateHabitBtn}
          onPress={handleDuplicate}
          activeOpacity={0.8}
        >
          <Ionicons name="copy-outline" size={18} color="#7C3AED" />
          <Text style={styles.duplicateHabitTxt}>{t("duplicate_habit_title")}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteHabitBtn}
          onPress={handleDelete}
          activeOpacity={0.8}
        >
          <Ionicons name="trash-outline" size={18} color="#EF4444" />
          <Text style={styles.deleteHabitTxt}>{t("delete_habit_title")}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 8,
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  cancelBtnTxt: {
    fontSize: 16,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  saveBtn: {
    backgroundColor: "#7C3AED",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  saveBtnTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "white",
  },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  editBtnTxt: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7C3AED",
  },
  calorieToolBtn: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    backgroundColor: "white",
    borderRadius: 18,
    padding: 16,
    marginTop: 8,
    gap: 12,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  calorieToolEmoji: {
    fontSize: 28,
  },
  calorieToolTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 2,
  },
  calorieToolSub: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  journalCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  journalCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 12,
  },
  journalInput: {
    backgroundColor: "#FAF5FF",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    padding: 14,
    fontSize: 15,
    color: "#2F3A4A",
    minHeight: 90,
    lineHeight: 22,
  },
  journalCharCount: {
    textAlign: "right",
    fontSize: 11,
    color: "#C4B5FD",
    fontWeight: "600",
    marginTop: 4,
    marginBottom: 12,
  },
  journalSaveBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  journalSaveBtnDim: { backgroundColor: "#A78BFA" },
  journalSaveTxt: {
    fontSize: 15,
    fontWeight: "800",
    color: "white",
  },
  undoDoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 18,
    marginBottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#DDD6FE",
    backgroundColor: "#F5F3FF",
  },
  undoDoneTxt: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7C3AED",
  },
  shareHabitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 16,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    backgroundColor: "#F5F3FF",
  },
  shareHabitTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "#7C3AED",
  },
  resetHabitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 16,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FDE68A",
    backgroundColor: "#FFFBEB",
  },
  resetHabitTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "#D97706",
  },
  duplicateHabitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 16,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    backgroundColor: "#F5F3FF",
  },
  duplicateHabitTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "#7C3AED",
  },
  deleteHabitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    paddingVertical: 16,
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FECACA",
    backgroundColor: "#FFF5F5",
  },
  deleteHabitTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: "#EF4444",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  backText: {
    fontSize: 17,
    color: "#7C3AED",
    fontWeight: "600",
    marginLeft: 2,
  },
  emoji: { fontSize: 60, marginBottom: 10 },
  title: { fontSize: 28, fontWeight: "700", color: "#2F3A4A", marginBottom: 4 },
  category: { color: "#888", marginBottom: 24, fontSize: 14 },
  card: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 16,
  },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statBox: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 22, fontWeight: "800", color: "#7C3AED", textAlign: "center" },
  statLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 4, textAlign: "center" },
  barBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    marginBottom: 6,
  },
  barFill: { height: "100%", borderRadius: 8, backgroundColor: "#A855F7" },
  barLabel: { fontSize: 12, color: "#9CA3AF", marginBottom: 4 },
  paramRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    marginTop: 4,
  },
  paramLabel: { fontSize: 13, color: "#6B7280", flex: 1 },
  paramValue: { fontSize: 13, fontWeight: "600", color: "#7C3AED" },
  paramEditRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  paramInput: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    borderBottomWidth: 1.5,
    borderBottomColor: "#7C3AED",
    minWidth: 60,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  paramUnit: { fontSize: 13, color: "#9CA3AF" },
  durationEditRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  durationPartInput: {
    fontSize: 15,
    fontWeight: "700",
    color: "#374151",
    borderBottomWidth: 1.5,
    borderBottomColor: "#7C3AED",
    minWidth: 40,
    paddingVertical: 2,
    paddingHorizontal: 4,
    textAlign: "center",
  },
  durationPartLabel: { fontSize: 13, color: "#9CA3AF", fontWeight: "600" },
  scheduleDaysWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    flex: 1,
    justifyContent: "flex-end",
  },
  reminderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 14,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  reminderRowIcon: { fontSize: 18 },
  reminderRowTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },
  reminderRowSub: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 1,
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
  timePickerInline: {
    marginTop: 12,
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  timePickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timeUnit: { alignItems: "center", gap: 2 },
  timeBtnTxt: {
    fontSize: 14,
    color: "#7C3AED",
    fontWeight: "700",
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  timeValue: {
    fontSize: 32,
    fontWeight: "800",
    color: "#2F3A4A",
    minWidth: 52,
    textAlign: "center",
  },
  timeSep: {
    fontSize: 32,
    fontWeight: "800",
    color: "#9CA3AF",
    marginBottom: 2,
  },

  schedChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
  },
  schedChipActive: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "#EDE9FE",
    borderWidth: 1.5,
    borderColor: "#7C3AED",
  },
  schedChipTxt: { fontSize: 12, fontWeight: "700", color: "#9CA3AF" },
  schedChipTxtActive: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },

  gymCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: "#A78BFA",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  gymCardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 14,
  },
  gymDayRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    gap: 12,
  },
  gymDayRowToday: {
    backgroundColor: "#FAF5FF",
    borderRadius: 12,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderBottomWidth: 0,
    marginBottom: 1,
  },
  gymDayBadge: {
    width: 90,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  gymDayBadgeToday: {},
  gymDayLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
  },
  gymDayLabelToday: {
    color: "#7C3AED",
    fontWeight: "700",
  },
  gymTodayTag: {
    fontSize: 10,
    fontWeight: "700",
    color: "#A855F7",
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gymNoteText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#1F2937",
  },
  gymNoteEmpty: {
    color: "#D1D5DB",
    fontStyle: "italic",
    fontWeight: "400",
  },
  gymNoteInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#7C3AED",
    backgroundColor: "#EDE9FE",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  calBurnCard: {
    width: "100%",
    backgroundColor: "#FFF7ED",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  calBurnHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  calBurnEmoji: { fontSize: 22 },
  calBurnTitle: { fontSize: 14, fontWeight: "700", color: "#92400E" },
  calBurnWeightRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  calBurnWeightInput: {
    flex: 1,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#FCD34D",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: "#92400E",
    fontWeight: "600",
  },
  calBurnUnitRow: { flexDirection: "row", gap: 4 },
  calBurnUnitBtn: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: "#FEF3C7", borderWidth: 1, borderColor: "#FCD34D" },
  calBurnUnitBtnActive: { backgroundColor: "#EA580C", borderColor: "#EA580C" },
  calBurnUnitTxt: { fontSize: 13, fontWeight: "700", color: "#B45309" },
  calBurnUnitTxtActive: { color: "white" },
  calBurnKcal: { fontSize: 36, fontWeight: "800", color: "#EA580C", marginBottom: 2 },
  calBurnSub: { fontSize: 13, color: "#B45309", marginBottom: 6 },
  calBurnNote: { fontSize: 11, color: "#D97706", fontStyle: "italic" },

  trackerCard: {
    width: "100%",
    backgroundColor: "white",
    padding: 20,
    borderRadius: 25,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 16,
  },
  trackerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 14,
  },

  // Water
  waterProgressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  waterDrank: { fontSize: 20, fontWeight: "800", color: "#1D4ED8" },
  overGoalText: { fontSize: 14, color: "#10B981" },
  waterGoalText: { fontSize: 13, color: "#9CA3AF" },
  barBgBlue: {
    width: "100%",
    height: 8,
    backgroundColor: "#DBEAFE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 4,
  },
  barFillBlue: { height: "100%", backgroundColor: "#3B82F6", borderRadius: 99 },
  percentText: {
    fontSize: 12,
    color: "#93C5FD",
    fontWeight: "600",
    marginBottom: 14,
    textAlign: "right",
  },
  cupsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 6,
  },
  cupsHint: {
    fontSize: 11,
    color: "#9CA3AF",
    textAlign: "center",
    marginBottom: 14,
  },
  quickRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  quickBtn: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  quickBtnText: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  mythBanner: {
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#3B82F6",
  },
  mythText: {
    fontSize: 13,
    color: "#1D4ED8",
    lineHeight: 19,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 16,
  },
  calcToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
  },
  calcToggleText: { fontSize: 13, color: "#2563EB", fontWeight: "600" },
  calcBox: {
    marginTop: 14,
    backgroundColor: "#F8FAFF",
    borderRadius: 14,
    padding: 14,
  },
  calcLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  calcRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  calcInput: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
    color: "#333",
  },
  calcBtn: {
    backgroundColor: "#3B82F6",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  calcBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  calcHint: { fontSize: 11, color: "#9CA3AF" },

  // Smoking
  smokingStatus: {
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 20,
  },
  smokingStatusText: { fontSize: 14, fontWeight: "700" },
  smokingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 8,
  },
  smokingAddBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FEF2F2",
    borderWidth: 2,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },
  smokingAddIcon: { fontSize: 24, marginBottom: 2 },
  smokingAddText: { fontSize: 11, color: "#EF4444", fontWeight: "700" },
  smokingCount: { fontSize: 48, fontWeight: "800", color: "#1F2937" },
  smokingUndoBtn: { alignItems: "center", gap: 3, width: 52 },
  smokingUndoText: { fontSize: 11, color: "#6B7280", fontWeight: "600" },
  targetText: {
    fontSize: 13,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 16,
  },
  weekLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingTop: 8,
  },
  weekCol: { alignItems: "center", flex: 1 },
  weekBarTrack: { height: 50, justifyContent: "flex-end", width: "55%" },
  weekBar: { width: "100%", borderRadius: 4 },
  weekCount: { fontSize: 10, color: "#6B7280", marginBottom: 2 },
  weekDay: { fontSize: 10, color: "#9CA3AF", marginTop: 4 },

  // Fasting
  fastingGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  fastingGoalText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  fastingTimerBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  fastingTimerBoxActive: { backgroundColor: "#F5F3FF", borderColor: "#A78BFA" },
  fastingTimer: {
    fontSize: 44,
    fontWeight: "800",
    color: "#374151",
    fontVariant: ["tabular-nums"],
  },
  fastingTimerActive: { color: "#6D28D9" },
  fastingGoalReached: {
    fontSize: 14,
    color: "#10B981",
    fontWeight: "700",
    marginTop: 6,
  },
  fastingBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#EDE9FE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  fastingBarFill: { height: "100%", borderRadius: 99 },
  fastingPercent: {
    fontSize: 12,
    color: "#A78BFA",
    fontWeight: "600",
    marginBottom: 16,
    textAlign: "right",
  },
  fastingBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#7C3AED",
    borderRadius: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  fastingBtnStop: { backgroundColor: "#EF4444" },
  fastingBtnText: { color: "white", fontSize: 16, fontWeight: "700" },
  fastingHistory: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 14,
  },
  fastingHistoryTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  fastingHistoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  fastingHistoryDate: { fontSize: 12, color: "#9CA3AF" },
  fastingHistoryDur: { fontSize: 13, fontWeight: "700" },

  // Tasks
  tasksHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  tasksProgress: { fontSize: 13, color: "#7C3AED", fontWeight: "700" },
  addTaskBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 12,
  },
  addTaskBtnText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  addTaskForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  taskInput: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  priorityRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  priorityChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
  },
  priorityChipText: { fontSize: 12, fontWeight: "700" },
  deadlineInput: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 10,
  },
  saveTaskBtn: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  saveTaskBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  tasksEmpty: {
    fontSize: 13,
    color: "#9CA3AF",
    textAlign: "center",
    paddingVertical: 20,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  taskRowDone: { opacity: 0.5 },
  taskCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#A855F7",
    alignItems: "center",
    justifyContent: "center",
  },
  taskCheckDone: { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  taskText: { fontSize: 14, fontWeight: "600", color: "#1F2937" },
  taskTextDone: { textDecorationLine: "line-through", color: "#9CA3AF" },
  taskMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  priorityDot: { width: 6, height: 6, borderRadius: 3 },
  taskMetaText: { fontSize: 11, color: "#9CA3AF" },
  taskDeadline: { fontSize: 11, color: "#9CA3AF" },

  // Language
  langGoal: { fontSize: 13, color: "#9CA3AF", marginBottom: 14 },
  langCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  langHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  langEmoji: { fontSize: 24 },
  langName: { fontSize: 15, fontWeight: "700", color: "#1F2937" },
  langStreak: { fontSize: 11, color: "#9CA3AF" },
  langMinutes: { fontSize: 13, fontWeight: "700", color: "#7C3AED" },
  langBar: {
    height: 6,
    backgroundColor: "#E5E7EB",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 10,
  },
  langBarFill: { height: "100%", backgroundColor: "#A855F7", borderRadius: 99 },
  langBtns: { flexDirection: "row", gap: 6 },
  langBtn: {
    flex: 1,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  langBtnText: { fontSize: 12, fontWeight: "700", color: "#7C3AED" },
  addLangBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 4,
  },
  addLangBtnText: { fontSize: 13, color: "#7C3AED", fontWeight: "600" },
  addLangForm: { flexDirection: "row", gap: 8, marginTop: 10 },
  langInput: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  addLangSave: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  addLangSaveText: { color: "white", fontWeight: "700", fontSize: 14 },

  // Finance
  financeOverview: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  financeStatRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  financeStat: { flex: 1, alignItems: "center" },
  financeStatValue: { fontSize: 20, fontWeight: "800", color: "#1F2937" },
  financeStatLabel: { fontSize: 11, color: "#9CA3AF", marginTop: 2 },
  financeBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 6,
  },
  financeBarFill: { height: "100%", borderRadius: 99 },
  financeBarLabel: { fontSize: 11, color: "#9CA3AF" },
  financeSavingsCard: {
    backgroundColor: "#F5F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  financeSavingsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  financeSavingsTitle: { fontSize: 14, fontWeight: "700", color: "#6D28D9" },
  financeSavingsAmount: { fontSize: 13, fontWeight: "700", color: "#6D28D9" },
  financeMonthsToGoal: {
    fontSize: 12,
    color: "#7C3AED",
    marginTop: 6,
    marginBottom: 10,
  },
  addSavingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C4B5FD",
  },
  addSavingsBtnText: { fontSize: 12, color: "#6D28D9", fontWeight: "600" },
  addSavingsForm: { flexDirection: "row", gap: 8, marginTop: 10 },
  savingsInput: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  savingsSaveBtn: {
    backgroundColor: "#6D28D9",
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  savingsSaveBtnText: { color: "white", fontWeight: "700", fontSize: 13 },
  addExpenseBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  addExpenseBtnText: { fontSize: 13, color: "#EF4444", fontWeight: "600" },
  addExpenseForm: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  expenseFormRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  expenseInput: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: "#333",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  catChipText: { fontSize: 11, fontWeight: "600" },
  expenseSaveBtn: {
    backgroundColor: "#EF4444",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  expenseSaveBtnText: { color: "white", fontWeight: "700", fontSize: 14 },
  expenseList: { borderTopWidth: 1, borderTopColor: "#F3F4F6", paddingTop: 12 },
  expenseListTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 8,
  },
  expenseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F9FAFB",
  },
  expenseCatDot: { width: 10, height: 10, borderRadius: 5 },
  expenseLabel: { fontSize: 13, fontWeight: "600", color: "#1F2937" },
  expenseCat: { fontSize: 11, color: "#9CA3AF" },
  expenseAmount: { fontSize: 14, fontWeight: "700", color: "#1F2937" },

  // Countable
  circlesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 16,
  },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F3F4F6",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  circleFilled: { backgroundColor: "#A855F7", borderColor: "#A855F7" },
  countDisplay: {
    textAlign: "center",
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 8,
  },
  countCurrent: { fontSize: 32, fontWeight: "800", color: "#7C3AED" },
  countTarget: { fontSize: 20, fontWeight: "700", color: "#9CA3AF" },
  countUnit: { fontSize: 14, color: "#9CA3AF" },
  doneBadge: {
    backgroundColor: "#D1FAE5",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignSelf: "center",
    marginBottom: 14,
  },
  doneBadgeText: { fontSize: 14, color: "#059669", fontWeight: "700" },
  countBtns: { flexDirection: "row", gap: 10, marginTop: 14 },
  countBtn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  countBtnMinus: {
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  countBtnTextMinus: {
    fontSize: 26,
    color: "#6B7280",
    fontWeight: "300",
    lineHeight: 30,
  },
  countBtnPlus: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#7C3AED",
    alignItems: "center",
    justifyContent: "center",
  },
  countBtnTextPlus: { fontSize: 16, color: "white", fontWeight: "700" },

  // Duration
  durationGoalRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5F3FF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    alignSelf: "flex-start",
  },
  durationGoalText: { fontSize: 14, color: "#7C3AED", fontWeight: "600" },
  doneBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 2,
    borderColor: "#A855F7",
    borderRadius: 18,
    paddingVertical: 16,
    backgroundColor: "white",
  },
  doneBtnActive: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  doneBtnText: { fontSize: 17, fontWeight: "700", color: "#7C3AED" },
  doneBtnTextActive: { color: "white" },
  doneSubtext: {
    textAlign: "center",
    fontSize: 13,
    color: "#10B981",
    marginTop: 12,
    fontWeight: "500",
  },

  // Simple
  simpleBtns: { flexDirection: "row", gap: 12, marginBottom: 14 },
  simpleBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 18,
    borderWidth: 2,
    gap: 6,
  },
  simpleBtnDone: { borderColor: "#A7F3D0", backgroundColor: "#F0FDF9" },
  simpleBtnDoneActive: { backgroundColor: "#34D399", borderColor: "#34D399" },
  simpleBtnFail: { borderColor: "#FECACA", backgroundColor: "#FFF8F8" },
  simpleBtnFailActive: { backgroundColor: "#F87171", borderColor: "#F87171" },
  simpleBtnIcon: { fontSize: 24, color: "white" },
  simpleBtnText: { fontSize: 15, fontWeight: "700", color: "#374151" },
  simpleMsg: {
    textAlign: "center",
    fontSize: 14,
    color: "#10B981",
    fontWeight: "500",
  },
});

// ft StyleSheet moved to components/habitDetails/FinanceTracker.js