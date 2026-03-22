import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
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

export default function CalorieCalculator() {
  const router = useRouter();
  const { fromHabit } = useLocalSearchParams();
  const { t } = useLanguage();

  const ACTIVITY_LEVELS = [
    {
      key: "sedentary",
      label: t("cal_sedentary"),
      description: t("cal_sedentary_desc"),
      emoji: "🛋️",
      multiplier: 1.2,
    },
    {
      key: "light",
      label: t("cal_light"),
      description: t("cal_light_desc"),
      emoji: "🚶",
      multiplier: 1.375,
    },
    {
      key: "moderate",
      label: t("cal_moderate"),
      description: t("cal_moderate_desc"),
      emoji: "🏃",
      multiplier: 1.55,
    },
    {
      key: "active",
      label: t("cal_active"),
      description: t("cal_active_desc"),
      emoji: "💪",
      multiplier: 1.725,
    },
  ];

  const [unit, setUnit] = useState("metric");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("female");
  const [activity, setActivity] = useState("moderate");

  const [maintenance, setMaintenance] = useState(null);
  const [loss, setLoss] = useState(null);
  const [gain, setGain] = useState(null);
  const [bmi, setBmi] = useState(null);
  const [cyclePhase, setCyclePhase] = useState("");
  const [adjustment, setAdjustment] = useState(0);

  useEffect(() => {
    loadUserData();
  }, []);

  // Reload cycle data every time the screen comes into focus
  // (e.g. user navigated to Cycle Tracker and came back)
  useFocusEffect(
    useCallback(() => {
      loadCycle();
    }, []),
  );

  const loadUserData = async () => {
    try {
      const stored = await AsyncStorage.getItem("userHealthData");
      if (!stored) return;
      const data = JSON.parse(stored);
      setWeight(data.weight || "");
      setHeight(data.height || "");
      setAge(data.age || "");
      setGender(data.gender || "female");
      setUnit(data.unit || "metric");
      setActivity(data.activity || "moderate");
    } catch (error) {
      console.log("Error loading user data:", error);
    }
  };

  const loadCycle = async () => {
    try {
      const stored = await AsyncStorage.getItem("cycleData");
      if (!stored) return;
      const data = JSON.parse(stored);
      if (!data?.date) return;
      const phase = getCyclePhase(data.date);
      setCyclePhase(phase);
    } catch (error) {
      console.log("Error loading cycle:", error);
    }
  };

  const calculateCalories = async () => {
    const wRaw = Number(weight);
    const hRaw = Number(height);
    const a = Number(age);

    if (!wRaw || !hRaw || !a) return;

    const wKg = unit === "imperial" ? wRaw * 0.453592 : wRaw;
    const hCm = unit === "imperial" ? hRaw * 2.54 : hRaw;

    try {
      await AsyncStorage.setItem(
        "userHealthData",
        JSON.stringify({ weight, height, age, gender, unit, activity }),
      );
    } catch (error) {
      console.log("Error saving profile:", error);
    }

    let bmr;
    if (gender === "female") {
      bmr = 10 * wKg + 6.25 * hCm - 5 * a - 161;
    } else {
      bmr = 10 * wKg + 6.25 * hCm - 5 * a + 5;
    }

    const selectedActivity = ACTIVITY_LEVELS.find((l) => l.key === activity);
    const multiplier = selectedActivity ? selectedActivity.multiplier : 1.55;
    const maintenanceCalories = Math.round(bmr * multiplier);

    let adj = 0;
    if (gender === "female" && cyclePhase) {
      adj = getCalorieAdjustment(cyclePhase);
    }

    const bmiValue = parseFloat((wKg / Math.pow(hCm / 100, 2)).toFixed(1));
    setBmi(bmiValue);

    const finalMaintenance = maintenanceCalories + adj;
    setAdjustment(adj);
    setMaintenance(finalMaintenance);
    setLoss(finalMaintenance - 400);
    setGain(finalMaintenance + 300);
  };

  const saveAndReturn = async () => {
    if (!maintenance) return;
    try {
      await AsyncStorage.setItem(
        "calorieGoal",
        JSON.stringify({ maintenance, loss, gain, savedAt: new Date().toISOString() }),
      );
    } catch (e) {}
    if (fromHabit) {
      router.replace({ pathname: "/habitDetails", params: { habitName: fromHabit } });
    } else {
      router.back();
    }
  };

  const getBmiStatus = (value) => {
    if (value < 18.5) return { label: t("cal_underweight"), color: "#3B82F6" };
    if (value < 25) return { label: t("cal_normal_weight"), color: "#10B981" };
    if (value < 30) return { label: t("cal_overweight"), color: "#F59E0B" };
    return { label: t("cal_obese"), color: "#EF4444" };
  };

  const weightLabel = unit === "imperial" ? t("weight_lbs") : t("weight_kg");
  const heightLabel = unit === "imperial" ? t("cal_height_label_in") : t("cal_height_label");

  return (
    <LinearGradient
      colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]}
      style={styles.gradient}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Back button */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color="#A855F7" />
          <Text style={styles.backText}>{t("back")}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>🔥 {t("cal_calc_title")}</Text>

        {/* Unit toggle */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, unit === "metric" && styles.toggleActive]}
            onPress={() => setUnit("metric")}
          >
            <Text
              style={[
                styles.toggleText,
                unit === "metric" && styles.toggleTextActive,
              ]}
            >
              {t("cal_metric")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              unit === "imperial" && styles.toggleActive,
            ]}
            onPress={() => setUnit("imperial")}
          >
            <Text
              style={[
                styles.toggleText,
                unit === "imperial" && styles.toggleTextActive,
              ]}
            >
              {t("cal_imperial")}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          {/* Gender toggle */}
          <Text style={styles.label}>{t("cal_gender_label")}</Text>
          <View style={styles.genderRow}>
            <TouchableOpacity
              style={[
                styles.genderBtn,
                gender === "female" && styles.genderActive,
              ]}
              onPress={() => setGender("female")}
            >
              <Text
                style={[
                  styles.genderText,
                  gender === "female" && styles.genderTextActive,
                ]}
              >
                ♀ Female
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.genderBtn,
                gender === "male" && styles.genderActiveBlue,
              ]}
              onPress={() => setGender("male")}
            >
              <Text
                style={[
                  styles.genderText,
                  gender === "male" && styles.genderTextActiveBlue,
                ]}
              >
                ♂ Male
              </Text>
            </TouchableOpacity>
          </View>

          {/* Weight */}
          <Text style={styles.label}>{weightLabel}</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder={unit === "imperial" ? "e.g. 154" : "e.g. 70"}
            value={weight}
            onChangeText={setWeight}
          />

          {/* Height */}
          <Text style={styles.label}>{heightLabel}</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder={unit === "imperial" ? "e.g. 67" : "e.g. 170"}
            value={height}
            onChangeText={setHeight}
          />

          {/* Age */}
          <Text style={styles.label}>{t("age_label")}</Text>
          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder="e.g. 25"
            value={age}
            onChangeText={setAge}
          />

          {/* Activity level */}
          <Text style={styles.label}>{t("cal_activity_level")}</Text>
          <View style={styles.activityGrid}>
            {ACTIVITY_LEVELS.map((level) => (
              <TouchableOpacity
                key={level.key}
                style={[
                  styles.activityBtn,
                  activity === level.key && styles.activityActive,
                ]}
                onPress={() => setActivity(level.key)}
              >
                <Text style={styles.activityEmoji}>{level.emoji}</Text>
                <Text
                  style={[
                    styles.activityLabel,
                    activity === level.key && styles.activityLabelActive,
                  ]}
                >
                  {level.label}
                </Text>
                <Text
                  style={[
                    styles.activityDesc,
                    activity === level.key && styles.activityDescActive,
                  ]}
                >
                  {level.description}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.button} onPress={calculateCalories}>
            <Text style={styles.buttonText}>{t("calculate")}</Text>
          </TouchableOpacity>
        </View>

        {/* Cycle prompt for females without cycle data */}
        {gender === "female" && !cyclePhase && (
          <View style={styles.cyclePrompt}>
            <Text style={styles.cyclePromptTitle}>
              {t("cal_cycle_prompt_title")}
            </Text>
            <Text style={styles.cyclePromptText}>
              {t("cal_cycle_prompt_text")}
            </Text>
            <TouchableOpacity
              style={styles.cyclePromptBtn}
              onPress={() => router.push("/tools/cycleTracker")}
            >
              <Text style={styles.cyclePromptBtnText}>
                {t("cal_cycle_prompt_btn")}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Cycle connected badge */}
        {gender === "female" && cyclePhase && (
          <View style={styles.cycleConnected}>
            <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            <Text style={styles.cycleConnectedText}>
              {t("cal_cycle_connected").replace("{{phase}}", cyclePhase)}
            </Text>
          </View>
        )}

        {/* Results */}
        {maintenance !== null && (
          <View style={styles.resultsSection}>
            {gender === "female" && cyclePhase
              ? (() => {
                  const mood = getMoodInfo(cyclePhase);
                  return (
                    <View
                      style={[
                        styles.cycleCard,
                        { borderLeftColor: mood.color },
                      ]}
                    >
                      <Text style={styles.cycleCardPhase}>
                        {mood.emoji} {cyclePhase} phase
                      </Text>
                      <Text style={styles.cycleCardMood}>
                        {getPhaseAdvice(cyclePhase)}
                      </Text>
                      <View style={styles.cycleAdjRow}>
                        <Text style={styles.cycleAdjLabel}>
                          {t("cal_adjustment")}
                        </Text>
                        <Text
                          style={[
                            styles.cycleAdjValue,
                            { color: adjustment > 0 ? "#D97706" : "#10B981" },
                          ]}
                        >
                          {adjustment > 0
                            ? `+${adjustment} kcal`
                            : t("cal_no_adjustment")}
                        </Text>
                      </View>
                    </View>
                  );
                })()
              : null}

            {/* BMI card */}
            {bmi &&
              (() => {
                const status = getBmiStatus(bmi);
                return (
                  <View
                    style={[
                      styles.resultCard,
                      { borderLeftColor: status.color },
                    ]}
                  >
                    <Text style={styles.resultCardTitle}>
                      {t("cal_bmi_title")}
                    </Text>
                    <Text
                      style={[styles.resultCardKcal, { color: status.color }]}
                    >
                      {bmi}
                    </Text>
                    <Text
                      style={[
                        styles.resultCardSub,
                        { color: status.color, fontWeight: "600" },
                      ]}
                    >
                      {status.label}
                    </Text>
                    <Text style={[styles.resultCardSub, { marginTop: 6 }]}>
                      {t("cal_bmi_scale")}
                    </Text>
                  </View>
                );
              })()}

            {/* Maintenance card */}
            <View style={[styles.resultCard, { borderLeftColor: "#A855F7" }]}>
              <Text style={styles.resultCardTitle}>{t("cal_maintenance")}</Text>
              <Text style={styles.resultCardKcal}>{maintenance} kcal</Text>
              <Text style={styles.resultCardSub}>
                {t("cal_maintenance_desc")}
              </Text>
            </View>

            {/* Weight Loss card */}
            <View style={[styles.resultCard, { borderLeftColor: "#EC4899" }]}>
              <Text style={styles.resultCardTitle}>{t("cal_weight_loss")}</Text>
              <Text style={[styles.resultCardKcal, { color: "#EC4899" }]}>
                {loss} kcal
              </Text>
              <Text style={styles.resultCardSub}>
                {t("cal_weight_loss_desc")}
              </Text>
            </View>

            {/* Weight Gain card */}
            <View style={[styles.resultCard, { borderLeftColor: "#F59E0B" }]}>
              <Text style={styles.resultCardTitle}>{t("cal_weight_gain")}</Text>
              <Text style={[styles.resultCardKcal, { color: "#D97706" }]}>
                {gain} kcal
              </Text>
              <Text style={styles.resultCardSub}>
                {t("cal_weight_gain_desc")}
              </Text>
            </View>
          </View>
        )}

        {/* Formula info */}
        {maintenance !== null && (
          <View style={styles.formulaCard}>
            <Text style={styles.formulaTitle}>{t("cal_formula_title")}</Text>
            <Text style={styles.formulaText}>
              {t("cal_formula_text")}
            </Text>
          </View>
        )}

        {maintenance !== null && (
          <TouchableOpacity style={styles.saveReturnBtn} onPress={saveAndReturn}>
            <Ionicons name="checkmark-circle" size={20} color="white" />
            <Text style={styles.saveReturnTxt}>
              {fromHabit
                ? t("cal_save_return_habit").replace("{{habit}}", fromHabit)
                : t("cal_save_return")}
            </Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },

  container: {
    paddingTop: 60,
    paddingHorizontal: 20,
    alignItems: "center",
  },

  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 12,
  },

  backText: {
    fontSize: 16,
    color: "#A855F7",
    fontWeight: "600",
    marginLeft: 2,
  },

  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 18,
    alignSelf: "flex-start",
  },

  toggleRow: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
    width: "100%",
  },

  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },

  toggleActive: {
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },

  toggleText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },

  toggleTextActive: {
    color: "#7C3AED",
    fontWeight: "700",
  },

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 20,
  },

  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  genderRow: {
    flexDirection: "row",
    marginBottom: 18,
    gap: 10,
  },

  genderBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: "#F3F4F6",
  },

  genderActive: {
    backgroundColor: "#FCE7F3",
  },

  genderActiveBlue: {
    backgroundColor: "#DBEAFE",
  },

  genderText: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "600",
  },

  genderTextActive: {
    color: "#EC4899",
  },

  genderTextActiveBlue: {
    color: "#2563EB",
  },

  input: {
    backgroundColor: "#F3F4F6",
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    fontSize: 15,
  },

  activityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 20,
  },

  activityBtn: {
    width: "47%",
    backgroundColor: "#F3F4F6",
    borderRadius: 16,
    padding: 12,
    alignItems: "flex-start",
  },

  activityActive: {
    backgroundColor: "#EDE9FE",
    borderWidth: 1.5,
    borderColor: "#A855F7",
  },

  activityEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },

  activityLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },

  activityLabelActive: {
    color: "#7C3AED",
  },

  activityDesc: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
  },

  activityDescActive: {
    color: "#A855F7",
  },

  button: {
    backgroundColor: "#A855F7",
    padding: 15,
    borderRadius: 20,
    alignItems: "center",
  },

  buttonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16,
  },

  saveReturnBtn: {
    width: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 8,
    marginBottom: 4,
  },
  saveReturnTxt: {
    color: "white",
    fontSize: 15,
    fontWeight: "700",
  },

  resultsSection: {
    width: "100%",
    gap: 12,
    marginBottom: 8,
  },

  cyclePrompt: {
    width: "100%",
    backgroundColor: "#FDF2F8",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F9A8D4",
  },
  cyclePromptTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#9D174D",
    marginBottom: 4,
  },
  cyclePromptText: {
    fontSize: 13,
    color: "#BE185D",
    lineHeight: 20,
    marginBottom: 14,
  },

  cyclePromptBtn: {
    backgroundColor: "#EC4899",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
    alignItems: "center",
  },

  cyclePromptBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 14,
  },

  cycleConnected: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    width: "100%",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#6EE7B7",
  },

  cycleConnectedText: {
    fontSize: 13,
    color: "#065F46",
    fontWeight: "600",
  },
  cycleCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 16,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cycleCardPhase: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },
  cycleCardMood: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 18,
    marginBottom: 12,
  },
  cycleAdjRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cycleAdjLabel: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  cycleAdjValue: {
    fontSize: 14,
    fontWeight: "700",
  },

  resultCard: {
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 4,
    borderLeftWidth: 4,
  },

  resultCardTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  resultCardKcal: {
    fontSize: 30,
    fontWeight: "800",
    color: "#7C3AED",
    marginBottom: 4,
  },

  resultCardSub: {
    fontSize: 13,
    color: "#9CA3AF",
  },

  formulaCard: {
    width: "100%",
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 16,
    marginTop: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  formulaTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 8,
  },

  formulaText: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 19,
    fontFamily: "monospace",
  },
});
