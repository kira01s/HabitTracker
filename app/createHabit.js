import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useState } from "react";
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
import { useLanguage } from "../context/LanguageContext";

const HABIT_TEMPLATES = [
  {
    category: "💪 Sport",
    categoryKey: "tpl_cat_sport",
    habits: [
      { name: "Morning Run", nameKey: "tpl_morning_run", emoji: "🏃", durationHours: "0", durationMinutes: "30" },
      { name: "Gym Workout", nameKey: "tpl_gym_workout", emoji: "🏋️", durationHours: "1", durationMinutes: "0" },
      { name: "Yoga", nameKey: "tpl_yoga", emoji: "🧘", durationHours: "0", durationMinutes: "30" },
      { name: "Cycling", nameKey: "tpl_cycling", emoji: "🚴", durationHours: "0", durationMinutes: "45" },
      { name: "Swimming", nameKey: "tpl_swimming", emoji: "🏊", durationHours: "0", durationMinutes: "30" },
      { name: "Stretching", nameKey: "tpl_stretching", emoji: "🤸", durationHours: "0", durationMinutes: "15" },
    ],
  },
  {
    category: "🥗 Nutrition",
    categoryKey: "tpl_cat_nutrition",
    habits: [
      { name: "Drink Water", nameKey: "tpl_drink_water", emoji: "💧", durationHours: "", durationMinutes: "" },
      { name: "No Sugar", nameKey: "tpl_no_sugar", emoji: "🍬", durationHours: "", durationMinutes: "" },
      { name: "Eat Vegetables", nameKey: "tpl_eat_vegetables", emoji: "🥦", durationHours: "", durationMinutes: "" },
      { name: "No Junk Food", nameKey: "tpl_no_junk_food", emoji: "🍕", durationHours: "", durationMinutes: "" },
      { name: "Meal Prep", nameKey: "tpl_meal_prep", emoji: "🍱", durationHours: "0", durationMinutes: "45" },
      { name: "No Alcohol", nameKey: "tpl_no_alcohol", emoji: "🍷", durationHours: "", durationMinutes: "" },
    ],
  },
  {
    category: "🧠 Mind",
    categoryKey: "tpl_cat_mind",
    habits: [
      { name: "Meditation", nameKey: "tpl_meditation", emoji: "🧘", durationHours: "0", durationMinutes: "10" },
      { name: "Read a Book", nameKey: "tpl_read_book", emoji: "📚", durationHours: "0", durationMinutes: "30" },
      { name: "Journaling", nameKey: "tpl_journaling", emoji: "📔", durationHours: "0", durationMinutes: "15" },
      { name: "Gratitude", nameKey: "tpl_gratitude", emoji: "🙏", durationHours: "0", durationMinutes: "5" },
      { name: "Learn Language", nameKey: "tpl_learn_language", emoji: "🗣️", durationHours: "0", durationMinutes: "20" },
      { name: "Digital Detox", nameKey: "tpl_digital_detox", emoji: "📵", durationHours: "1", durationMinutes: "0" },
    ],
  },
  {
    category: "😴 Sleep",
    categoryKey: "tpl_cat_sleep",
    habits: [
      { name: "Sleep by 10PM", nameKey: "tpl_sleep_by_10", emoji: "🌙", durationHours: "8", durationMinutes: "0" },
      { name: "No Screen Before Bed", nameKey: "tpl_no_screen_bed", emoji: "📱", durationHours: "", durationMinutes: "" },
      { name: "Morning Routine", nameKey: "tpl_morning_routine", emoji: "🌅", durationHours: "0", durationMinutes: "30" },
    ],
  },
  {
    category: "📈 Productivity",
    categoryKey: "tpl_cat_productivity",
    habits: [
      { name: "Deep Work", nameKey: "tpl_deep_work", emoji: "🎯", durationHours: "2", durationMinutes: "0" },
      { name: "Plan Tomorrow", nameKey: "tpl_plan_tomorrow", emoji: "📋", durationHours: "0", durationMinutes: "10" },
      { name: "No Procrastination", nameKey: "tpl_no_procrastination", emoji: "⏰", durationHours: "", durationMinutes: "" },
      { name: "Cold Shower", nameKey: "tpl_cold_shower", emoji: "🚿", durationHours: "0", durationMinutes: "5" },
    ],
  },
];

const EMOJIS = [
  "⭐",
  "🎯",
  "💡",
  "🔥",
  "🌟",
  "💎",
  "🏆",
  "🎪",
  "🌈",
  "🦋",
  "🌸",
  "🍀",
  "🎨",
  "🎵",
  "📌",
  "💪",
];

export default function CreateHabit() {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("⭐");
  const [days, setDays] = useState("30");
  const [durationHours, setDurationHours] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [customEmoji, setCustomEmoji] = useState("");
  const [scheduleType, setScheduleType] = useState("daily"); // "daily" | "custom"
  const [scheduleDays, setScheduleDays] = useState([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0);

  const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekDayLabels = t("setup_week_days");

  const toggleDay = (day) => {
    setScheduleDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const saveHabit = async () => {
    if (!name.trim()) return;

    const stored = await AsyncStorage.getItem("selectedHabits");
    let habits = stored ? JSON.parse(stored) : [];

    const goalDays = parseInt(days) || 30;

    const h = parseInt(durationHours) || 0;
    const m = parseInt(durationMinutes) || 0;
    const totalMin = h * 60 + m;
    const finalGoal = totalMin > 0
      ? (h > 0 && m > 0 ? `${h}h ${m}min` : h > 0 ? `${h}h` : `${m}min`)
      : "";

    habits.push({
      name: name.trim(),
      emoji,
      tools: [],
      params: {
        goal: finalGoal,
        days,
        ...(totalMin > 0 ? { duration: String(totalMin) } : {}),
        ...(scheduleType === "custom" && scheduleDays.length > 0 ? { scheduleDays } : {}),
      },
      goalDays,
      daysLeft: goalDays,
      streak: 0,
      lastCompletedDate: null,
    });

    await AsyncStorage.setItem("selectedHabits", JSON.stringify(habits));
    router.replace("/(tabs)/home");
  };

  const canSave = name.trim().length > 0 && days.trim().length > 0;

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* BACK */}
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
          >
            <Text style={styles.backText}>{t("back_arrow")}</Text>
          </TouchableOpacity>

          {/* HEADER */}
          <Text style={styles.selectedEmoji}>{emoji}</Text>
          <Text style={styles.title}>{t("create_habit_title")}</Text>
          <Text style={styles.subtitle}>{t("create_habit_subtitle")}</Text>

          {/* TEMPLATES BUTTON */}
          <TouchableOpacity
            style={styles.templateBtn}
            onPress={() => setShowTemplates(v => !v)}
            activeOpacity={0.8}
          >
            <Text style={styles.templateBtnEmoji}>✨</Text>
            <Text style={styles.templateBtnTxt}>
              {showTemplates ? t("template_hide") : t("template_show")}
            </Text>
            <Text style={styles.templateBtnArrow}>{showTemplates ? "▲" : "▼"}</Text>
          </TouchableOpacity>

          {/* TEMPLATES PANEL */}
          {showTemplates && (
            <View style={styles.templatesPanel}>
              {/* Category tabs */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {HABIT_TEMPLATES.map((cat, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.catTab, activeCategory === i && styles.catTabActive]}
                      onPress={() => setActiveCategory(i)}
                    >
                      <Text style={[styles.catTabTxt, activeCategory === i && styles.catTabTxtActive]}>
                        {t(cat.categoryKey)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>

              {/* Template chips */}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {HABIT_TEMPLATES[activeCategory].habits.map((tpl, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.tplChip}
                    onPress={() => {
                      setName(tpl.nameKey ? t(tpl.nameKey) : tpl.name);
                      setEmoji(tpl.emoji);
                      setCustomEmoji(tpl.emoji);
                      setDurationHours(tpl.durationHours);
                      setDurationMinutes(tpl.durationMinutes);
                      setShowTemplates(false);
                    }}
                  >
                    <Text style={styles.tplEmoji}>{tpl.emoji}</Text>
                    <Text style={styles.tplName}>{tpl.nameKey ? t(tpl.nameKey) : tpl.name}</Text>
                    {(tpl.durationHours || tpl.durationMinutes) && (
                      <Text style={styles.tplDuration}>
                        {tpl.durationHours > 0 ? `${tpl.durationHours}h ` : ""}
                        {tpl.durationMinutes > 0 ? `${tpl.durationMinutes}m` : ""}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.card}>
            {/* EMOJI PICKER */}
            <Text style={styles.label}>{t("choose_emoji")}</Text>
            <View style={styles.emojiGrid}>
              {EMOJIS.map((e) => (
                <TouchableOpacity
                  key={e}
                  style={[
                    styles.emojiBtn,
                    emoji === e && EMOJIS.includes(emoji) && styles.emojiBtnActive,
                  ]}
                  onPress={() => { setEmoji(e); setCustomEmoji(e); }}
                >
                  <Text style={styles.emojiOption}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* CUSTOM EMOJI FROM KEYBOARD */}
            <View style={styles.customEmojiRow}>
              <Text style={styles.customEmojiHint}>Or type your own:</Text>
              <TextInput
                style={styles.customEmojiInput}
                value={customEmoji}
                onChangeText={(text) => {
                  setCustomEmoji(text);
                  if (text.trim().length > 0) setEmoji(text.trim());
                }}
                maxLength={8}
                textAlign="center"
              />
            </View>

            {/* NAME */}
            <Text style={styles.label}>{t("habit_name_label")}</Text>
            <TextInput
              style={styles.input}
              placeholder={t("habit_name_placeholder")}
              placeholderTextColor="#bbb"
              value={name}
              onChangeText={setName}
            />

            {/* DURATION GOAL — ore + minute */}
            <Text style={styles.label}>{t("goal_optional")}</Text>
            <View style={styles.durationRow}>
              <View style={styles.durationPart}>
                <TextInput
                  style={styles.durationInput}
                  placeholder="0"
                  placeholderTextColor="#bbb"
                  keyboardType="numeric"
                  value={durationHours}
                  onChangeText={(v) => setDurationHours(v.replace(/\D/g, ""))}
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
                  maxLength={2}
                  value={durationMinutes}
                  onChangeText={(v) => setDurationMinutes(v.replace(/\D/g, ""))}
                />
                <Text style={styles.durationUnit}>min</Text>
              </View>
            </View>

            {/* DURATION */}
            <Text style={styles.label}>{t("challenge_duration")}</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="30"
                placeholderTextColor="#bbb"
                keyboardType="numeric"
                value={days}
                onChangeText={setDays}
              />
              <View style={styles.unitBadge}>
                <Text style={styles.unitText}>{t("days_unit")}</Text>
              </View>
            </View>

            {/* QUICK DAYS */}
            <Text style={styles.quickLabel}>{t("quick_duration")}</Text>
            <View style={styles.quickRow}>
              {["7", "14", "21", "30", "60", "90"].map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[
                    styles.quickChip,
                    days === d && styles.quickChipActive,
                  ]}
                  onPress={() => setDays(d)}
                >
                  <Text
                    style={[
                      styles.quickChipText,
                      days === d && styles.quickChipTextActive,
                    ]}
                  >
                    {d}d
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* SCHEDULE */}
            <Text style={styles.label}>Schedule</Text>
            <View style={styles.scheduleToggle}>
              <TouchableOpacity
                style={[styles.scheduleBtn, scheduleType === "daily" && styles.scheduleBtnActive]}
                onPress={() => setScheduleType("daily")}
              >
                <Text style={[styles.scheduleBtnTxt, scheduleType === "daily" && styles.scheduleBtnTxtActive]}>
                  Every day
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.scheduleBtn, scheduleType === "custom" && styles.scheduleBtnActive]}
                onPress={() => setScheduleType("custom")}
              >
                <Text style={[styles.scheduleBtnTxt, scheduleType === "custom" && styles.scheduleBtnTxtActive]}>
                  Specific days
                </Text>
              </TouchableOpacity>
            </View>

            {scheduleType === "custom" && (
              <View style={styles.daysGrid}>
                {WEEK_DAYS.map((day, di) => {
                  const active = scheduleDays.includes(day);
                  return (
                    <TouchableOpacity
                      key={day}
                      style={[styles.dayChip, active && styles.dayChipActive]}
                      onPress={() => toggleDay(day)}
                    >
                      <Text style={[styles.dayChipTxt, active && styles.dayChipTxtActive]}>
                        {weekDayLabels[di]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* SAVE */}
            <TouchableOpacity
              style={[styles.button, !canSave && styles.buttonDisabled]}
              onPress={saveHabit}
              disabled={!canSave}
            >
              <Text style={styles.buttonText}>{t("create_habit_btn")}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 30 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 22,
  },

  backBtn: {
    alignSelf: "flex-start",
    marginBottom: 20,
  },

  backText: {
    fontSize: 16,
    color: "#666",
    fontWeight: "600",
  },

  selectedEmoji: {
    fontSize: 60,
    marginBottom: 8,
  },

  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#2F3A4A",
    marginBottom: 4,
  },

  subtitle: {
    fontSize: 14,
    color: "#888",
    marginBottom: 28,
  },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 25,
    padding: 22,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#555",
    marginBottom: 10,
  },

  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },

  emojiBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F7F7F7",
    alignItems: "center",
    justifyContent: "center",
  },

  emojiBtnActive: {
    backgroundColor: "#FFE8F0",
    borderWidth: 2,
    borderColor: "#7C3AED",
  },

  emojiOption: {
    fontSize: 22,
  },

  customEmojiRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
    backgroundColor: "#F7F7F7",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  customEmojiHint: {
    fontSize: 13,
    color: "#999",
    fontWeight: "500",
    flex: 1,
  },
  customEmojiInput: {
    fontSize: 28,
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "white",
    borderWidth: 2,
    borderColor: "#7C3AED",
    textAlign: "center",
    textAlignVertical: "center",
  },

  input: {
    flex: 1,
    backgroundColor: "#F7F7F7",
    padding: 14,
    borderRadius: 15,
    fontSize: 15,
    color: "#333",
    marginBottom: 16,
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },

  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  durationPart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    backgroundColor: "#F7F7F7",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  durationInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    textAlign: "center",
  },
  durationUnit: {
    fontSize: 13,
    color: "#999",
    fontWeight: "600",
  },
  durationSep: {
    fontSize: 20,
    color: "#ccc",
    fontWeight: "300",
  },

  unitBadge: {
    backgroundColor: "#FFE8F0",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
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

  scheduleToggle: {
    flexDirection: "row",
    backgroundColor: "#F7F7F7",
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  scheduleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
  },
  scheduleBtnActive: {
    backgroundColor: "#7C3AED",
  },
  scheduleBtnTxt: {
    fontSize: 13,
    fontWeight: "700",
    color: "#999",
  },
  scheduleBtnTxtActive: {
    color: "white",
  },
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#F7F7F7",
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
    color: "#777",
  },
  dayChipTxtActive: {
    color: "white",
  },

  templateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "white",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "#E9D5FF",
    shadowColor: "#A855F7",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
    width: "100%",
  },
  templateBtnEmoji: { fontSize: 16 },
  templateBtnTxt: { flex: 1, fontSize: 14, fontWeight: "700", color: "#7C3AED" },
  templateBtnArrow: { fontSize: 11, color: "#A78BFA", fontWeight: "700" },

  templatesPanel: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    shadowColor: "#A855F7",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  catTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
  },
  catTabActive: { backgroundColor: "#7C3AED" },
  catTabTxt: { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  catTabTxtActive: { color: "white" },

  tplChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F9F5FF",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#E9D5FF",
  },
  tplEmoji: { fontSize: 16 },
  tplName: { fontSize: 13, fontWeight: "700", color: "#374151" },
  tplDuration: { fontSize: 11, color: "#A78BFA", fontWeight: "600" },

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
});
