import { Ionicons } from "@expo/vector-icons";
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
import { useFontFamily } from "../constants/fonts";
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
  "🎯","💪","🔥","📚","🧘","🏃","💧","🌿","🎨","🎵",
  "🌸","🍀","💎","🏆","🌙","🌅","📔","🙏","💡","🗣️",
  "🏋️","🚴","🏊","🤸","🍱","📵","⏰","🚿","📋","🌈",
];

export default function CreateHabit() {
  const { t } = useLanguage();
  const { bold, semi } = useFontFamily();

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🎯");
  const [days, setDays] = useState("30");
  const [durationHours, setDurationHours] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [customEmoji, setCustomEmoji] = useState("");
  const [scheduleType, setScheduleType] = useState("daily");
  const [scheduleDays, setScheduleDays] = useState([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0);
  const [selectedTools, setSelectedTools] = useState([]);

  const TOOLS = [
    { id: "waterTracking",    label: t("tool_water_tracker"),  icon: "💧", trackerType: "water" },
    { id: "sleepTracker",     label: t("tool_sleep_tracker"),  icon: "😴", trackerType: "sleep" },
    { id: "calorieCalculator",label: t("tool_calorie_calc"),   icon: "🔥", trackerType: null },
  ];

  const toggleTool = (tool) => {
    setSelectedTools((prev) => {
      const has = prev.some(x => x.id === tool.id);
      if (has) return prev.filter(x => x.id !== tool.id);
      // Water and sleep trackers are mutually exclusive with each other
      if (tool.trackerType === "water" || tool.trackerType === "sleep") {
        const filtered = prev.filter(x => x.trackerType !== "water" && x.trackerType !== "sleep");
        return [...filtered, tool];
      }
      return [...prev, tool];
    });
  };

  const isToolSelected = (id) => selectedTools.some(x => x.id === id);

  const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekDayLabels = t("setup_week_days");

  const toggleDay = (day) =>
    setScheduleDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );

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
    const toolIds = selectedTools.map(t => t.id);
    const trackerType = selectedTools.find(t => t.trackerType)?.trackerType || null;
    habits.push({
      name: name.trim(),
      emoji,
      tools: toolIds,
      ...(trackerType ? { trackerType } : {}),
      params: {
        goal: finalGoal,
        days,
        ...(totalMin > 0 ? { duration: String(totalMin) } : {}),
        ...(scheduleType === "custom" && scheduleDays.length > 0 ? { scheduleDays } : {}),
      },
      goalDays,
      daysLeft: goalDays,
      startDate: new Date().toISOString(),
      streak: 0,
      lastCompletedDate: null,
    });
    await AsyncStorage.setItem("selectedHabits", JSON.stringify(habits));
    router.replace("/(tabs)/home");
  };

  const canSave = name.trim().length > 0 && days.trim().length > 0;

  const hasDuration =
    (parseInt(durationHours) || 0) > 0 || (parseInt(durationMinutes) || 0) > 0;

  return (
    <LinearGradient
      colors={["#EDE9FE", "#F5F3FF", "#FAF5FF"]}
      style={s.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Header ── */}
          <View style={s.header}>
            <TouchableOpacity style={s.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={22} color="#7C3AED" />
              <Text style={[s.backTxt, { fontFamily: semi }]}>{t("back")}</Text>
            </TouchableOpacity>

            <View style={s.titleBlock}>
              <Text style={[s.title, { fontFamily: bold }]}>{t("create_habit_title")}</Text>
              <Text style={s.subtitle}>{t("create_habit_subtitle")}</Text>
            </View>
          </View>

          {/* ── Templates ── */}
          <TouchableOpacity
            style={s.templatesToggle}
            onPress={() => setShowTemplates(v => !v)}
            activeOpacity={0.8}
          >
            <View style={s.templatesToggleLeft}>
              <Text style={s.templatesToggleIcon}>✨</Text>
              <Text style={[s.templatesToggleTxt, { fontFamily: semi }]}>
                {showTemplates ? t("template_hide") : t("template_show")}
              </Text>
            </View>
            <Ionicons
              name={showTemplates ? "chevron-up" : "chevron-down"}
              size={16}
              color="#A78BFA"
            />
          </TouchableOpacity>

          {showTemplates && (
            <View style={s.templatesPanel}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {HABIT_TEMPLATES.map((cat, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[s.catTab, activeCategory === i && s.catTabActive]}
                      onPress={() => setActiveCategory(i)}
                    >
                      <Text style={[s.catTabTxt, activeCategory === i && s.catTabTxtActive, { fontFamily: semi }]}>
                        {t(cat.categoryKey)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {HABIT_TEMPLATES[activeCategory].habits.map((tpl, i) => (
                  <TouchableOpacity
                    key={i}
                    style={s.tplChip}
                    onPress={() => {
                      setName(tpl.nameKey ? t(tpl.nameKey) : tpl.name);
                      setEmoji(tpl.emoji);
                      setCustomEmoji(tpl.emoji);
                      setDurationHours(tpl.durationHours);
                      setDurationMinutes(tpl.durationMinutes);
                      setShowTemplates(false);
                    }}
                  >
                    <Text style={s.tplEmoji}>{tpl.emoji}</Text>
                    <Text style={[s.tplName, { fontFamily: semi }]}>
                      {tpl.nameKey ? t(tpl.nameKey) : tpl.name}
                    </Text>
                    {((tpl.durationHours > 0) || (tpl.durationMinutes > 0)) && (
                      <Text style={s.tplDuration}>
                        {tpl.durationHours > 0 ? `${tpl.durationHours}h` : ""}
                        {tpl.durationMinutes > 0 ? ` ${tpl.durationMinutes}m` : ""}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* ── Main card ── */}
          <View style={s.card}>

            {/* SECTION: Icon & Name */}
            <View style={s.section}>
              <Text style={[s.sectionLabel, { fontFamily: bold }]}>{t("choose_emoji")}</Text>

              {/* Selected emoji preview + custom input in one row */}
              <View style={s.emojiPreviewRow}>
                <View style={s.emojiPreview}>
                  <Text style={s.emojiPreviewText}>{emoji}</Text>
                </View>
                <TextInput
                  style={[s.customEmojiInput, { fontFamily: semi }]}
                  value={customEmoji}
                  onChangeText={(text) => {
                    setCustomEmoji(text);
                    if (text.trim().length > 0) setEmoji(text.trim());
                  }}
                  placeholder={t("type_emoji_hint")}
                  placeholderTextColor="#C4B5FD"
                  maxLength={8}
                  textAlign="center"
                />
              </View>

              {/* Emoji grid */}
              <View style={s.emojiGrid}>
                {EMOJIS.map((e) => (
                  <TouchableOpacity
                    key={e}
                    style={[s.emojiBtn, emoji === e && s.emojiBtnActive]}
                    onPress={() => { setEmoji(e); setCustomEmoji(e); }}
                    activeOpacity={0.7}
                  >
                    <Text style={s.emojiChar}>{e}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={s.divider} />

            {/* SECTION: Name */}
            <View style={s.section}>
              <Text style={[s.sectionLabel, { fontFamily: bold }]}>{t("habit_name_label")}</Text>
              <TextInput
                style={[s.input, { fontFamily: semi }]}
                placeholder={t("habit_name_placeholder")}
                placeholderTextColor="#C4B5FD"
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={s.divider} />

            {/* SECTION: Duration Goal (optional) */}
            <View style={s.section}>
              <View style={s.sectionLabelRow}>
                <Text style={[s.sectionLabel, { fontFamily: bold }]}>{t("goal_optional")}</Text>
                {hasDuration && (
                  <TouchableOpacity onPress={() => { setDurationHours(""); setDurationMinutes(""); }}>
                    <Text style={s.clearTxt}>{t("clear") || "Clear"}</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={s.durationRow}>
                <View style={s.durationPill}>
                  <TextInput
                    style={[s.durationInput, { fontFamily: bold }]}
                    placeholder="0"
                    placeholderTextColor="#C4B5FD"
                    keyboardType="numeric"
                    value={durationHours}
                    onChangeText={(v) => setDurationHours(v.replace(/\D/g, ""))}
                  />
                  <Text style={[s.durationUnit, { fontFamily: semi }]}>h</Text>
                </View>
                <Text style={s.durationSep}>:</Text>
                <View style={s.durationPill}>
                  <TextInput
                    style={[s.durationInput, { fontFamily: bold }]}
                    placeholder="00"
                    placeholderTextColor="#C4B5FD"
                    keyboardType="numeric"
                    maxLength={2}
                    value={durationMinutes}
                    onChangeText={(v) => setDurationMinutes(v.replace(/\D/g, ""))}
                  />
                  <Text style={[s.durationUnit, { fontFamily: semi }]}>min</Text>
                </View>
              </View>
            </View>

            <View style={s.divider} />

            {/* SECTION: Challenge duration */}
            <View style={s.section}>
              <Text style={[s.sectionLabel, { fontFamily: bold }]}>{t("challenge_duration")}</Text>
              <View style={s.daysInputRow}>
                <TextInput
                  style={[s.daysInput, { fontFamily: bold }]}
                  placeholder="30"
                  placeholderTextColor="#C4B5FD"
                  keyboardType="numeric"
                  value={days}
                  onChangeText={setDays}
                />
                <Text style={[s.daysUnit, { fontFamily: semi }]}>{t("days_unit")}</Text>
              </View>
              <View style={s.quickRow}>
                {["7", "14", "21", "30", "60", "90"].map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[s.quickChip, days === d && s.quickChipActive]}
                    onPress={() => setDays(d)}
                    activeOpacity={0.7}
                  >
                    <Text style={[s.quickChipTxt, days === d && s.quickChipTxtActive, { fontFamily: semi }]}>
                      {d}d
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={s.divider} />

            {/* SECTION: Schedule */}
            <View style={s.section}>
              <Text style={[s.sectionLabel, { fontFamily: bold }]}>
                {t("schedule_label")}
              </Text>
              <View style={s.scheduleToggle}>
                <TouchableOpacity
                  style={[s.scheduleBtn, scheduleType === "daily" && s.scheduleBtnActive]}
                  onPress={() => setScheduleType("daily")}
                  activeOpacity={0.8}
                >
                  <Text style={[s.scheduleBtnTxt, scheduleType === "daily" && s.scheduleBtnTxtActive, { fontFamily: semi }]}>
                    {t("schedule_every_day")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.scheduleBtn, scheduleType === "custom" && s.scheduleBtnActive]}
                  onPress={() => setScheduleType("custom")}
                  activeOpacity={0.8}
                >
                  <Text style={[s.scheduleBtnTxt, scheduleType === "custom" && s.scheduleBtnTxtActive, { fontFamily: semi }]}>
                    {t("schedule_specific_days")}
                  </Text>
                </TouchableOpacity>
              </View>
              {scheduleType === "custom" && (
                <View style={s.daysGrid}>
                  {WEEK_DAYS.map((day, di) => {
                    const active = scheduleDays.includes(day);
                    return (
                      <TouchableOpacity
                        key={day}
                        style={[s.dayChip, active && s.dayChipActive]}
                        onPress={() => toggleDay(day)}
                        activeOpacity={0.7}
                      >
                        <Text style={[s.dayChipTxt, active && s.dayChipTxtActive, { fontFamily: semi }]}>
                          {weekDayLabels[di]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={s.divider} />

            {/* SECTION: Features / Tools */}
            <View style={s.section}>
              <Text style={[s.sectionLabel, { fontFamily: bold }]}>{t("features_label")}</Text>
              <Text style={s.featuresHint}>{t("features_hint")}</Text>
              {TOOLS.map((tool) => {
                const active = isToolSelected(tool.id);
                return (
                  <TouchableOpacity
                    key={tool.id}
                    style={[s.toolRow, active && s.toolRowActive]}
                    onPress={() => toggleTool(tool)}
                    activeOpacity={0.8}
                  >
                    <Text style={s.toolIcon}>{tool.icon}</Text>
                    <Text style={[s.toolLabel, active && s.toolLabelActive, { fontFamily: semi }]}>
                      {tool.label}
                    </Text>
                    <View style={[s.toolCheck, active && s.toolCheckActive]}>
                      {active && <Text style={s.toolCheckMark}>✓</Text>}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

          </View>

          {/* ── Save button ── */}
          <TouchableOpacity
            style={[s.saveBtn, !canSave && s.saveBtnDisabled]}
            onPress={saveHabit}
            disabled={!canSave}
            activeOpacity={0.85}
          >
            <Ionicons name="checkmark-circle" size={20} color="white" />
            <Text style={[s.saveBtnTxt, { fontFamily: bold }]}>{t("create_habit_btn")}</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },

  scroll: {
    paddingTop: 56,
    paddingHorizontal: 20,
    alignItems: "stretch",
  },

  // ── Header
  header: {
    marginBottom: 20,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 20,
    gap: 2,
  },
  backTxt: {
    fontSize: 15,
    color: "#7C3AED",
  },
  titleBlock: {
    gap: 4,
  },
  title: {
    fontSize: 28,
    color: "#1F1346",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    color: "#8B5CF6",
    lineHeight: 20,
  },

  // ── Templates toggle
  templatesToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "white",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  templatesToggleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  templatesToggleIcon: { fontSize: 15 },
  templatesToggleTxt: {
    fontSize: 14,
    color: "#7C3AED",
  },

  // ── Templates panel
  templatesPanel: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  catTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#F5F3FF",
  },
  catTabActive: { backgroundColor: "#7C3AED" },
  catTabTxt: { fontSize: 12, color: "#8B5CF6" },
  catTabTxtActive: { color: "white" },
  tplChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F9F5FF",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  tplEmoji: { fontSize: 15 },
  tplName: { fontSize: 13, color: "#374151" },
  tplDuration: { fontSize: 11, color: "#A78BFA" },

  // ── Main card
  card: {
    backgroundColor: "white",
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#7C3AED",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },

  section: {
    paddingHorizontal: 20,
    paddingVertical: 18,
  },

  sectionLabel: {
    fontSize: 11,
    color: "#8B5CF6",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 12,
  },

  sectionLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  clearTxt: {
    fontSize: 12,
    color: "#A78BFA",
    fontWeight: "600",
  },

  divider: {
    height: 1,
    backgroundColor: "#F3F0FF",
    marginHorizontal: 20,
  },

  // ── Emoji section
  emojiPreviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  emojiPreview: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#F5F3FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#DDD6FE",
  },
  emojiPreviewText: { fontSize: 28 },
  customEmojiInput: {
    flex: 1,
    height: 48,
    backgroundColor: "#F9F5FF",
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    borderRadius: 14,
    fontSize: 15,
    color: "#4C1D95",
    paddingHorizontal: 14,
  },

  emojiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  emojiBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#F9F5FF",
    alignItems: "center",
    justifyContent: "center",
  },
  emojiBtnActive: {
    backgroundColor: "#EDE9FE",
    borderWidth: 2,
    borderColor: "#7C3AED",
  },
  emojiChar: { fontSize: 20 },

  // ── Name input
  input: {
    backgroundColor: "#F9F5FF",
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 16,
    color: "#1F1346",
  },

  // ── Duration
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  durationPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9F5FF",
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  durationInput: {
    flex: 1,
    fontSize: 22,
    color: "#4C1D95",
    textAlign: "center",
  },
  durationUnit: {
    fontSize: 13,
    color: "#A78BFA",
  },
  durationSep: {
    fontSize: 22,
    color: "#C4B5FD",
    fontWeight: "300",
  },

  // ── Days
  daysInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  daysInput: {
    width: 80,
    backgroundColor: "#F9F5FF",
    borderWidth: 1.5,
    borderColor: "#DDD6FE",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 22,
    color: "#4C1D95",
    textAlign: "center",
  },
  daysUnit: {
    fontSize: 14,
    color: "#8B5CF6",
  },
  quickRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  quickChip: {
    backgroundColor: "#F5F3FF",
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EDE9FE",
  },
  quickChipActive: {
    backgroundColor: "#7C3AED",
    borderColor: "#7C3AED",
  },
  quickChipTxt: { fontSize: 13, color: "#8B5CF6" },
  quickChipTxtActive: { color: "white" },

  // ── Schedule
  scheduleToggle: {
    flexDirection: "row",
    backgroundColor: "#F5F3FF",
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  scheduleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: "center",
  },
  scheduleBtnActive: { backgroundColor: "#7C3AED" },
  scheduleBtnTxt: { fontSize: 13, color: "#8B5CF6" },
  scheduleBtnTxtActive: { color: "white" },

  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#F5F3FF",
    borderWidth: 1.5,
    borderColor: "#EDE9FE",
  },
  dayChipActive: { backgroundColor: "#7C3AED", borderColor: "#7C3AED" },
  dayChipTxt: { fontSize: 13, color: "#8B5CF6" },
  dayChipTxtActive: { color: "white" },

  // ── Features/Tools
  featuresHint: {
    fontSize: 12,
    color: "#A78BFA",
    marginBottom: 12,
  },
  toolRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#F9F5FF",
    borderWidth: 1.5,
    borderColor: "#EDE9FE",
    marginBottom: 8,
  },
  toolRowActive: {
    backgroundColor: "#EDE9FE",
    borderColor: "#7C3AED",
  },
  toolIcon: { fontSize: 20 },
  toolLabel: {
    flex: 1,
    fontSize: 14,
    color: "#6B7280",
  },
  toolLabelActive: { color: "#4C1D95" },
  toolCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#DDD6FE",
    alignItems: "center",
    justifyContent: "center",
  },
  toolCheckActive: {
    backgroundColor: "#7C3AED",
    borderColor: "#7C3AED",
  },
  toolCheckMark: { fontSize: 12, color: "white", fontWeight: "800" },

  // ── Save button
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#7C3AED",
    paddingVertical: 17,
    borderRadius: 20,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 5,
  },
  saveBtnDisabled: {
    backgroundColor: "#C4B5FD",
    shadowOpacity: 0,
    elevation: 0,
  },
  saveBtnTxt: {
    color: "white",
    fontSize: 16,
  },
});
