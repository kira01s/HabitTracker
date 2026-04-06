import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useHabits } from "../../context/HabitContext";
import { useLanguage } from "../../context/LanguageContext";
import { scheduleWaterReminder } from "../../utils/waterReminders";

const CUP_ML = 250;
const TODAY = new Date().toDateString();

// ─────────────────────────────────────────────────────────────
// Animated cup component
// ─────────────────────────────────────────────────────────────
function WaterCup({ filled, onPress, index }) {
  const scale = useRef(new Animated.Value(1)).current;
  const fill = useRef(new Animated.Value(filled ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(fill, {
      toValue: filled ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [filled]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 0.88,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
    onPress(index);
  };

  const fillHeight = fill.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        style={cup.wrapper}
      >
        <View style={cup.outer}>
          <Animated.View style={[cup.fill, { height: fillHeight }]} />
          <Text style={[cup.emoji, filled && cup.emojiDone]}>
            {filled ? "💧" : "🥛"}
          </Text>
        </View>
        <Text style={cup.label}>{CUP_ML}ml</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const cup = StyleSheet.create({
  wrapper: { alignItems: "center", margin: 6 },
  outer: {
    width: 56,
    height: 64,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 2,
    borderColor: "#BFDBFE",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  fill: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#60A5FA",
    opacity: 0.5,
  },
  emoji: { fontSize: 22 },
  emojiDone: {},
  label: { fontSize: 10, color: "#93C5FD", marginTop: 4, fontWeight: "600" },
});

// ─────────────────────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────────────────────
export default function WaterTracking() {
  const router = useRouter();
  const { t } = useLanguage();
  const { addWaterCup, habits } = useHabits();

  const [goal, setGoal] = useState(2000);
  const [drank, setDrank] = useState(0);

  // Cups — array of booleans
  const totalCups = Math.ceil(goal / CUP_ML);
  const filledCups = Math.floor(drank / CUP_ML);

  useEffect(() => {
    requestPermissions();
  }, []);

  // Reload every time screen is focused
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, []),
  );

  const requestPermissions = async () => {
    try {
      await Notifications.requestPermissionsAsync();
    } catch (e) {
      console.log("Notifications not available:", e);
    }
  };

  const loadData = async () => {
    try {
      // Goal din Water Calculator
      const savedGoal = await AsyncStorage.getItem("waterGoal");
      if (savedGoal) setGoal(Number(savedGoal));

      // Progress de azi din HabitContext (via waterData)
      const stored = await AsyncStorage.getItem("waterData");
      if (stored) {
        const data = JSON.parse(stored);
        if (data.date === TODAY) {
          setDrank(data.drank || 0);
          if (data.goal) setGoal(data.goal);
        } else {
          setDrank(0);
        }
      }
    } catch (e) {
      console.log("Error loading water data:", e);
    }
  };

  const handleCupPress = async (cupIndex) => {
    // Dacă paharul e deja plin → îl golim (undo)
    // Dacă e gol → îl umplem
    const currentFilled = Math.floor(drank / CUP_ML);

    let newDrank;
    if (cupIndex < currentFilled) {
      // undo — scoatem până la paharul apăsat
      newDrank = cupIndex * CUP_ML;
    } else {
      // adăugăm până la paharul apăsat inclusiv
      newDrank = (cupIndex + 1) * CUP_ML;
    }

    newDrank = Math.min(newDrank, goal);
    setDrank(newDrank);

    // Salvăm în AsyncStorage direct
    try {
      await AsyncStorage.setItem(
        "waterData",
        JSON.stringify({ goal, drank: newDrank, date: TODAY }),
      );
    } catch (e) {
      console.log("Error saving water:", e);
    }

    // Sincronizăm cu HabitContext (pentru Home card)
    const waterHabit = habits.find((h) =>
      h.name?.toLowerCase().includes("water"),
    );
    if (waterHabit) {
      const diff = newDrank - drank;
      if (diff > 0) {
        await addWaterCup(waterHabit.id ?? waterHabit.name, diff);
      }
    }
  };

  const progress = goal > 0 ? Math.min(drank / goal, 1) : 0;
  const percent = Math.round(progress * 100);
  const isComplete = drank >= goal;

  return (
    <LinearGradient
      colors={["#EFF6FF", "#DBEAFE", "#EDE9FE"]}
      style={styles.gradient}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Back */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color="#2563EB" />
          <Text style={styles.backText}>{t("back")}</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{"💧 " + t("wt_title")}</Text>

        {/* Progress ring area */}
        <View style={styles.progressCard}>
          <View style={styles.progressCircle}>
            <Text style={styles.progressPercent}>{percent}%</Text>
            <Text style={styles.progressSub}>{t("wt_of_daily_goal")}</Text>
          </View>

          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
          </View>

          <Text style={styles.progressText}>
            <Text style={styles.progressDrank}>{drank} ml</Text>
            {"  /  "}
            {goal} ml
          </Text>

          {isComplete && (
            <View style={styles.completeBadge}>
              <Text style={styles.completeBadgeText}>{"🎉 " + t("goal_reached")}</Text>
            </View>
          )}
        </View>

        {/* Cups grid */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t("tap_cup")}</Text>
          <View style={styles.cupsGrid}>
            {Array.from({ length: totalCups }).map((_, i) => (
              <WaterCup
                key={i}
                index={i}
                filled={i < filledCups}
                onPress={handleCupPress}
              />
            ))}
          </View>
          <Text style={styles.cupsSubtext}>
            {filledCups} / {totalCups} {t("wt_cups_info").replace("{{n}}", CUP_ML)}
          </Text>
        </View>

        {/* Quick add buttons */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t("wt_quick_add")}</Text>
          <View style={styles.quickRow}>
            {[200, 330, 500, 750].map((ml) => (
              <TouchableOpacity
                key={ml}
                style={styles.quickBtn}
                onPress={async () => {
                  const newDrank = Math.min(drank + ml, goal);
                  setDrank(newDrank);
                  await AsyncStorage.setItem(
                    "waterData",
                    JSON.stringify({ goal, drank: newDrank, date: TODAY }),
                  );
                  const waterHabit = habits.find((h) =>
                    h.name?.toLowerCase().includes("water"),
                  );
                  if (waterHabit) {
                    await addWaterCup(waterHabit.id ?? waterHabit.name, ml);
                  }
                }}
              >
                <Text style={styles.quickBtnText}>+{ml}ml</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Reminders */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t("wt_reminders_title")}</Text>
          <View style={styles.quickRow}>
            {[1, 2, 3].map((h) => (
              <TouchableOpacity
                key={h}
                style={styles.reminderBtn}
                onPress={() => scheduleWaterReminder(h)}
              >
                <Text style={styles.reminderBtnText}>{t("wt_every_x_hours").replace("{{h}}", h)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Link to calculator */}
        <TouchableOpacity
          style={styles.calcLink}
          onPress={() => router.push("/tools/waterCalculator")}
        >
          <Ionicons name="calculator-outline" size={18} color="#2563EB" />
          <Text style={styles.calcLinkText}>{t("wt_change_goal")}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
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
    color: "#2563EB",
    fontWeight: "600",
    marginLeft: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1E40AF",
    alignSelf: "flex-start",
    marginBottom: 20,
  },
  progressCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#2563EB",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  progressCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#EFF6FF",
    borderWidth: 6,
    borderColor: "#60A5FA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  progressPercent: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  progressSub: {
    fontSize: 11,
    color: "#93C5FD",
    fontWeight: "600",
  },
  progressBarBg: {
    width: "100%",
    height: 8,
    backgroundColor: "#DBEAFE",
    borderRadius: 99,
    overflow: "hidden",
    marginBottom: 10,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#3B82F6",
    borderRadius: 99,
  },
  progressText: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "500",
  },
  progressDrank: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  completeBadge: {
    marginTop: 12,
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  completeBadgeText: {
    fontSize: 14,
    color: "#059669",
    fontWeight: "700",
  },
  sectionCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#6D28D9",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 14,
    textAlign: "center",
  },
  cupsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  cupsSubtext: {
    fontSize: 12,
    color: "#93C5FD",
    textAlign: "center",
    marginTop: 10,
    fontWeight: "500",
  },
  quickRow: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  quickBtn: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  quickBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2563EB",
  },
  reminderBtn: {
    flex: 1,
    backgroundColor: "#F5F3FF",
    borderWidth: 1,
    borderColor: "#C4B5FD",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  reminderBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7C3AED",
  },
  calcLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 8,
  },
  calcLinkText: {
    fontSize: 13,
    color: "#2563EB",
    fontWeight: "600",
  },
});
