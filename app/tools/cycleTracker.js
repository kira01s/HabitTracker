import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
  getFoodAdvice,
  getMoodInfo,
  getPhaseAdvice,
  getWorkoutAdvice,
} from "../../utils/cycleCalculations";

export default function CycleTracker() {
  const router = useRouter();

  const [date, setDate] = useState("");
  const [phase, setPhase] = useState("");
  const [advice, setAdvice] = useState("");
  const [food, setFood] = useState("");
  const [workout, setWorkout] = useState("");
  const [moodInfo, setMoodInfo] = useState(null);
  const [calorieAdj, setCalorieAdj] = useState(0);

  useEffect(() => {
    loadCycle();
  }, []);

  const updatePhaseData = (cycleDate) => {
    if (!cycleDate) return;
    const p = getCyclePhase(cycleDate);
    setPhase(p);
    setAdvice(getPhaseAdvice(p));
    setFood(getFoodAdvice(p));
    setWorkout(getWorkoutAdvice(p));
    setMoodInfo(getMoodInfo(p));
    setCalorieAdj(getCalorieAdjustment(p));
  };

  const loadCycle = async () => {
    try {
      const stored = await AsyncStorage.getItem("cycleData");
      if (!stored) return;
      const data = JSON.parse(stored);
      if (!data?.date) return;
      setDate(data.date);
      updatePhaseData(data.date);
    } catch (error) {
      console.log("Error loading cycle data:", error);
    }
  };

  const saveCycle = async () => {
    if (!date) return;
    try {
      const data = { date };
      await AsyncStorage.setItem("cycleData", JSON.stringify(data));
      updatePhaseData(date);
    } catch (error) {
      console.log("Error saving cycle:", error);
    }
  };

  const markPeriodToday = async () => {
    const today = new Date().toISOString().split("T")[0];
    try {
      const data = { date: today };
      await AsyncStorage.setItem("cycleData", JSON.stringify(data));
      setDate(today);
      updatePhaseData(today);
    } catch (error) {
      console.log("Error saving period:", error);
    }
  };

  const phaseColorBg = moodInfo
    ? moodInfo.color + "4D"
    : "#F3F4F64D";

  return (
    <LinearGradient colors={["#E9D5FF", "#FBCFE8", "#FEF3C7"]} style={styles.gradient}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Back button */}
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color="#A855F7" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>🌸 Cycle Tracker</Text>

        {/* Input card */}
        <View style={styles.card}>
          <Text style={styles.label}>First day of last period</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={date}
            onChangeText={setDate}
          />

          <TouchableOpacity style={styles.button} onPress={saveCycle}>
            <Text style={styles.buttonText}>Save cycle</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.periodButton} onPress={markPeriodToday}>
            <Text style={styles.periodButtonText}>🌸 Period started today</Text>
          </TouchableOpacity>
        </View>

        {/* Calorie link card — always visible */}
        <View style={styles.calorieLink}>
          <View style={styles.calorieLinkLeft}>
            <Text style={styles.calorieLinkTitle}>🔥 Connects with Calorie Calculator</Text>
            <Text style={styles.calorieLinkText}>
              Your calorie needs shift throughout your cycle. In the Luteal phase
              (before your period), your body burns up to 150 kcal more per day —
              cravings are real, not weakness. Save your cycle date and your
              Calorie Calculator will automatically adjust the numbers for you.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.calorieLinkBtn}
            onPress={() => router.push("/tools/calorieCalculator")}
          >
            <Text style={styles.calorieLinkBtnText}>Open →</Text>
          </TouchableOpacity>
        </View>

        {/* Phase card */}
        {phase !== "" && moodInfo !== null && (
          <View style={styles.phaseCard}>
            {/* Phase header */}
            <View style={[styles.phaseHeader, { backgroundColor: phaseColorBg }]}>
              <Text style={styles.phaseEmoji}>{moodInfo.emoji}</Text>
              <View style={styles.phaseHeaderText}>
                <Text style={styles.phaseName}>{moodInfo.emoji} {phase} Phase</Text>
                <Text style={styles.phaseMood}>{moodInfo.mood}</Text>
              </View>
            </View>

            {/* Why section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Why do I feel this way?</Text>
              <Text style={styles.sectionBody}>{moodInfo.why}</Text>
            </View>

            <View style={styles.divider} />

            {/* Food advice */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🍫 Food advice</Text>
              <Text style={styles.sectionBody}>{food}</Text>
            </View>

            <View style={styles.divider} />

            {/* Workout advice */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🏋️ Workout advice</Text>
              <Text style={styles.sectionBody}>{workout}</Text>
            </View>

            <View style={styles.divider} />

            {/* Mood & Energy */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>💬 Mood & Energy</Text>
              <Text style={styles.sectionBody}>{advice}</Text>
            </View>

            <View style={styles.divider} />

            {/* Calorie adjustment */}
            <View style={styles.section}>
              {calorieAdj > 0 ? (
                <Text style={styles.calorieText}>
                  🔥 Calorie adjustment: +{calorieAdj} kcal — Your body needs slightly more energy this phase.
                </Text>
              ) : (
                <Text style={styles.calorieText}>
                  🔥 Calories: No adjustment needed this phase.
                </Text>
              )}
            </View>
          </View>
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

  card: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 18,
  },

  label: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  input: {
    backgroundColor: "#F3F4F6",
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    fontSize: 15,
  },

  button: {
    backgroundColor: "#EC4899",
    padding: 14,
    borderRadius: 20,
    alignItems: "center",
    marginBottom: 12,
  },

  buttonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 15,
  },

  periodButton: {
    backgroundColor: "#F9A8D4",
    padding: 14,
    borderRadius: 20,
    alignItems: "center",
  },

  periodButtonText: {
    color: "#9D174D",
    fontWeight: "700",
    fontSize: 15,
  },

  phaseCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 18,
    overflow: "hidden",
  },

  phaseHeader: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },

  phaseEmoji: {
    fontSize: 32,
  },

  phaseHeaderText: {
    flex: 1,
  },

  phaseName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 4,
  },

  phaseMood: {
    fontSize: 13,
    color: "#4B5563",
    lineHeight: 18,
  },

  section: {
    paddingVertical: 10,
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 6,
  },

  sectionBody: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 21,
  },

  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
  },

  calorieText: {
    fontSize: 14,
    color: "#92400E",
    fontWeight: "600",
    lineHeight: 21,
  },

  calorieLink: {
    width: "100%",
    backgroundColor: "#FFF7ED",
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },

  calorieLinkLeft: {
    marginBottom: 14,
  },

  calorieLinkTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#92400E",
    marginBottom: 8,
  },

  calorieLinkText: {
    fontSize: 13,
    color: "#B45309",
    lineHeight: 20,
  },

  calorieLinkBtn: {
    backgroundColor: "#F97316",
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: "center",
  },

  calorieLinkBtnText: {
    color: "white",
    fontWeight: "700",
    fontSize: 14,
  },
});
