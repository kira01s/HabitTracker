import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import BirthdatePicker from "../BirthdatePicker";
import {
  getCalorieAdjustment,
  getCyclePhase,
  getMoodInfo,
  getPhaseAdvice,
} from "../../utils/cycleCalculations";
import { useLanguage } from "../../context/LanguageContext";

const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export function InlineCalorieCalculator({ habitName }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState("metric");
  const [gender, setGender] = useState("female");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [activity, setActivity] = useState("moderate");
  const [maintenance, setMaintenance] = useState(null);
  const [loss, setLoss] = useState(null);
  const [gain, setGain] = useState(null);
  const [bmi, setBmi] = useState(null);
  const [macros, setMacros] = useState(null);
  const [cyclePhase, setCyclePhase] = useState("");
  const [adjustment, setAdjustment] = useState(0);
  const [cycleModal, setCycleModal] = useState(false);
  const [cycleDay, setCycleDay] = useState("");
  const [cycleMonth, setCycleMonth] = useState("");
  const [cycleYear, setCycleYear] = useState("");
  const [selectedGoal, setSelectedGoal] = useState("maintain");

  useEffect(() => {
    (async () => {
      try {
        const [healthRaw, cycleRaw, calRaw] = await AsyncStorage.multiGet([
          "userHealthData", "cycleData", "calorieGoal",
        ]).then((pairs) => pairs.map(([, v]) => v));
        if (healthRaw) {
          const d = JSON.parse(healthRaw);
          setWeight(d.weight || "");
          setHeight(d.height || "");
          setBirthdate(d.birthdate || "");
          setGender(d.gender || "female");
          setUnit(d.unit || "metric");
          setActivity(d.activity || "moderate");
        }
        if (cycleRaw) {
          const c = JSON.parse(cycleRaw);
          if (c?.date) setCyclePhase(getCyclePhase(c.date));
        }
        if (calRaw) {
          const cal = JSON.parse(calRaw);
          setMaintenance(cal.maintenance);
          setLoss(cal.loss);
          setGain(cal.gain);
          if (cal.bmi) setBmi(cal.bmi);
          if (cal.macros) setMacros(cal.macros);
        }
      } catch (_) {}
    })();
  }, []);

  const saveCycleDate = async () => {
    const d = cycleDay.padStart(2, "0");
    const m = cycleMonth.padStart(2, "0");
    const y = cycleYear || new Date().getFullYear().toString();
    const dateStr = `${y}-${m}-${d}`;
    if (!cycleDay || !cycleMonth) return;
    try {
      await AsyncStorage.setItem("cycleData", JSON.stringify({ date: dateStr }));
    } catch (_) {}
    const newPhase = getCyclePhase(dateStr);
    setCyclePhase(newPhase);
    setCycleModal(false);
    if (weight && height) {
      const wRaw = Number(weight);
      const hRaw = Number(height);
      const a = (() => {
        if (birthdate) {
          const [dd, mm, yyyy] = birthdate.split("/");
          const birth = new Date(+yyyy, +mm - 1, +dd);
          const today = new Date();
          let age = today.getFullYear() - birth.getFullYear();
          const mo = today.getMonth() - birth.getMonth();
          if (mo < 0 || (mo === 0 && today.getDate() < birth.getDate())) age--;
          return age;
        }
        return 0;
      })();
      if (wRaw && hRaw && a) {
        const wKg = unit === "imperial" ? wRaw * 0.453592 : wRaw;
        const hCm = unit === "imperial" ? hRaw * 2.54 : hRaw;
        const bmr = gender === "female"
          ? 10 * wKg + 6.25 * hCm - 5 * a - 161
          : 10 * wKg + 6.25 * hCm - 5 * a + 5;
        const mult = ACTIVITY_MULTIPLIERS[activity] ?? 1.55;
        const base = Math.round(bmr * mult);
        const adj = getCalorieAdjustment(newPhase);
        const final = base + adj;
        setAdjustment(adj);
        setMaintenance(final);
        setLoss(final - 400);
        setGain(final + 300);
        try {
          await AsyncStorage.setItem("calorieGoal",
            JSON.stringify({ maintenance: final, loss: final - 400, gain: final + 300, bmi, savedAt: new Date().toISOString() }));
        } catch (_) {}
      }
    }
  };

  const calculate = async () => {
    const wRaw = Number(weight);
    const hRaw = Number(height);
    const a = (() => {
      if (birthdate) {
        const [dd, mm, yyyy] = birthdate.split("/");
        const birth = new Date(+yyyy, +mm - 1, +dd);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const mo = today.getMonth() - birth.getMonth();
        if (mo < 0 || (mo === 0 && today.getDate() < birth.getDate())) age--;
        return age;
      }
      return 0;
    })();
    if (!wRaw || !hRaw || !a) return;
    const wKg = unit === "imperial" ? wRaw * 0.453592 : wRaw;
    const hCm = unit === "imperial" ? hRaw * 2.54 : hRaw;
    try {
      await AsyncStorage.setItem("userHealthData", JSON.stringify({ weight, height, birthdate, gender, unit, activity }));
    } catch (_) {}
    const bmr = gender === "female"
      ? 10 * wKg + 6.25 * hCm - 5 * a - 161
      : 10 * wKg + 6.25 * hCm - 5 * a + 5;
    const mult = ACTIVITY_MULTIPLIERS[activity] ?? 1.55;
    const base = Math.round(bmr * mult);
    const adj = gender === "female" && cyclePhase ? getCalorieAdjustment(cyclePhase) : 0;
    const final = base + adj;
    const bmiVal = parseFloat((wKg / Math.pow(hCm / 100, 2)).toFixed(1));

    const fiberG = gender === "female" ? 25 : 38;
    const buildMacros = (kcal, proteinMult) => {
      const pG = Math.round(wKg * proteinMult);
      const fG = Math.round((kcal * 0.28) / 9);
      const cG = Math.max(Math.round((kcal - pG * 4 - fG * 9) / 4), 0);
      const sG = Math.round((kcal * 0.10) / 4);
      return { protein: pG, proteinKcal: pG * 4, fat: fG, fatKcal: fG * 9, carbs: cG, carbsKcal: cG * 4, fiber: fiberG, sugar: sG };
    };
    const macrosVal = {
      loss:     buildMacros(final - 400, 2.2),
      maintain: buildMacros(final,       1.7),
      gain:     buildMacros(final + 300, 1.9),
    };

    setBmi(bmiVal);
    setMacros(macrosVal);
    setAdjustment(adj);
    setMaintenance(final);
    setLoss(final - 400);
    setGain(final + 300);
    try {
      await AsyncStorage.setItem("calorieGoal", JSON.stringify({
        maintenance: final, loss: final - 400, gain: final + 300,
        bmi: bmiVal, macros: macrosVal, savedAt: new Date().toISOString()
      }));
    } catch (_) {}
  };

  const getBmiStatus = (v) => {
    if (v < 18.5) return { label: t("cal_underweight"), color: "#3B82F6" };
    if (v < 25) return { label: t("cal_normal_weight"), color: "#10B981" };
    if (v < 30) return { label: t("cal_overweight"), color: "#F59E0B" };
    return { label: t("cal_obese"), color: "#EF4444" };
  };

  return (
    <View style={cal.card}>
      {/* ── Header ── */}
      <TouchableOpacity style={cal.header} onPress={() => setOpen(o => !o)} activeOpacity={0.8}>
        <LinearGradient colors={["#A855F7", "#EC4899"]} style={cal.headerIcon}>
          <Text style={{ fontSize: 16 }}>🔥</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={cal.headerTitle}>{t("cal_calc_title")}</Text>
          <Text style={cal.headerSub}>
            {maintenance !== null
              ? t("cal_header_has", { n: maintenance, action: open ? t("cal_action_collapse") : t("cal_action_edit") })
              : t("cal_header_empty")}
          </Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color="#A855F7" />
      </TouchableOpacity>

      {/* ── Saved summary (collapsed) ── */}
      {!open && maintenance !== null && (() => {
        const GOALS = [
          { key: "loss",     label: t("cal_goal_loss"),     value: loss,        color: "#EC4899" },
          { key: "maintain", label: t("cal_goal_maintain"), value: maintenance, color: "#7C3AED" },
          { key: "gain",     label: t("cal_goal_gain"),     value: gain,        color: "#D97706" },
        ];
        const active = GOALS.find(g => g.key === selectedGoal) || GOALS[1];
        return (
          <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
            <View style={cal.goalSelector}>
              {GOALS.map(g => (
                <TouchableOpacity
                  key={g.key}
                  style={[cal.goalSelectorBtn, selectedGoal === g.key && { borderBottomColor: g.color, borderBottomWidth: 2 }]}
                  onPress={() => setSelectedGoal(g.key)}
                >
                  <Text
                    style={[cal.goalSelectorTxt, selectedGoal === g.key && { color: g.color, fontWeight: "700" }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {g.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={[cal.summaryBig, { borderColor: active.color + "30" }]}>
              <Text style={[cal.summaryBigVal, { color: active.color }]}>{active.value}</Text>
              <Text style={cal.summaryBigUnit}>kcal / {t("days_unit_single")}</Text>
              {bmi && (() => {
                const bs = getBmiStatus(bmi);
                return <Text style={[cal.summaryBmi, { color: bs.color }]}>BMI {bmi} · {bs.label}</Text>;
              })()}
            </View>
          </View>
        );
      })()}

      {/* ── Macro highlight — specific to habit type ── */}
      {maintenance !== null && macros && (() => {
        const isProtein = habitName?.toLowerCase().includes("protein");
        const isSugar   = habitName?.toLowerCase().includes("sugar");
        if (!isProtein && !isSugar) return null;
        const m = macros.maintain;
        return (
          <View style={cal.macroHighlight}>
            {isProtein && (
              <>
                <Text style={cal.macroHighlightTitle}>{t("cal_protein_goal_title")}</Text>
                <View style={cal.macroHighlightRow}>
                  {[
                    { label: t("cal_weight_loss"),   val: macros.loss.protein,     note: "2.2g/kg", color: "#EC4899" },
                    { label: t("cal_maintenance"),   val: macros.maintain.protein, note: "1.7g/kg", color: "#7C3AED" },
                    { label: t("cal_weight_gain"),   val: macros.gain.protein,     note: "1.9g/kg", color: "#F59E0B" },
                  ].map(item => (
                    <View key={item.label} style={cal.macroHighlightChip}>
                      <Text style={[cal.macroHighlightVal, { color: item.color }]}>{item.val}g</Text>
                      <Text style={cal.macroHighlightKcal}>{item.val * 4} kcal</Text>
                      <Text style={cal.macroHighlightLabel}>{item.label}</Text>
                      <Text style={cal.macroHighlightNote}>{item.note}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            {isSugar && (
              <>
                <Text style={cal.macroHighlightTitle}>{t("cal_max_sugar_title")}</Text>
                <View style={[cal.macroHighlightChip, { alignSelf: "center", paddingHorizontal: 24 }]}>
                  <Text style={[cal.macroHighlightVal, { color: "#EC4899", fontSize: 32 }]}>
                    {"< "}{m.sugar}g
                  </Text>
                  <Text style={cal.macroHighlightKcal}>{m.sugar * 4} kcal</Text>
                  <Text style={cal.macroHighlightLabel}>{t("cal_sugar_desc")}</Text>
                  <Text style={cal.macroHighlightNote}>{t("cal_sugar_who")}</Text>
                </View>
              </>
            )}
          </View>
        );
      })()}

      {open && (
        <View style={cal.body}>
          {/* Unit toggle */}
          <View style={cal.seg}>
            {["metric", "imperial"].map(u => (
              <TouchableOpacity key={u} style={[cal.segBtn, unit === u && cal.segActive]} onPress={() => setUnit(u)}>
                <Text style={[cal.segTxt, unit === u && cal.segTxtActive]}>
                  {u === "metric" ? "kg / cm" : "lbs / in"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Gender */}
          <View style={cal.row}>
            {["female", "male"].map(g => (
              <TouchableOpacity
                key={g}
                style={[cal.genderBtn, gender === g && (g === "female" ? cal.genderF : cal.genderM)]}
                onPress={() => setGender(g)}
              >
                <Text style={[cal.genderTxt, gender === g && (g === "female" ? { color: "#EC4899" } : { color: "#2563EB" })]}>
                  {g === "female" ? t("cal_female") : t("cal_male")}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Weight + Height */}
          <View style={cal.row}>
            <View style={{ flex: 1 }}>
              <Text style={cal.label}>{unit === "imperial" ? t("cal_weight_label_lbs") : t("cal_weight_label")}</Text>
              <TextInput style={cal.input} keyboardType="numeric"
                placeholder={unit === "imperial" ? "154" : "70"} placeholderTextColor="#C4B5FD"
                value={weight} onChangeText={setWeight} />
            </View>
            <View style={{ width: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={cal.label}>{unit === "imperial" ? t("cal_height_label_in") : t("cal_height_label")}</Text>
              <TextInput style={cal.input} keyboardType="numeric"
                placeholder={unit === "imperial" ? "67" : "170"} placeholderTextColor="#C4B5FD"
                value={height} onChangeText={setHeight} />
            </View>
          </View>

          {/* Birthdate */}
          <Text style={cal.label}>{t("cal_dob")}</Text>
          <BirthdatePicker value={birthdate} onChange={setBirthdate} accentColor="#A855F7" />

          {/* Activity */}
          <Text style={cal.label}>{t("cal_activity_level")}</Text>
          <View style={cal.actGrid}>
            {[
              { key: "sedentary", label: t("cal_sedentary"), description: t("cal_sedentary_desc"), emoji: "🛋️", multiplier: 1.2 },
              { key: "light",     label: t("cal_light"),     description: t("cal_light_desc"),     emoji: "🚶", multiplier: 1.375 },
              { key: "moderate",  label: t("cal_moderate"),  description: t("cal_moderate_desc"),  emoji: "🏃", multiplier: 1.55 },
              { key: "active",    label: t("cal_active"),    description: t("cal_active_desc"),    emoji: "💪", multiplier: 1.725 },
            ].map(lv => (
              <TouchableOpacity
                key={lv.key}
                style={[cal.actBtn, activity === lv.key && cal.actBtnActive]}
                onPress={() => setActivity(lv.key)}
              >
                <Text style={cal.actEmoji}>{lv.emoji}</Text>
                <Text style={[cal.actLabel, activity === lv.key && cal.actLabelActive]} numberOfLines={2} adjustsFontSizeToFit>{lv.label}</Text>
                <Text style={cal.actDesc}>{lv.description}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Cycle link (female only) */}
          {gender === "female" && (
            <>
              <View style={cyclePhase ? cal.cycleConnected : cal.cycleBanner}>
                <Text style={{ fontSize: 16 }}>{cyclePhase ? "✅" : "🌸"}</Text>
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => {
                    const today = new Date();
                    setCycleDay(String(today.getDate()));
                    setCycleMonth(String(today.getMonth() + 1));
                    setCycleYear(String(today.getFullYear()));
                    setCycleModal(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={cyclePhase ? cal.cycleConnTxt : cal.cycleBannerTxt}>
                    {cyclePhase
                      ? t("cal_cycle_connected_inline", { phase: cyclePhase })
                      : t("cal_cycle_link")}
                  </Text>
                </TouchableOpacity>
                {cyclePhase ? (
                  <TouchableOpacity
                    onPress={async () => {
                      await AsyncStorage.removeItem("cycleData");
                      setCyclePhase("");
                      setAdjustment(0);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={18} color="#EF4444" />
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="chevron-forward" size={14} color="#EC4899" />
                )}
              </View>

              <Modal visible={cycleModal} transparent animationType="slide">
                <KeyboardAvoidingView
                  style={{ flex: 1 }}
                  behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                  <TouchableOpacity
                    style={cal.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setCycleModal(false)}
                  >
                    <TouchableOpacity activeOpacity={1} style={cal.modalSheet}>
                      <View style={cal.modalHandle} />
                      <Text style={cal.modalTitle}>{t("cal_cycle_modal_title")}</Text>
                      <Text style={cal.modalSub}>{t("cal_cycle_modal_sub")}</Text>

                      <View style={cal.modalDateRow}>
                        <View style={cal.modalDateField}>
                          <Text style={cal.modalDateLabel}>{t("cal_day")}</Text>
                          <TextInput
                            style={cal.modalDateInput}
                            keyboardType="numeric"
                            maxLength={2}
                            placeholder="DD"
                            placeholderTextColor="#C4B5FD"
                            value={cycleDay}
                            onChangeText={setCycleDay}
                          />
                        </View>
                        <View style={cal.modalDateField}>
                          <Text style={cal.modalDateLabel}>{t("cal_month")}</Text>
                          <TextInput
                            style={cal.modalDateInput}
                            keyboardType="numeric"
                            maxLength={2}
                            placeholder="MM"
                            placeholderTextColor="#C4B5FD"
                            value={cycleMonth}
                            onChangeText={setCycleMonth}
                          />
                        </View>
                        <View style={cal.modalDateField}>
                          <Text style={cal.modalDateLabel}>{t("cal_year")}</Text>
                          <TextInput
                            style={cal.modalDateInput}
                            keyboardType="numeric"
                            maxLength={4}
                            placeholder="YYYY"
                            placeholderTextColor="#C4B5FD"
                            value={cycleYear}
                            onChangeText={setCycleYear}
                          />
                        </View>
                      </View>

                      <TouchableOpacity style={cal.modalSaveBtn} onPress={saveCycleDate}>
                        <Text style={cal.modalSaveTxt}>{t("cal_save_connect")}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={cal.modalCancelBtn} onPress={() => setCycleModal(false)}>
                        <Text style={cal.modalCancelTxt}>{t("cal_cancel")}</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  </TouchableOpacity>
                </KeyboardAvoidingView>
              </Modal>
            </>
          )}

          {/* Cycle phase info card */}
          {gender === "female" && cyclePhase && maintenance === null && (() => {
            const mood = getMoodInfo(cyclePhase);
            const adj = getCalorieAdjustment(cyclePhase);
            return (
              <View style={[cal.phaseCard, { borderColor: mood.color + "44", marginBottom: 14 }]}>
                <Text style={cal.phaseTitle}>{mood.emoji} {t("cal_cycle_phase_label", { phase: cyclePhase })}</Text>
                <Text style={cal.phaseSub}>{t(getPhaseAdvice(cyclePhase))}</Text>
                {adj !== 0 && (
                  <Text style={[cal.phaseAdj, { color: adj > 0 ? "#D97706" : "#059669" }]}>
                    {t("cal_cycle_adj_pending", { adj: adj > 0 ? `+${adj}` : adj })}
                  </Text>
                )}
              </View>
            );
          })()}

          {/* Calculate button */}
          <TouchableOpacity style={cal.calcBtn} onPress={calculate} activeOpacity={0.85}>
            <Text style={cal.calcBtnTxt}>{t("cal_calculate")}</Text>
          </TouchableOpacity>

          {/* Results */}
          {maintenance !== null && (
            <View style={cal.results}>
              {gender === "female" && cyclePhase && (() => {
                const mood = getMoodInfo(cyclePhase);
                return (
                  <View style={[cal.phaseCard, { borderColor: mood.color + "44" }]}>
                    <Text style={cal.phaseTitle}>{mood.emoji} {t("cal_cycle_phase_label", { phase: cyclePhase })}</Text>
                    <Text style={cal.phaseSub}>{t(getPhaseAdvice(cyclePhase))}</Text>
                    {adjustment !== 0 && (
                      <Text style={[cal.phaseAdj, { color: adjustment > 0 ? "#D97706" : "#059669" }]}>
                        {t("cal_cycle_adj_done", { adj: adjustment > 0 ? `+${adjustment}` : adjustment })}
                      </Text>
                    )}
                  </View>
                );
              })()}

              {(() => {
                const GOALS = [
                  { key: "loss",     label: t("cal_goal_loss"),     value: loss,        color: "#EC4899" },
                  { key: "maintain", label: t("cal_goal_maintain"), value: maintenance, color: "#7C3AED" },
                  { key: "gain",     label: t("cal_goal_gain"),     value: gain,        color: "#D97706" },
                ];
                const active = GOALS.find(g => g.key === selectedGoal) || GOALS[1];
                return (
                  <>
                    <View style={cal.goalSelector}>
                      {GOALS.map(g => (
                        <TouchableOpacity
                          key={g.key}
                          style={[cal.goalSelectorBtn, selectedGoal === g.key && { borderBottomColor: g.color, borderBottomWidth: 2 }]}
                          onPress={() => setSelectedGoal(g.key)}
                        >
                          <Text style={[cal.goalSelectorTxt, selectedGoal === g.key && { color: g.color, fontWeight: "700" }]}>
                            {g.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <View style={[cal.summaryBig, { borderColor: active.color + "30" }]}>
                      <Text style={[cal.summaryBigVal, { color: active.color }]}>{active.value}</Text>
                      <Text style={cal.summaryBigUnit}>kcal / {t("days_unit_single")}</Text>
                    </View>
                  </>
                );
              })()}

              {bmi && (() => {
                const bs = getBmiStatus(bmi);
                return (
                  <View style={[cal.bmiRow, { backgroundColor: bs.color + "12" }]}>
                    <Text style={cal.bmiLabel}>{t("cal_bmi_label")}</Text>
                    <Text style={[cal.bmiVal, { color: bs.color }]}>{bmi}</Text>
                    <Text style={[cal.bmiStatus, { color: bs.color }]}>{bs.label}</Text>
                  </View>
                );
              })()}

              {/* Save button — collapses back to summary view */}
              <TouchableOpacity
                style={cal.saveBtn}
                onPress={() => setOpen(false)}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle" size={18} color="white" />
                <Text style={cal.saveBtnTxt}>{t("save")}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const cal = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 22,
    marginTop: 10,
    shadowColor: "#A855F7",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    overflow: "hidden",
  },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 12 },
  headerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 15, fontWeight: "700", color: "#1F2937" },
  headerSub:   { fontSize: 12, color: "#9CA3AF", marginTop: 2 },
  summaryRow: { flexDirection: "row", paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
  summaryChip: { flex: 1, backgroundColor: "#F7F8FA", borderRadius: 12, paddingVertical: 10, alignItems: "center" },
  summaryLabel: { fontSize: 10, fontWeight: "600", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.3 },
  summaryVal:   { fontSize: 16, fontWeight: "800", marginTop: 2 },
  macroHighlight: { marginHorizontal: 16, marginBottom: 14, backgroundColor: "#F9F5FF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E9D5FF" },
  macroHighlightTitle: { fontSize: 13, fontWeight: "800", color: "#5B21B6", marginBottom: 12 },
  macroHighlightRow: { flexDirection: "row", gap: 8 },
  macroHighlightChip: { flex: 1, backgroundColor: "white", borderRadius: 14, padding: 12, alignItems: "center", shadowColor: "#6D28D9", shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  macroHighlightVal:   { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  macroHighlightKcal:  { fontSize: 11, color: "#9CA3AF", fontWeight: "600", marginTop: 2 },
  macroHighlightLabel: { fontSize: 10, fontWeight: "700", color: "#374151", marginTop: 4 },
  macroHighlightNote:  { fontSize: 9,  color: "#A78BFA", fontWeight: "600", marginTop: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 18 },
  seg: { flexDirection: "row", backgroundColor: "#F3F4F6", borderRadius: 12, padding: 3, marginBottom: 14 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center" },
  segActive: { backgroundColor: "white", shadowColor: "#6D28D9", shadowOpacity: 0.07, shadowRadius: 4, elevation: 2 },
  segTxt:       { fontSize: 13, color: "#9CA3AF", fontWeight: "500" },
  segTxtActive: { color: "#7C3AED", fontWeight: "700" },
  row: { flexDirection: "row", gap: 10, marginBottom: 14 },
  genderBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, alignItems: "center", backgroundColor: "#F3F4F6" },
  genderF:   { backgroundColor: "#FCE7F3" },
  genderM:   { backgroundColor: "#DBEAFE" },
  genderTxt: { fontSize: 14, color: "#6B7280", fontWeight: "600" },
  label: { fontSize: 12, fontWeight: "700", color: "#6B7280", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.3 },
  input: { backgroundColor: "#F7F8FA", borderRadius: 12, padding: 13, fontSize: 15, fontWeight: "600", color: "#1F2937", marginBottom: 14 },
  actGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  actBtn:       { width: "47%", backgroundColor: "#F7F8FA", borderRadius: 14, padding: 10, borderWidth: 1.5, borderColor: "transparent", minHeight: 80 },
  actBtnActive: { backgroundColor: "#EDE9FE", borderColor: "#A855F7" },
  actEmoji:      { fontSize: 18, marginBottom: 3 },
  actLabel:      { fontSize: 13, fontWeight: "700", color: "#374151" },
  actLabelActive:{ color: "#7C3AED" },
  actDesc:       { fontSize: 11, color: "#9CA3AF", marginTop: 1 },
  cycleBanner: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#FDF2F8", borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: "#F9A8D4" },
  cycleBannerTxt: { fontSize: 12, color: "#BE185D", fontWeight: "600" },
  cycleConnected: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#ECFDF5", borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: "#6EE7B7" },
  cycleConnTxt: { fontSize: 12, color: "#065F46", fontWeight: "600" },
  calcBtn: { backgroundColor: "#7C3AED", borderRadius: 16, paddingVertical: 14, alignItems: "center", shadowColor: "#7C3AED", shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  calcBtnTxt: { color: "white", fontWeight: "800", fontSize: 15 },
  saveBtn: { backgroundColor: "#059669", borderRadius: 16, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  saveBtnTxt: { color: "white", fontWeight: "800", fontSize: 15 },
  results: { gap: 10, marginTop: 16 },
  phaseCard: { backgroundColor: "#FAFAFA", borderRadius: 14, padding: 12, borderWidth: 1.5 },
  phaseTitle: { fontSize: 13, fontWeight: "700", color: "#1F2937", marginBottom: 2 },
  phaseSub:   { fontSize: 12, color: "#6B7280", marginBottom: 4 },
  phaseAdj:   { fontSize: 13, fontWeight: "700" },
  goalSelector: { flexDirection: "row", backgroundColor: "#F3F4F6", borderRadius: 12, padding: 3, marginBottom: 10 },
  goalSelectorBtn: { flex: 1, paddingVertical: 9, alignItems: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  goalSelectorTxt: { fontSize: 11, color: "#9CA3AF", fontWeight: "500", textAlign: "center" },
  summaryBig: { alignItems: "center", backgroundColor: "#F9F5FF", borderRadius: 16, paddingVertical: 16, borderWidth: 1.5, marginTop: 4 },
  summaryBigVal: { fontSize: 42, fontWeight: "800", letterSpacing: -1 },
  summaryBigUnit: { fontSize: 13, color: "#9CA3AF", fontWeight: "600", marginTop: 2 },
  summaryBmi: { fontSize: 12, fontWeight: "600", marginTop: 6 },
  resultRow: { flexDirection: "row", gap: 8 },
  resultChip: { flex: 1, backgroundColor: "#F7F8FA", borderRadius: 14, padding: 12, alignItems: "center", borderTopWidth: 3 },
  chipLabel: { fontSize: 10, fontWeight: "700", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 4 },
  chipVal:   { fontSize: 20, fontWeight: "800" },
  chipUnit:  { fontSize: 11, color: "#9CA3AF", marginTop: 1 },
  bmiRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  bmiLabel:  { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  bmiVal:    { fontSize: 18, fontWeight: "800" },
  bmiStatus: { fontSize: 12, fontWeight: "600" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: "white", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40 },
  modalHandle: { width: 40, height: 4, backgroundColor: "#E5E7EB", borderRadius: 2, alignSelf: "center", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: "800", color: "#1F2937", marginBottom: 6 },
  modalSub:   { fontSize: 13, color: "#9CA3AF", marginBottom: 20 },
  modalDateRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  modalDateField: { flex: 1 },
  modalDateLabel: { fontSize: 11, fontWeight: "700", color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 },
  modalDateInput: { backgroundColor: "#F7F8FA", borderRadius: 12, paddingVertical: 14, paddingHorizontal: 12, fontSize: 18, fontWeight: "700", color: "#1F2937", textAlign: "center" },
  modalSaveBtn: { backgroundColor: "#7C3AED", borderRadius: 16, paddingVertical: 15, alignItems: "center", marginBottom: 10, shadowColor: "#7C3AED", shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  modalSaveTxt:   { color: "white", fontWeight: "800", fontSize: 15 },
  modalCancelBtn: { alignItems: "center", paddingVertical: 10 },
  modalCancelTxt: { color: "#9CA3AF", fontWeight: "600", fontSize: 14 },
});
