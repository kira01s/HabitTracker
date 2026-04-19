import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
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

import {
  getCalorieAdjustment,
  getCyclePhase,
  getMoodInfo,
  getPhaseAdvice,
} from "../../utils/cycleCalculations";
import { useLanguage } from "../../context/LanguageContext";
import BirthdatePicker, { calcAge } from "../../components/BirthdatePicker";

const ACTIVITIES = [
  { key: "sedentary", emoji: "🛋️", labelKey: "cal_sedentary", descKey: "cal_sedentary_desc", multiplier: 1.2 },
  { key: "light",     emoji: "🚶", labelKey: "cal_light",     descKey: "cal_light_desc",     multiplier: 1.375 },
  { key: "moderate",  emoji: "🏃", labelKey: "cal_moderate",  descKey: "cal_moderate_desc",  multiplier: 1.55 },
  { key: "active",    emoji: "💪", labelKey: "cal_active",    descKey: "cal_active_desc",    multiplier: 1.725 },
];

export default function CalorieCalculator() {
  const router = useRouter();
  const { fromHabit } = useLocalSearchParams();
  const { t } = useLanguage();

  const [unit, setUnit]         = useState("metric");
  const [weight, setWeight]     = useState("");
  const [height, setHeight]     = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [gender, setGender]     = useState("female");
  const [activity, setActivity] = useState("moderate");

  const [maintenance, setMaintenance] = useState(null);
  const [loss, setLoss]               = useState(null);
  const [gain, setGain]               = useState(null);
  const [bmi, setBmi]                 = useState(null);
  const [macros, setMacros]           = useState(null);
  const [macroGoal, setMacroGoal]     = useState("maintain");
  const [cyclePhase, setCyclePhase]   = useState("");
  const [adjustment, setAdjustment]   = useState(0);
  const [hasSaved, setHasSaved]       = useState(false);
  const [isEditing, setIsEditing]     = useState(false);

  useEffect(() => { loadData(); }, []);

  useFocusEffect(useCallback(() => { loadCycle(); }, []));

  const loadData = async () => {
    try {
      const [healthRaw, calRaw] = await AsyncStorage.multiGet(["userHealthData", "calorieGoal"])
        .then(pairs => pairs.map(([, v]) => v));

      if (healthRaw) {
        const d = JSON.parse(healthRaw);
        setWeight(d.weight || "");
        setHeight(d.height || "");
        setBirthdate(d.birthdate || "");
        setGender(d.gender || "female");
        setUnit(d.unit || "metric");
        setActivity(d.activity || "moderate");
      }

      if (calRaw && !fromHabit) {
        const cal = JSON.parse(calRaw);
        setMaintenance(cal.maintenance);
        setLoss(cal.loss);
        setGain(cal.gain);
        if (cal.bmi) setBmi(cal.bmi);
        if (cal.macros) setMacros(cal.macros);
        setHasSaved(true);
      }
    } catch (_) {}
  };

  const loadCycle = async () => {
    try {
      const raw = await AsyncStorage.getItem("cycleData");
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data?.date) setCyclePhase(getCyclePhase(data.date));
    } catch (_) {}
  };

  const calculate = async () => {
    const wRaw = Number(weight);
    const hRaw = Number(height);
    const a    = calcAge(birthdate);
    if (!wRaw || !hRaw || !a) return;

    const wKg = unit === "imperial" ? wRaw * 0.453592 : wRaw;
    const hCm = unit === "imperial" ? hRaw * 2.54     : hRaw;

    try {
      await AsyncStorage.setItem("userHealthData",
        JSON.stringify({ weight, height, birthdate, gender, unit, activity }));
    } catch (_) {}

    const bmr = gender === "female"
      ? 10 * wKg + 6.25 * hCm - 5 * a - 161
      : 10 * wKg + 6.25 * hCm - 5 * a + 5;

    const mult  = ACTIVITIES.find(l => l.key === activity)?.multiplier ?? 1.55;
    const base  = Math.round(bmr * mult);
    const adj   = gender === "female" && cyclePhase ? getCalorieAdjustment(cyclePhase) : 0;
    const final = base + adj;
    const bmiVal = parseFloat((wKg / Math.pow(hCm / 100, 2)).toFixed(1));

    // Macros calculation — protein differs per goal
    const fiberG = gender === "female" ? 25 : 38;
    const buildMacros = (kcal, proteinMult) => {
      const pG = Math.round(wKg * proteinMult);
      const fG = Math.round((kcal * 0.28) / 9);
      const cG = Math.max(Math.round((kcal - pG * 4 - fG * 9) / 4), 0);
      const sG = Math.round((kcal * 0.10) / 4);
      return { protein: pG, proteinKcal: pG * 4, fat: fG, fatKcal: fG * 9, carbs: cG, carbsKcal: cG * 4, fiber: fiberG, sugar: sG };
    };
    const macrosVal = {
      loss:     buildMacros(final - 400, 2.2), // higher protein to preserve muscle in deficit
      maintain: buildMacros(final,       1.7), // moderate
      gain:     buildMacros(final + 300, 1.9), // slightly more for building
    };

    setBmi(bmiVal);
    setMacros(macrosVal);
    setAdjustment(adj);
    setMaintenance(final);
    setLoss(final - 400);
    setGain(final + 300);
    setIsEditing(false);
    setHasSaved(false);
  };

  const saveAndReturn = async () => {
    if (!maintenance) return;
    try {
      await AsyncStorage.setItem("calorieGoal",
        JSON.stringify({ maintenance, loss, gain, bmi, macros, savedAt: new Date().toISOString() }));
      setHasSaved(true);
    } catch (_) {}
    // Stay on screen so user sees confirmation
  };

  const getBmiStatus = (v) => {
    if (v < 18.5) return { label: t("cal_underweight"),   color: "#3B82F6" };
    if (v < 25)   return { label: t("cal_normal_weight"), color: "#10B981" };
    if (v < 30)   return { label: t("cal_overweight"),    color: "#F59E0B" };
    return               { label: t("cal_obese"),         color: "#EF4444" };
  };

  const showResults  = maintenance !== null && !isEditing;
  const showForm     = !showResults;
  const weightLabel  = unit === "imperial" ? t("weight_lbs") : t("weight_kg");
  const heightLabel  = unit === "imperial" ? t("cal_height_label_in") : t("cal_height_label");

  return (
    <LinearGradient colors={["#F3E8FF", "#FCE7F3", "#FFF7ED"]} style={s.flex}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* ── Header ── */}
        <LinearGradient colors={["#A855F7", "#EC4899"]} style={s.hero}>
          <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={20} color="rgba(255,255,255,0.85)" />
          </TouchableOpacity>
          <View style={s.heroBody}>
            <Text style={s.heroEmoji}>🔥</Text>
            <Text style={s.heroTitle}>{t("cal_calc_title")}</Text>
            <Text style={s.heroSub}>
              {showResults ? t("cal_kcal_maintenance", { n: maintenance }) : t("cal_hero_sub")}
            </Text>
          </View>
          {showResults && (
            <TouchableOpacity style={s.editBadge} onPress={() => setIsEditing(true)}>
              <Ionicons name="create-outline" size={14} color="#A855F7" />
              <Text style={s.editBadgeTxt}>{t("cal_edit_badge")}</Text>
            </TouchableOpacity>
          )}
        </LinearGradient>

        {/* ── Cycle banner (female, no cycle data) ── */}
        {gender === "female" && !cyclePhase && showForm && (
          <TouchableOpacity
            style={s.cycleBanner}
            onPress={() => router.push("/tools/cycleTracker")}
            activeOpacity={0.8}
          >
            <Text style={s.cycleBannerEmoji}>🌸</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.cycleBannerTitle}>{t("cal_cycle_prompt_title")}</Text>
              <Text style={s.cycleBannerSub}>{t("cal_cycle_prompt_text")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#EC4899" />
          </TouchableOpacity>
        )}

        {/* ── Cycle connected badge ── */}
        {gender === "female" && cyclePhase && (
          <View style={s.cycleConnected}>
            <Ionicons name="checkmark-circle" size={15} color="#10B981" />
            <Text style={s.cycleConnectedTxt}>
              {t("cal_cycle_phase", { phase: cyclePhase })}
            </Text>
            <TouchableOpacity onPress={() => router.push("/tools/cycleTracker")}>
              <Text style={s.cycleConnectedLink}>{t("cal_cycle_edit")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Form ── */}
        {showForm && (
          <View style={s.card}>
            {/* Unit toggle */}
            <View style={s.segmented}>
              {["metric", "imperial"].map(u => (
                <TouchableOpacity
                  key={u}
                  style={[s.segBtn, unit === u && s.segBtnActive]}
                  onPress={() => setUnit(u)}
                >
                  <Text style={[s.segTxt, unit === u && s.segTxtActive]}>
                    {u === "metric" ? t("cal_unit_metric") : t("cal_unit_imperial")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Gender */}
            <Text style={s.label}>{t("cal_gender_label")}</Text>
            <View style={s.genderRow}>
              <TouchableOpacity
                style={[s.genderBtn, gender === "female" && s.genderFemale]}
                onPress={() => setGender("female")}
              >
                <Text style={[s.genderTxt, gender === "female" && { color: "#EC4899" }]}>{t("cal_female")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.genderBtn, gender === "male" && s.genderMale]}
                onPress={() => setGender("male")}
              >
                <Text style={[s.genderTxt, gender === "male" && { color: "#3B82F6" }]}>{t("cal_male")}</Text>
              </TouchableOpacity>
            </View>

            {/* Weight & Height side by side */}
            <View style={s.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{weightLabel}</Text>
                <TextInput
                  style={s.input}
                  keyboardType="numeric"
                  placeholder={unit === "imperial" ? "154" : "70"}
                  placeholderTextColor="#C4C4C4"
                  value={weight}
                  onChangeText={setWeight}
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{heightLabel}</Text>
                <TextInput
                  style={s.input}
                  keyboardType="numeric"
                  placeholder={unit === "imperial" ? "67" : "170"}
                  placeholderTextColor="#C4C4C4"
                  value={height}
                  onChangeText={setHeight}
                />
              </View>
            </View>

            {/* Birthdate */}
            <Text style={s.label}>{t("age_label")}</Text>
            <BirthdatePicker
              value={birthdate}
              onChange={setBirthdate}
              accentColor="#A855F7"
            />

            {/* Activity */}
            <Text style={s.label}>{t("cal_activity_level")}</Text>
            <View style={s.activityRow}>
              {ACTIVITIES.map(lvl => (
                <TouchableOpacity
                  key={lvl.key}
                  style={[s.actBtn, activity === lvl.key && s.actBtnActive]}
                  onPress={() => setActivity(lvl.key)}
                >
                  <Text style={s.actEmoji}>{lvl.emoji}</Text>
                  <Text style={[s.actLabel, activity === lvl.key && s.actLabelActive]}>
                    {t(lvl.labelKey)}
                  </Text>
                  <Text style={s.actDesc}>{t(lvl.descKey)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={s.calcBtn} onPress={calculate}>
              <Text style={s.calcBtnTxt}>{t("calculate")}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Results ── */}
        {showResults && (
          <View style={s.results}>

            {/* Saved banner */}
            {hasSaved && (
              <View style={s.savedBanner}>
                <Ionicons name="checkmark-circle" size={15} color="#059669" />
                <Text style={s.savedTxt}>{t("cal_saved_banner")}</Text>
              </View>
            )}

            {/* Cycle phase card */}
            {gender === "female" && cyclePhase && (() => {
              const mood = getMoodInfo(cyclePhase);
              return (
                <View style={[s.resultCard, { borderLeftColor: mood.color }]}>
                  <Text style={s.resultLabel}>{mood.emoji} {t("cal_cycle_phase_label", { phase: cyclePhase })}</Text>
                  <Text style={s.resultSub}>{t(getPhaseAdvice(cyclePhase))}</Text>
                  <Text style={[s.resultAdj, { color: adjustment > 0 ? "#D97706" : "#10B981" }]}>
                    {adjustment > 0 ? t("cal_kcal_adjusted", { n: adjustment }) : t("cal_no_kcal_adj")}
                  </Text>
                </View>
              );
            })()}

            {/* BMI */}
            {bmi && (() => {
              const st = getBmiStatus(bmi);
              return (
                <View style={[s.resultCard, { borderLeftColor: st.color }]}>
                  <Text style={s.resultLabel}>{t("cal_bmi_label")}</Text>
                  <Text style={[s.resultKcal, { color: st.color, fontSize: 36 }]}>{bmi}</Text>
                  <Text style={[s.resultSub, { color: st.color, fontWeight: "600" }]}>{st.label}</Text>
                  <Text style={s.resultSub}>{t("cal_bmi_scale")}</Text>
                </View>
              );
            })()}

            {/* Maintenance */}
            <View style={[s.resultCard, s.resultCardMain]}>
              <Text style={s.resultLabel}>{t("cal_maintenance")}</Text>
              <Text style={s.resultKcal}>{maintenance} <Text style={s.resultUnit}>kcal</Text></Text>
              <Text style={s.resultSub}>{t("cal_maintenance_desc")}</Text>
            </View>

            {/* Loss + Gain side by side */}
            <View style={s.resultRow}>
              <View style={[s.resultCardSm, { borderLeftColor: "#EC4899" }]}>
                <Text style={s.resultLabel}>{t("cal_weight_loss")}</Text>
                <Text style={[s.resultKcal, { color: "#EC4899", fontSize: 26 }]}>{loss}</Text>
                <Text style={s.resultUnit}>kcal</Text>
                <Text style={s.resultSub}>{t("cal_weight_loss_desc")}</Text>
              </View>
              <View style={[s.resultCardSm, { borderLeftColor: "#F59E0B" }]}>
                <Text style={s.resultLabel}>{t("cal_weight_gain")}</Text>
                <Text style={[s.resultKcal, { color: "#D97706", fontSize: 26 }]}>{gain}</Text>
                <Text style={s.resultUnit}>kcal</Text>
                <Text style={s.resultSub}>{t("cal_weight_gain_desc")}</Text>
              </View>
            </View>

            {/* Macros */}
            {macros && (() => {
              const m = macros[macroGoal];
              const GOAL_TABS = [
                { key: "loss",     label: t("cal_weight_loss"),  color: "#EC4899" },
                { key: "maintain", label: t("cal_goal_maintain"), color: "#A855F7" },
                { key: "gain",     label: t("cal_weight_gain"),  color: "#F59E0B" },
              ];
              const ITEMS = [
                { label: t("cal_macro_protein"), g: m.protein, kcal: m.proteinKcal, color: "#EF4444", bg: "#FEF2F2",
                  desc: macroGoal === "loss" ? t("cal_protein_desc_loss") : macroGoal === "gain" ? t("cal_protein_desc_gain") : t("cal_protein_desc_maintain") },
                { label: t("cal_macro_carbs"),   g: m.carbs,   kcal: m.carbsKcal,   color: "#F59E0B", bg: "#FFFBEB", desc: t("cal_carbs_desc") },
                { label: t("cal_macro_fat"),     g: m.fat,     kcal: m.fatKcal,     color: "#8B5CF6", bg: "#F5F3FF", desc: t("cal_fat_desc") },
                { label: t("cal_macro_fiber"),   g: m.fiber,   kcal: null,           color: "#10B981", bg: "#ECFDF5", desc: t("cal_fiber_desc") },
                { label: t("cal_macro_sugar"),   g: `< ${m.sugar}`, kcal: null,     color: "#EC4899", bg: "#FDF2F8", desc: t("cal_sugar_desc") },
              ];
              return (
                <View style={s.macroCard}>
                  <Text style={s.macroTitle}>{t("cal_macro_title")}</Text>
                  {/* Goal tabs */}
                  <View style={s.macroTabs}>
                    {GOAL_TABS.map(tab => (
                      <TouchableOpacity
                        key={tab.key}
                        style={[s.macroTab, macroGoal === tab.key && { backgroundColor: tab.color }]}
                        onPress={() => setMacroGoal(tab.key)}
                      >
                        <Text style={[s.macroTabTxt, macroGoal === tab.key && { color: "white" }]}>{tab.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {/* Macro grid */}
                  <View style={s.macroGrid}>
                    {ITEMS.map(item => (
                      <View key={item.label} style={[s.macroItem, { backgroundColor: item.bg }]}>
                        <Text style={[s.macroValue, { color: item.color }]}>
                          {item.g}<Text style={s.macroUnit}>g</Text>
                        </Text>
                        {item.kcal !== null && (
                          <Text style={[s.macroKcal, { color: item.color }]}>{item.kcal} kcal</Text>
                        )}
                        <Text style={s.macroLabel}>{item.label}</Text>
                        <Text style={s.macroDesc}>{item.desc}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })()}

            {/* Formula */}
            <View style={s.formulaCard}>
              <Text style={s.formulaTitle}>{t("cal_formula_title")}</Text>
              <Text style={s.formulaTxt}>{t("cal_formula_text")}</Text>
            </View>

            <TouchableOpacity
              style={[s.saveBtn, hasSaved && { backgroundColor: "#059669" }]}
              onPress={saveAndReturn}
              disabled={hasSaved}
            >
              <Ionicons name="checkmark-circle" size={20} color="white" />
              <Text style={s.saveBtnTxt}>
                {hasSaved ? t("cal_saved_banner") : (fromHabit ? t("cal_save_return_habit").replace("{{habit}}", fromHabit) : t("save"))}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  flex:   { flex: 1 },
  scroll: { paddingBottom: 32 },

  // ── Hero ──
  hero: {
    paddingTop: 56,
    paddingBottom: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    marginBottom: 20,
  },
  backBtn: {
    position: "absolute",
    top: 56,
    left: 20,
    padding: 8,
  },
  heroBody: { alignItems: "center" },
  heroEmoji: { fontSize: 44, marginBottom: 10 },
  heroTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "white",
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 14,
    color: "rgba(255,255,255,0.82)",
    fontWeight: "500",
  },
  editBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "white",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 16,
  },
  editBadgeTxt: { fontSize: 13, fontWeight: "700", color: "#A855F7" },

  // ── Cycle banners ──
  cycleBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FDF2F8",
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F9A8D4",
  },
  cycleBannerEmoji: { fontSize: 22 },
  cycleBannerTitle: { fontSize: 13, fontWeight: "700", color: "#9D174D", marginBottom: 2 },
  cycleBannerSub:   { fontSize: 12, color: "#BE185D", lineHeight: 17 },

  cycleConnected: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#6EE7B7",
  },
  cycleConnectedTxt:  { flex: 1, fontSize: 12, color: "#065F46", fontWeight: "600" },
  cycleConnectedLink: { fontSize: 12, color: "#059669", fontWeight: "700" },

  // ── Form card ──
  card: {
    backgroundColor: "white",
    borderRadius: 28,
    padding: 22,
    marginHorizontal: 20,
    marginBottom: 16,
    shadowColor: "#A855F7",
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },

  segmented: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  segBtnActive: {
    backgroundColor: "white",
    shadowColor: "#6D28D9",
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 2,
  },
  segTxt:       { fontSize: 13, color: "#9CA3AF", fontWeight: "500" },
  segTxtActive: { color: "#7C3AED", fontWeight: "700" },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  genderRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
  genderBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },
  genderFemale: { backgroundColor: "#FCE7F3" },
  genderMale:   { backgroundColor: "#DBEAFE" },
  genderTxt:    { fontSize: 15, fontWeight: "600", color: "#6B7280" },

  rowInputs: { flexDirection: "row", marginBottom: 0 },

  input: {
    backgroundColor: "#F7F8FA",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#1F2937",
    fontWeight: "600",
    marginBottom: 16,
  },

  activityRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 22,
  },
  actBtn: {
    width: "47%",
    backgroundColor: "#F7F8FA",
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  actBtnActive: {
    backgroundColor: "#EDE9FE",
    borderColor: "#A855F7",
  },
  actEmoji:      { fontSize: 20, marginBottom: 4 },
  actLabel:      { fontSize: 13, fontWeight: "700", color: "#374151" },
  actLabelActive:{ color: "#7C3AED" },
  actDesc:       { fontSize: 11, color: "#9CA3AF", marginTop: 2 },

  calcBtn: {
    backgroundColor: "#A855F7",
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    shadowColor: "#A855F7",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  calcBtnTxt: { color: "white", fontWeight: "800", fontSize: 16, letterSpacing: 0.2 },

  // ── Results ──
  results: { paddingHorizontal: 20, gap: 12 },

  savedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#6EE7B7",
  },
  savedTxt: { fontSize: 12, color: "#065F46", fontWeight: "600" },

  resultCard: {
    backgroundColor: "white",
    borderRadius: 22,
    padding: 20,
    borderLeftWidth: 4,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  resultCardMain: {
    borderLeftColor: "#A855F7",
    shadowColor: "#A855F7",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 5,
  },
  resultRow: { flexDirection: "row", gap: 12 },
  resultCardSm: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 20,
    padding: 16,
    borderLeftWidth: 4,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  resultLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9CA3AF",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  resultKcal: {
    fontSize: 42,
    fontWeight: "800",
    color: "#7C3AED",
    letterSpacing: -1,
    lineHeight: 48,
  },
  resultUnit: { fontSize: 14, fontWeight: "600", color: "#9CA3AF" },
  resultSub:  { fontSize: 12, color: "#9CA3AF", marginTop: 4 },
  resultAdj:  { fontSize: 13, fontWeight: "700", marginTop: 6 },

  macroCard: {
    backgroundColor: "white",
    borderRadius: 22,
    padding: 20,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  macroTitle: { fontSize: 15, fontWeight: "800", color: "#1F2937", marginBottom: 12 },
  macroTabs: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    padding: 3,
    gap: 3,
    marginBottom: 14,
  },
  macroTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: "center",
  },
  macroTabTxt: { fontSize: 11, fontWeight: "700", color: "#9CA3AF" },
  macroGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  macroItem: {
    width: "47%",
    borderRadius: 16,
    padding: 14,
  },
  macroValue: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  macroKcal:  { fontSize: 12, fontWeight: "700", opacity: 0.7, marginTop: 1 },
  macroUnit:  { fontSize: 13, fontWeight: "600" },
  macroLabel: { fontSize: 13, fontWeight: "700", color: "#374151", marginTop: 4 },
  macroDesc:  { fontSize: 11, color: "#9CA3AF", marginTop: 2 },

  formulaCard: {
    backgroundColor: "#FAFAFA",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  formulaTitle: { fontSize: 12, fontWeight: "700", color: "#374151", marginBottom: 6 },
  formulaTxt:   { fontSize: 11, color: "#6B7280", lineHeight: 18, fontFamily: "monospace" },

  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#7C3AED",
    borderRadius: 18,
    paddingVertical: 16,
    shadowColor: "#7C3AED",
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  saveBtnTxt: { color: "white", fontSize: 15, fontWeight: "700" },
});
